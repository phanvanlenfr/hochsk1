// Local nearest-neighbour classifier over normalized pen trajectories.
const basicInk={
 '你':[[[29,6],[20,26],[5,44]],[[18,30],[18,92]],[[54,7],[47,24],[35,41]],[[48,23],[92,23],[84,39]],[[65,33],[65,90],[54,83]],[[48,48],[43,63],[32,76]],[[77,48],[90,69]]],
 '好':[[[29,7],[12,60],[43,81]],[[44,31],[36,61],[24,78],[7,91]],[[5,40],[47,34]],[[52,17],[88,14],[68,38]],[[64,34],[72,49],[73,84],[68,91],[57,84]],[[45,52],[96,47]]],
 '女':[[[45,5],[23,59],[58,70],[83,91]],[[74,25],[66,55],[52,73],[32,85],[7,95]],[[6,41],[96,35]]],
 '人':[[[50,8],[43,48],[29,73],[6,90]],[[48,36],[68,70],[94,89]]],
 '大':[[[11,39],[90,34]],[[49,6],[45,49],[35,71],[6,94]],[[50,40],[69,73],[95,90]]],
 '小':[[[51,8],[51,90],[39,83]],[[27,37],[9,68]],[[72,36],[92,63]]],
 '一':[[[5,50],[95,46]]],'二':[[[21,22],[77,18]],[[6,79],[95,75]]],
 '三':[[[15,15],[85,12]],[[24,46],[76,42]],[[5,89],[95,83]]],
 '十':[[[6,40],[96,36]],[[51,4],[51,95]]],
 '口':[[[14,14],[18,88]],[[14,17],[86,12],[79,84]],[[18,85],[80,80]]],
 '日':[[[24,8],[24,95]],[[24,10],[75,6],[75,95]],[[24,49],[71,47]],[[24,88],[75,86]]]
}
function features(lines){
 const all=lines.flat(),x=all.map(p=>p[0]),y=all.map(p=>p[1])
 const minX=Math.min(...x),minY=Math.min(...y),dx=Math.max(...x)-minX,dy=Math.max(...y)-minY,scale=Math.max(dx,dy,1)
 return lines.map(line=>{
 const d=[0];for(let i=1;i<line.length;i++)d.push(d.at(-1)+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
 return Array.from({length:12},(_,i)=>{
 const l=d.at(-1)*i/11,j=Math.max(1,d.findIndex(z=>z>=l)),a=line[j-1],b=line[j]||a,u=(l-d[j-1])/((d[j]||0)-d[j-1]||1)
 return [(a[0]+(b[0]-a[0])*u-minX-dx/2)/scale,(a[1]+(b[1]-a[1])*u-minY-dy/2)/scale]
 })
 })
}
function strokeDistance(a,b){return a.reduce((v,p,i)=>v+Math.hypot(p[0]-b[i][0],p[1]-b[i][1]),0)/a.length}
function classifyInk(input,models){
 const v=features(input)
 const nearest=(a,b)=>a.reduce((n,s)=>n+Math.min(...b.map(t=>strokeDistance(s,t))),0)/a.length
 return models.map(([char,paths])=>{
 const m=features(paths),cost=(nearest(v,m)+nearest(m,v))/2+.075*Math.abs(m.length-v.length)
 return {char,cost}
 }).sort((a,b)=>a.cost-b.cost)
}
function orderCheck(lines,paths){
 if(lines.length!==paths.length)return 'Mẫu có '+paths.length+' nét, bạn viết '+lines.length+' nét.'
 const v=features(lines),m=features(paths)
 for(let i=0;i<v.length;i++){
 const errors=m.map(t=>strokeDistance(v[i],t)),best=errors.indexOf(Math.min(...errors))
 if(best!==i&&errors[i]>errors[best]+.07)return 'Nét '+(i+1)+' có vẻ giống nét '+(best+1)+' trong mẫu. Kiểm tra thứ tự.'
 if(errors[i]>.23)return 'Xem lại hướng và vị trí nét '+(i+1)+'.'
 }
 return ''
}
const penCache=new Map()
async function getTemplate(c){
 if(basicInk[c])return basicInk[c]
 if(!penCache.has(c))penCache.set(c,fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/'+encodeURIComponent(c)+'.json',{signal:AbortSignal.timeout(7500)}).then(r=>r.json()).then(v=>v.medians.map(a=>a.map(([x,y])=>[x,-y]))).catch(()=>{penCache.delete(c);return null}))
 return penCache.get(c)
}
let penState
function practiceInk(quiz=false){
 if(quiz&&exam.done)return
 const w=quiz?qNow().w:deck[pos],chars=Array.from(w[1]).filter(c=>/\p{Script=Han}/u.test(c))
 if(!chars.length)return say('Từ này không có chữ Hán.')
 const dialog=$('#pen')
 penState={quiz,w,chars,i:0,dialog,correct:true}
 dialog.showModal();penPage()
}
async function penPage(){
 const p=penState,c=p.chars[p.i]
 p.lines=[];p.models=[];p.target=null;p.hint=false
 p.dialog.innerHTML='<div class="row spread"><b>Viết chữ '+(p.i+1)+' / '+p.chars.length+'</b>'+btn('Đóng',"document.querySelector(\'#pen\').close()")+'</div><h2 class=center>'+esc(tone(p.w[2]))+' · '+esc(p.w[3])+'</h2><div class=pad><canvas width=360 height=360 id=paper></canvas><canvas width=360 height=360 id=reference hidden></canvas></div><p id=prediction role=status>Đang tải mẫu nét…</p><div class="row center" id=penControls>'+btn('Hoàn tác','undoInk()')+btn('Xóa nét','undoInk(true)')+btn('Nhận diện và kiểm tra','checkPen()','primary')+(p.quiz?'':btn('Xem từng nét','showPath()','active'))+'</div><small>Máy ước lượng từ hình dạng, số nét và hướng viết. Mỗi lần nhấc tay kết thúc một nét. Viết một chữ trong mỗi ô.</small>'
 const canvas=$('#paper')
 let active=null
 function add(e){if(e.pointerId!==active||p.lines.at(-1).length>=450)return
 const r=canvas.getBoundingClientRect();p.lines.at(-1).push([(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*360/r.height]);paintPen(canvas,p.lines)}
 canvas.onpointerdown=e=>{if(active!==null||p.lines.length>=48||p.locked)return;active=e.pointerId;canvas.setPointerCapture(active);p.lines.push([]);add(e)}
 canvas.onpointermove=add;canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>active=null
 const other=unique(Array.from((p.quiz?exam.list.map(q=>q.w):deck).map(r=>r[1]).join(''))).filter(x=>!basicInk[x]&&x!==c&&/\p{Script=Han}/u.test(x)).slice(0,12)
 const target=await getTemplate(c)
 if(p!==penState||canvas!==$('#paper'))return
 if(!target){$('#prediction').textContent='Chưa tải được mẫu. Thử lại khi có mạng hoặc đóng để tự đối chiếu.';return}
 p.target=target;p.models=Object.entries(basicInk)
 for(const [key,examples] of Object.entries(read('hsk-pen-training')||{}))for(const sample of examples)p.models.push([key,sample])
 if(!basicInk[c])p.models.push([c,target])
 $('#prediction').textContent='Viết xong, chọn Nhận diện và kiểm tra.'
 for(const x of other){const model=await getTemplate(x);if(p!==penState||canvas!==$('#paper')||!p.dialog.open)return;if(model)p.models.push([x,model])}
}
function paintPen(canvas,paths,highlight=false){
 const g=canvas.getContext('2d');g.clearRect(0,0,360,360);g.lineWidth=8;g.lineCap=g.lineJoin='round'
 paths.forEach((s,i)=>{g.strokeStyle=highlight&&i===paths.length-1?'#175ec7':highlight?'#91aac4':'#183153';g.beginPath();g.moveTo(...s[0]);for(const point of s)g.lineTo(...point);g.stroke()})
}
function undoInk(clear=false){const p=penState;if(clear)p.lines=[];else p.lines.pop();paintPen($('#paper'),p.lines)}
function showPath(){
 const p=penState,canvas=$('#reference')
 if(!p.target)return
 canvas.hidden=false
 const paths=features(p.target).map(s=>s.map(([x,y])=>[180+290*x,180+290*y]))
 clearInterval(p.timer);let n=0
 function tick(){n++;paintPen(canvas,paths.slice(0,n),true);if(n===paths.length)clearInterval(p.timer)}
 p.timer=setInterval(tick,650);tick()
}
function checkPen(){
 const p=penState
 if(!p.target||!p.lines.length)return
 const guesses=classifyInk(p.lines,p.models),guess=guesses[0],c=p.chars[p.i],issue=orderCheck(p.lines,p.target)
 const ok=guess.char===c&&!issue&&guess.cost<.18
 $('#prediction').className=ok?'rightQ':'wrongQ'
 $('#prediction').textContent='Dự đoán: '+(guess.cost<.24?guess.char:'chưa rõ')+' · Mẫu: '+c+'. '+(issue||(ok?'Đúng thứ tự nét.':'Hãy đối chiếu hình dạng.'))
 showPath();beep(ok)
 if(!p.quiz&&!$('#saveSample'))$('#penControls').insertAdjacentHTML('beforeend','<button id=saveSample onclick="saveSampleInk()">Ghi nhớ mẫu của tôi</button>')
 if(p.quiz){
 p.locked=true;p.correct=p.correct&&ok
 $('#penControls').innerHTML=btn(p.i+1===p.chars.length?'Ghi nhận kết quả':'Viết chữ tiếp','nextPen()','primary')
 }else if(!$('#penNext'))$('#penControls').insertAdjacentHTML('beforeend','<button id=penNext class=primary onclick="nextPen()">Tiếp tục</button>')
}
function nextPen(){
 const p=penState;clearInterval(p.timer);p.locked=false
 if(++p.i<p.chars.length)return penPage()
 p.dialog.close()
 if(p.quiz)judge(p.correct,'Nhận diện nét viết',false)
}

function saveSampleInk(){
 const p=penState,c=p.chars[p.i]
 if(!p.lines.length||orderCheck(p.lines,p.target))return sayInk('Hãy kiểm tra lại thứ tự nét trước khi lưu.')
 if(!confirm('Dùng nét vừa viết làm mẫu nhận diện chữ '+c+' trên máy này?'))return
 const samples=read('hsk-pen-training')||{}
 const sample=features(p.lines)
 samples[c]=[...(samples[c]||[]),sample].slice(-4)
 try{write('hsk-pen-training',samples);p.models.push([c,sample]);sayInk('Đã lưu mẫu chữ '+c+' trên máy.')}catch{sayInk('Không đủ dung lượng để lưu mẫu.')}
}
function sayInk(t){$('#prediction').textContent=t}
