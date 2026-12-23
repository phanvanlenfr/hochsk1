const examTypes=['Chọn nghĩa · 4 đáp án','Nghe và chọn chữ · 4 đáp án','Viết chữ Hán','Điền chỗ trống','Điền nghĩa tiếng Việt','Điền Pinyin','Chọn chữ · 4 đáp án']
const examModes=['Tổng hợp',...examTypes]
let exam,fx,examSound=localStorage.hskSound!=='off'
const mix=list=>{let a=list.slice();for(let j=a.length-1;j>0;j--){let k=Math.floor(Math.random()*(j+1));[a[j],a[k]]=[a[k],a[j]]}return a}
const scopeName=i=>units[i]?.name||'all'
const marks=(i=-2)=>(state.tests||[]).filter(x=>i===-2||x.scope===scopeName(i)).sort((a,b)=>b.time-a.time)
const mark=r=>(10*r.good/r.total).toFixed(1).replace('.',',')
function scoreLink(i){let r=marks(i)[0];return btn(r?'Điểm gần nhất '+mark(r)+'/10':'Bảng điểm','showGrades('+i+')')}
function showGrades(i){go(8);grades(i)}
function quizMenu(i){go(7);setupQuiz(i)}
function scopeSelect(i,history=false){
 return '<select id="'+(history?'gradeScope" onchange="grades(+this.value)"':'examScope"')+' aria-label="Chọn bộ từ">'+(history?'<option value="-2">Tất cả các lần kiểm tra</option>':'')+[-1,...units.keys()].map(j=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+esc(title(j))+'</option>').join('')+'</select>'
}
function soundSwitch(){examSound=!examSound;localStorage.hskSound=examSound?'on':'off';$('#soundFx').textContent=examSound?'Âm báo bật':'Âm báo tắt'}
function soundButton(){return '<button id=soundFx onclick="soundSwitch()">'+(examSound?'Âm báo bật':'Âm báo tắt')+'</button>'}
function setupQuiz(i=units.length?0:-1){
 A.innerHTML='<div class="row spread"><h1>Kiểm tra từ vựng</h1>'+btn('Bảng điểm','go(8)')+'</div><section class="box exam"><h2>Chọn nội dung</h2><label>Bài học hoặc chủ đề'+scopeSelect(i)+'</label><label>Dạng bài<select id=examType>'+examModes.map((n,j)=>'<option value="'+(j-1)+'">'+n+'</option>').join('')+'</select></label><label>Số câu<select id=examSize>'+[5,7,10,15,20,30,50,0].map(n=>'<option value="'+n+'" '+(n===10?'selected':'')+'>'+(n?n+' câu':'Mỗi từ một câu')+'</option>').join('')+'</select></label><p>Tổng hợp luân phiên các dạng phù hợp. Một từ có thể xuất hiện ở nhiều dạng. Đề sẽ rút ngắn nếu thiếu dữ liệu.</p><p>Viết bằng chuột hoặc cảm ứng rồi tự đối chiếu mẫu, hoặc gõ chữ Hán để máy chấm. Mỗi câu có trọng số như nhau.</p><div class=row>'+btn('Bắt đầu kiểm tra','startQuiz()','primary')+soundButton()+'</div><p id=shortage role=status></p></section>'
}
function armFx(){try{fx??=new (window.AudioContext||window.webkitAudioContext)();fx.resume().catch(()=>{})}catch{}}
function beep(ok){
 if(!examSound)return
 armFx();if(!fx)return
 for(const [j,hz] of (ok?[880,1320]:[270,165]).entries()){
 const osc=fx.createOscillator(),gain=fx.createGain(),t=fx.currentTime+j*.105
 osc.type=ok?'sine':'triangle';osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.11,t+.01);gain.gain.exponentialRampToValueAtTime(.0001,t+.29)
 osc.connect(gain).connect(fx.destination);osc.start(t);osc.stop(t+.3)
 }
}
const clean=s=>String(s||'').normalize('NFC').toLowerCase().trim().replace(/[.!?。！？]+$/u,'').replace(/\s+/g,' ')
const pyKey=s=>clean(tone(s.replace(/u:/gi,'ü').replace(/v/gi,'ü'))).replace(/[\s'’\-]/g,'')
const meanings=s=>unique([s,...s.split(/[,;\/|]/)].map(clean).filter(Boolean))
function choices(w,pool,k){
 const found=[w]
 for(const x of mix(pool)){
 if(found.some(y=>clean(x[1])===clean(y[1])||(k===1?pyKey(x[2])===pyKey(y[2]):meanings(x[3]).some(a=>meanings(y[3]).includes(a)))))continue
 found.push(x);if(found.length===4)return mix(found.map(r=>r[k===0?3:1]))
 }
 return null
}
function hole(w){
 const s=w[4]||''
 if(s.includes(w[1])&&s.replaceAll(w[1],'').match(/[\p{L}\p{N}]/u))return s.replaceAll(w[1],'（　）')
 const a=Array.from(w[1]);if(a.length<2)return ''
 a[Math.floor(Math.random()*a.length)]='（　）';return a.join('')
}
function questions(pool,kind,n,audio){
 const bags=[]
 for(let k of mix([0,1,2,3,4,5,6])){
 if(kind!==-1&&kind!==k||k===1&&!audio)continue
 const bag=[]
 for(const w of mix(pool)){
 if(!w[2]&&[1,2,5].includes(k))continue
 const options=[0,1,6].includes(k)?choices(w,pool,k):null,blank=k===3?hole(w):''
 if([0,1,6].includes(k)&&!options||k===3&&!blank)continue
 bag.push({w,k,options,blank})
 if(n&&bag.length>=n)break
 }
 if(bag.length)bags.push(bag)
 }
 const result=[],used=new Set()
 while(bags.some(b=>b.length)&&result.length<(n||pool.length)){
 let changed=false
 for(const b of bags){
 if(result.length>=(n||pool.length))break
 let j=b.findIndex(q=>!used.has(q.w[0]))
 if(j<0&&n&&b.length)j=0
 if(j<0)continue
 const q=b.splice(j,1)[0];used.add(q.w[0]);result.push(q);changed=true
 }
 if(!changed)break
 }
 return result
}
function startQuiz(){
 armFx();const i=+$('#examScope').value,k=+$('#examType').value,n=+$('#examSize').value
 load(i,pool=>{
 const list=questions(pool,k,n,!!window.speechSynthesis)
 if(!list.length){$('#shortage').textContent=!pool.length?'Bộ này chưa có từ.':k===3?'Cần từ có nhiều chữ hoặc ví dụ chứa từ đang học.':k===1&&!window.speechSynthesis?'Thiết bị chưa hỗ trợ đọc.':'Cần ít nhất 4 lựa chọn phân biệt trong cùng bộ. Hãy thêm từ hoặc chọn Tổng hợp.';return}
 runQuiz(i,k,list)
 })
}
function runQuiz(i,k,list){
 exam={i,k,list,at:0,answers:[],id:crypto.randomUUID(),label:title(i),scope:scopeName(i)}
 renderQ()
}
function qNow(){return exam.list[exam.at]}
function renderQ(){
 window.speechSynthesis?.cancel();scrollTo(0,0);say('')
 const {w,k,options,blank}=qNow(),e=exam
 e.done=false;e.strokes=[];e.self=false
 const cn=esc(w[1]),py=esc(tone(w[2])),vi=esc(w[3])
 let prompt=[cn,'',py,esc(blank),cn,cn,vi][k]
 let hint=['Chọn nghĩa phù hợp','Nghe rồi chọn chữ Hán',vi,vi+' · Điền chữ Hán còn thiếu hoặc nhập trọn từ bằng chữ Hán hay Pinyin.','Nhập một nghĩa trong danh sách của bạn','Nhập cả dấu thanh. Có thể gõ ni3 hao3.', 'Chọn chữ Hán phù hợp'][k]
 let input=options?'<div class=options>'+options.map((x,j)=>btn('<span>'+'ABCD'[j]+'</span>'+esc(x),'chooseQ('+j+')','answer')).join('')+'</div>':
 '<div class="row entry"><input autocomplete=off spellcheck=false id=typed placeholder="'+(['','','Gõ chữ Hán thay cho vẽ','Từ còn thiếu','Nghĩa tiếng Việt','Pinyin'][k])+'" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)submitText()">'+btn('Kiểm tra đáp án','submitText()','primary')+'</div>'
 if(k===2)input='<p>Viết vào ô bên dưới rồi đối chiếu. Nếu gõ chữ Hán, máy sẽ chấm phần gõ.</p><canvas id=ink width=1080 height=360 aria-label="Khung viết chữ Hán"></canvas><div class="row center">'+btn('Hoàn tác','exam.strokes.pop();drawInk()')+btn('Xóa nét','exam.strokes=[];drawInk()')+btn('AI · Viết từng chữ','practiceInk(true)','primary')+btn('Đối chiếu mẫu','modelQ()','active')+'</div><div id=model></div>'+input
 if(k===5||k===3)input+='<div class=tones>'+['aāáǎà','eēéěè','iīíǐì','oōóǒò','uūúǔù','üǖǘǚǜ'].map(row=>Array.from(row).map(c=>btn(c,"insertTone('"+c+"')")).join('')).join('')+'</div>'
 A.innerHTML='<div class="row spread"><h2>'+esc(e.label)+'</h2>'+soundButton()+'</div><section class="box exam"><div class="row spread"><b>Câu '+(e.at+1)+' / '+e.list.length+'</b><small>Đúng '+e.answers.filter(r=>r.ok).length+' câu</small></div><progress max="'+e.list.length+'" value="'+(e.at+1)+'"></progress><div class=center><h2>'+examTypes[k]+'</h2><div id=prompt>'+prompt+'</div><p>'+hint+'</p></div>'+(k===1?'<div class="row center">'+btn('Nghe từ','playQ(1)','primary')+btn('Đọc chậm','playQ(.6)')+btn('Lỗi âm thanh','replaceAudio()')+'</div>':'')+'<div id=work>'+input+'</div><div id=feedback role=status></div></section>'
 if(k===2)bindInk()
 if(k===1)playQ(.9)
}
function playQ(speed){
 const s=window.speechSynthesis;s.cancel();const a=new SpeechSynthesisUtterance(qNow().w[1]);a.lang='zh-CN';a.rate=speed
 const voice=s.getVoices().find(v=>/^(zh[-_]CN|cmn|zh-Hans)/i.test(v.lang));if(voice)a.voice=voice
 a.onerror=x=>{if(!['interrupted','canceled'].includes(x.error)&&$('#work'))say('Không nghe được? Chọn Lỗi âm thanh để đổi câu, không trừ điểm.')}
 s.speak(a)
}
function replaceAudio(){if(exam.done)return;Object.assign(qNow(),{k:4,options:null});renderQ()}
function insertTone(c){const i=$('#typed');i.setRangeText(c,i.selectionStart,i.selectionEnd,'end');i.focus()}
function drawInk(){
 const c=$('#ink'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height)
 g.lineWidth=2;g.strokeStyle='#c1d8f1';g.setLineDash([10,8])
 const n=Math.max(3,Math.min(6,Array.from(qNow().w[1]).length)),width=1080/n
 for(let j=1;j<2*n;j++){g.beginPath();g.moveTo(j*width/2,0);g.lineTo(j*width/2,360);g.stroke()}
 g.beginPath();g.moveTo(0,180);g.lineTo(1080,180);g.stroke()
 g.setLineDash([]);g.lineWidth=8;g.lineCap=g.lineJoin='round';g.strokeStyle='#183153'
 for(const stroke of exam.strokes){g.beginPath();g.moveTo(...stroke[0]);for(const pt of stroke)g.lineTo(...pt);g.stroke()}
}
function bindInk(){
 const c=$('#ink');let pointer=null;drawInk()
 function trace(e){if(pointer!==e.pointerId)return;const r=c.getBoundingClientRect();exam.strokes.at(-1).push([(e.clientX-r.left)*1080/r.width,(e.clientY-r.top)*360/r.height]);drawInk()}
 c.onpointerdown=e=>{if(pointer!==null||exam.self||exam.done)return;pointer=e.pointerId;c.setPointerCapture(pointer);exam.strokes.push([]);trace(e)}
 c.onpointermove=trace;c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>pointer=null
}
function modelQ(){
 if(!exam.strokes.length)return say('Hãy viết vào ô trước khi xem mẫu.')
 say('');exam.self=true;$('#work .entry').hidden=true;$('#work .entry').style.display='none';$('#work .row').style.display='none'
 $('#model').innerHTML='<div class=center><small>Mẫu để tự chấm</small><div class=han>'+esc(qNow().w[1])+'</div></div><div class="row center">'+btn('Viết chưa đúng',"judge(false,'Viết tay',true)")+btn('Viết đúng',"judge(true,'Viết tay',true)",'green')+'</div>'
}
function correctQ(q){return [0,4].includes(q.k)?q.w[3]:q.k===5?tone(q.w[2]):q.w[1]}
function matches(q,v){
 if(q.k===4)return meanings(q.w[3]).includes(clean(v))
 if(q.k===5)return pyKey(v)===pyKey(q.w[2])
 if(q.k===3&&q.blank&&q.blank.replace('（　）',v.trim())===q.w[1])return true
 return clean(v)===clean(q.w[1])||(q.k===3&&pyKey(v)===pyKey(q.w[2]))
}
function submitText(){if(exam.done||exam.self)return;const v=$('#typed').value.trim();if(!v)return say('Hãy nhập câu trả lời.');judge(matches(qNow(),v),v)}
function chooseQ(j){const q=qNow();judge(q.options[j]===correctQ(q),q.options[j])}
function judge(ok,value,self=false){
 if(exam.done)return
 say('');window.speechSynthesis?.cancel();exam.done=true;beep(ok)
 const q=qNow(),e=exam,cls=ok?'rightQ':'wrongQ'
 e.answers.push({ok,value,self})
 $('#prompt').className=cls
 if($('#typed'))$('#typed').className=cls
 document.querySelectorAll('#work button,#typed').forEach(b=>b.disabled=true)
 document.querySelectorAll('.answer').forEach((b,j)=>{if(q.options[j]===correctQ(q))b.classList.add('rightQ');else if(q.options[j]===value)b.classList.add('wrongQ')})
 const last=e.answers.length===e.list.length
 $('#feedback').innerHTML='<div class="'+cls+'"><strong>'+(ok?'Đúng rồi!':'Chưa đúng')+(self?' · Tự chấm':'')+'</strong><br>'+esc(q.w[1])+' · '+esc(tone(q.w[2]))+' · '+esc(q.w[3])+(q.k===3&&q.w[4]?'<br>'+esc(q.w[4]):'')+'</div>'+btn(last?'Xem kết quả':'Câu tiếp theo','advanceQ()','primary')
 $('#feedback').scrollIntoView({block:'nearest'})
 if(last)saveExam()
}
function advanceQ(){if(!exam.done)return;if(exam.at+1===exam.list.length)return resultsQ();exam.at++;renderQ()}
function saveExam(){
 const e=exam
 const row={id:e.id,time:Date.now(),scope:e.scope,label:e.label,mode:e.retry?'Ôn câu sai':examModes[e.k+1],total:e.list.length,good:e.answers.filter(x=>x.ok).length,self:e.answers.filter(x=>x.self).length,wrong:e.list.filter((q,j)=>!e.answers[j].ok).map(q=>q.w[0])}
 quizProgress(e);e.record=row;(state.tests??=[]).push(row)
 try{save()}catch{say('Không lưu được điểm. Hãy kiểm tra dung lượng bộ nhớ của trình duyệt.')}
}
function resultsQ(){
 const e=exam,r=e.record
 scrollTo(0,0)
 A.innerHTML='<section class="box exam"><div class=center><h2>'+esc(e.label)+'</h2><h1>'+mark(r)+' / 10</h1><p>Đúng '+r.good+'/'+r.total+' câu · '+r.self+' câu tự chấm</p></div><div class="row center">'+btn('Bảng điểm','showGrades(exam.i)','primary')+btn('Đề mới','quizMenu(exam.i)')+(r.wrong.length?btn('Làm lại câu sai','retryQ()','active'):'')+'</div>'+e.list.map((q,j)=>'<div class=line><b>'+ (j+1)+'. '+esc(q.w[1])+' · '+examTypes[q.k]+'</b><p class="'+(e.answers[j].ok?'rightQ':'wrongQ')+'">'+(e.answers[j].ok?'Đúng':'Sai')+' · '+esc(e.answers[j].value)+(e.answers[j].self?' (tự chấm)':'')+'</p>'+esc(tone(q.w[2]))+' · '+esc(q.w[3])+'</div>').join('')+'</section>'
}
function retryQ(){const e=exam;runQuiz(e.i,e.k,e.list.filter((q,j)=>!e.answers[j].ok));exam.retry=true}
function grades(i=-2){
 const rows=marks(i)
 A.innerHTML='<div class="row spread"><h1>Bảng điểm</h1>'+btn('Kiểm tra mới','quizMenu('+(i===-2?0:i)+')','primary')+'</div><div class="box exam"><div class=row>'+scopeSelect(i,true)+'</div><p>'+rows.length+' lần hoàn thành'+(rows.length?' · Trung bình '+(rows.reduce((n,r)=>n+r.good/r.total*10,0)/rows.length).toFixed(1).replace('.',',')+'/10':'')+'</p>'+scorePlot(rows)+'<div class=gradeWrap id=resultTable><table><thead><tr><th>Lần</th><th>Bài / Chủ đề</th><th>Thời gian</th><th>Dạng bài</th><th>Đúng</th><th>Tự chấm</th><th>Điểm /10</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+marksByScope(r)+'</td><td>'+esc(r.label)+'</td><td>'+new Date(r.time).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'</td><td>'+esc(r.mode)+'</td><td>'+r.good+'/'+r.total+'</td><td>'+r.self+'</td><td><b>'+mark(r)+'</b></td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<p>Hoàn thành một bài kiểm tra để xem điểm tại đây.</p>')+'<small>Mỗi lần làm lại câu sai cũng được lưu thành một lượt riêng. Điểm đã bao gồm các câu viết tay tự chấm.</small></div>'
}
function marksByScope(r){return (state.tests||[]).filter(x=>x.scope===r.scope&&x.time<=r.time).length}
