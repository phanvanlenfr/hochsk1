const steps=[1,3,7,14], dayNumber=(t=Date.now())=>Math.floor((t+25200000)/86400000)
const dayText=n=>new Date(n*86400000).toLocaleDateString('vi-VN',{timeZone:'UTC'})
function schedule(id,success,t=Date.now()){
 const key='#'+id,d=dayNumber(t),prev=state.srs?.[key]
 let r=prev?{...prev}:{base:d,due:d+1,step:0,level:1}
 if(success===false){r={base:d,due:d+1,step:0,level:1};state.s[key]=3}
 if(success===true){
 if(prev&&d>=prev.due){r.step=Math.min(4,r.step+1);r.due=r.step===4?d+14:Math.max(d+1,r.base+steps[r.step])}
 r.level=Math.max(2,Math.min(5,r.step+2));state.s[key]=2
 }
 r.at=t;(state.srs??={})[key]=r
}
function migrateReviews(){
 const last=new Map()
 for(const [t,id] of state.log)last.set(id,t)
 let changed=false
 for(const id of ids)if(status(id)&&!state.srs?.['#'+id]){
 schedule(id,status(id)===2?true:status(id)===3?false:null,last.get(id)||Date.now());changed=true
 }
 if(changed)save()
}
function isDue(id){return state.srs?.['#'+id]?.due<=dayNumber()}
function quizProgress(e){
 const result=new Map()
 e.list.forEach(({w},j)=>result.set(w[0],e.answers[j].ok&&result.get(w[0])!==false))
 for(const [id,pass] of result){
 schedule(id,pass)
 state.log.push([Date.now(),id,e.list.find(q=>q.w[0]===id).w[1],'Quiz · '+e.label])
 if(e.scope!=='all'&&state.reset[e.scope])state.reset[e.scope]=state.reset[e.scope].filter(v=>v!==id)
 }
}
function streakInfo(){
 const today=dayNumber(),days=new Set([...state.log.map(r=>dayNumber(r[0])),...(state.tests||[]).map(t=>dayNumber(t.time))])
 let n=days.has(today)?today:today-1,streak=0
 while(days.has(n--))streak++
 return [streak,new Set(state.log.filter(r=>dayNumber(r[0])===today).map(r=>r[1])).size]
}
function studySummary(){
 const [streak,today]=streakInfo(),goal=Number(localStorage.hskGoal)||10,due=ids.filter(isDue).length
 return '<section class="box plus"><div class="row spread"><div><b>'+streak+' ngày liên tiếp</b><br>Hôm nay · '+today+'/'+goal+' từ</div>'+btn('Mục tiêu','setGoal()')+btn('Ôn đến hạn · '+due,'dueReview()','primary')+'</div><progress max="'+goal+'" value="'+today+'"></progress></section>'
}
function setGoal(){
 const v=prompt('Mục tiêu số từ khác nhau mỗi ngày trên thiết bị này (1–500)',localStorage.hskGoal||10)
 if(v===null)return
 if(!Number.isInteger(+v)||+v<1||+v>500)return say('Hãy chọn số nguyên từ 1 đến 500.')
 localStorage.hskGoal=v;dashboard()
}
function dueReview(){
 const due=ids.filter(isDue)
 if(!due.length){go(4);return say('Hôm nay bạn đã ôn hết các từ đến hạn.')}
 let names=new Set(),js=[]
 for(let i=0;i<units.length;i++)if(units[i].ids.some(id=>isDue(id)&&!names.has(id))){js.push(i);units[i].ids.forEach(x=>names.add(x))}
 const t=++token;say('Đang chuẩn bị thẻ…')
 ;(async()=>{let found=new Map()
 for(const j of js){for(const w of await rows(j))if(isDue(w[0]))found.set(w[0],w);if(t!==token)return}
 if(found.size){unit=-1;mode=5;deck=[...found.values()].sort((a,b)=>state.srs['#'+a[0]].due-state.srs['#'+b[0]].due);pos=0;card()}
 })().catch(err=>say('Không tải được lịch ôn. '+err.message))
}
function calendarQ(){
 const sorted=ids.filter(id=>state.srs?.['#'+id]).sort((a,b)=>state.srs['#'+a].due-state.srs['#'+b].due)
 const dates=unique(sorted.map(id=>state.srs['#'+id].due))
 return '<section class="box plus"><h2>Lịch ôn tự động</h2><p>Ngày 1, 3, 7 và 14 tính từ ngày học. Nếu trả lời sai, từ đó sẽ trở lại vào ngày mai.</p>'+btn('Ôn đến hạn · '+ids.filter(isDue).length,'dueReview()','primary')+dates.map(d=>'<div class="row spread line"><b>'+dayText(d)+(d<dayNumber()?' · Quá hạn':d===dayNumber()?' · Hôm nay':'')+'</b><span>'+sorted.filter(id=>state.srs['#'+id].due===d).length+' từ</span></div>').join('')+'</section>'
}
function scorePlot(rows){
 if(!rows.length)return ''
 const a=rows.slice(0,15).reverse(),points=a.map((r,i)=>[a.length===1?310:38+i*548/(a.length-1),174-r.good/r.total*144])
 return '<div class=trend><h2>Điểm qua các lần kiểm tra</h2><small>Tối đa 15 lượt gần nhất · từ cũ đến mới</small><svg viewBox="0 0 630 215" role=img aria-label="Điểm theo thứ tự '+a.map(mark).join(', ')+'">'+[0,5,10].map(n=>'<path stroke="#c9d9ed" d="M30 '+(174-14.4*n)+'h580"/><text x="1" y="'+(179-14.4*n)+'">'+n+'</text>').join('')+'<polyline fill="none" stroke="#175ec7" stroke-width="3" points="'+points.join(' ')+'"/>'+points.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#19846f"/><text text-anchor="middle" x="'+x+'" y="'+(y-10)+'">'+mark(a[j])+'</text><text text-anchor="middle" x="'+x+'" y="202">'+(rows.length-a.length+1+j)+'</text>').join('')+'</svg></div>'
}
const lexicon={
 '你好':['nǐ hǎo','Nhĩ hảo','亻 • 女','Lời chào'],'谢谢':['xièxie','Tạ tạ','讠 • 讠','Động từ'],'你':['nǐ','Nhĩ','亻','Đại từ'],'好':['hǎo','Hảo','女','Tính từ'],'女':['nǚ','Nữ','女','Danh từ'],'对不起':['duìbuqǐ','Đối bất khởi','寸 • 一 • 走','Lời xin lỗi'],'没关系':['méi guānxi','Một quan hệ','氵 • 丷 • 糸','Cụm từ'],'您':['nín','Nẫm','心','Đại từ'],'你们':['nǐmen','Nhĩ môn','亻 • 亻','Đại từ'],'中国':['Zhōngguó','Trung Quốc','丨 • 囗','Danh từ riêng'],'苹果':['píngguǒ','Bình quả','艹 • 木','Danh từ'],'老师':['lǎoshī','Lão sư','老 • 巾','Danh từ'],'学生':['xuésheng','Học sinh','子 • 生','Danh từ']
}
function metaCard(w){
 return '<div class=details>'+['Hán Việt','Bộ thủ','Từ loại'].map((l,i)=>'<small>'+l+' · <b>'+esc(w[i+8]||lexicon[w[1]]?.[i+1]||'Chưa nhập')+'</b></small>').join('')+'</div>'
}
function extraCard(){
 const w=deck[pos],r=state.srs?.['#'+w[0]]
 return '<div class="row center plus">'+(r?'<small>Mức '+r.level+'/5 · Ôn '+dayText(r.due)+'</small>':'')+btn('Luyện nét','practiceInk()','active')+(unit>=0&&url?btn('Sửa từ','openWordEditor(unit,deck[pos])'):'')+'</div>'
}
let pinPromise
async function toPy(s){
 if(!s.trim())return ''
 if(lexicon[s])return lexicon[s][0]
 if(!window.pinyinPro)await(pinPromise??=new Promise((ok,no)=>{
 const tag=document.createElement('script');tag.src='https://cdn.jsdelivr.net/npm/pinyin-pro@3.18.2/dist/index.js';tag.onload=ok;tag.onerror=()=>{pinPromise=null;no(Error('Pinyin'))};document.head.append(tag)
 }))
 return window.pinyinPro.pinyin(s)
}
function autoPin(f){
 for(const [han,py] of [[f.w1,f.w2],[f.w4,f.w5]]){
 let last='',timer
 async function run(){
 const s=han.value.trim()
 if(py.value&&py.value!==last)return
 try{const p=await toPy(s);if(s===han.value.trim()&&(!py.value||py.value===last))py.value=last=p}
 catch{if(f.isConnected)$('#result').textContent='Không tải được bộ phiên âm. Hãy nhập Pinyin thủ công.'}
 }
 han.oninput=()=>{clearTimeout(timer);timer=setTimeout(run,380)}
 han.onblur=run
 }
 f.w1.addEventListener('change',()=>{const row=lexicon[f.w1.value.trim()];if(row)for(let j=1;j<=3;j++){const inp=f.elements['w'+(j+7)];if(!inp.value)inp.value=row[j]}})
}
let managing=false,manageList=[]
function manageWords(i){
 managing=true;go(9);managing=false
 if(!url)return say('Hãy kết nối Google Sheets trong Cài đặt.')
 const picker='<select id=managePicker onchange="manageWords(+this.value)">'+units.map((u,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+esc(title(j))+'</option>').join('')+'</select>'
 A.innerHTML='<h1>Quản lý từ vựng</h1><div class=row>'+picker+btn('Thêm từ','openWordEditor('+i+')','primary')+'</div><section class="box plus" id=wordRows></section>'
 if(!units[i])return
 load(i,list=>{manageList=list;$('#wordRows').innerHTML=list.map((w,j)=>'<div class="row spread line"><div><b>'+esc(w[1])+'</b> · '+esc(w[2])+' · '+esc(w[3])+'<br><small>ID '+esc(w[0])+'</small></div><div class=row>'+btn('Sửa','openWordEditor('+i+',manageList['+j+'])','active')+btn('Xóa','openWordEditor('+i+',manageList['+j+'],true)','danger')+'</div></div>').join('')||'Chưa có từ.'})
}
