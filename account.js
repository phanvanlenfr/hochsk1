let auth,db,person=null,session,notice='Chỉ lưu trên thiết bị',ready=false
const cfg=window.HSK_FIREBASE, panel=()=>document.querySelector('#profile')
function info(t){notice=t;document.querySelector('#cloudStatus').textContent=t;document.querySelector('#account').textContent=person?'Tài khoản':'Đăng nhập';if(panel().open)profile()}
function profile(){
 const el=panel()
 el.innerHTML='<div class="row spread"><h2>Tài khoản học tập</h2><button onclick="panel().close()">Đóng</button></div><p>'+esc(person?.email||'Chưa đăng nhập')+'</p><p role=status>'+esc(notice)+'</p><small>'+(url?'Bộ từ Google Sheets · Dùng cùng URL /exec trên hai máy.':'Đang dùng hai từ mẫu.')+'</small><hr>'+
 (person?'<div class=row>'+btn('Đồng bộ ngay','exchange(session,true)','primary')+btn('Nhập tiến độ trên máy','importGuest()')+btn('Đăng xuất','logout()')+'</div><p>Nhập dữ liệu sẽ bổ sung lịch sử, từ yêu thích và kết quả còn thiếu. Khi trùng từ, ưu tiên kết quả của tài khoản.</p>':
 (ready?btn('Đăng nhập bằng Google','login()','primary'):'<p>Để bật đồng bộ, thiết lập Firebase theo hướng dẫn đi kèm. Có thể tiếp tục học trên máy.</p>'))+
 '<a href="HUONG-DAN.html" target="_blank" rel="noopener">Hướng dẫn thiết lập và chuyển dữ liệu</a>'
 if(!el.open)el.showModal()
}
function openBook(){
 session=null
 if(!person)return read('progress'+url)||expand(emptyBook())
 const key='hsk-cloud:'+cfg.projectId+':'+person.uid+':'+url
 const cache=read(key)||{book:emptyBook(),dirty:false}
 const q=session={key,...cache,snapshot:expand(cache.book),owner:person.uid,endpoint:url}
 info('Đang kết nối…')
 connect(q)
 return structuredClone(q.snapshot)
}
async function connect(q){
 try{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(q.endpoint||'demo'))
 if(q!==session)return
 q.ref=db.collection('learners').doc(q.owner).collection('courses').doc(Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join(''))
 q.stop=q.ref.onSnapshot({includeMetadataChanges:true},doc=>{
 if(q!==session||doc.metadata.hasPendingWrites||doc.metadata.fromCache)return
 applyBook(q,unpack(doc))
 if(q.dirty)exchange(q)
 },()=>infoIf(q,'Không thể nhận cập nhật. Kiểm tra mạng và Firestore Rules.'))
 exchange(q,true)
 }catch(e){infoIf(q,'Không thể kết nối. Hãy mở trang qua HTTPS.')}
}
function infoIf(q,t){if(q===session)info(t)}
function cacheBook(q){write(q.key,{book:q.book,dirty:q.dirty})}
function saveBook(){
 const q=session
 if(!q)return write('progress'+url,state)
 const t=Math.max(Date.now(),1+Math.max(0,...Object.values(q.book.fields).map(v=>parseInt(v[0]))))
 record(q.book,q.snapshot,state,t+'-'+crypto.randomUUID())
 q.snapshot=structuredClone(state);q.dirty=true;cacheBook(q)
 info('Đã lưu trên máy · Chờ đồng bộ')
 clearTimeout(q.timer);q.timer=setTimeout(()=>exchange(q),450)
}
function unpack(doc){return doc.exists?JSON.parse(doc.data().payload):emptyBook()}
function applyBook(q,remote){
 if(q!==session)return
 q.book=combine(q.book,remote);q.snapshot=expand(q.book);state=structuredClone(q.snapshot);cacheBook(q)
 if(!q.dirty)info('Đã đồng bộ · '+new Date().toLocaleTimeString('vi-VN'))
 if($('#resultTable')){grades(+$('#gradeScope').value);return}
 if(current()){favorite(false);return}
 if($('.hero')||$('#statsView'))dashboard()
 else if($('#list'))listing($('article input')?.value||'')
}
async function exchange(q,force=false){
 if(!q||q!==session||!q.ref||q.busy||(!q.dirty&&!force))return
 if(navigator.onLine===false)return info('Ngoại tuyến · Sẽ thử lại khi có mạng')
 q.busy=true
 const sending=structuredClone(q.book),dirty=q.dirty
 try{
 const remote=dirty?await db.runTransaction(async tx=>{
 const combined=combine(unpack(await tx.get(q.ref)),sending)
 if(q!==session)throw Error('session')
 const payload=JSON.stringify(combined)
 if(new Blob([payload]).size>890000)throw Error('large')
 tx.set(q.ref,{payload})
 return combined
 }):unpack(await q.ref.get({source:'server'}))
 if(q!==session)return
 if(dirty&&JSON.stringify(q.book)===JSON.stringify(sending))q.dirty=false
 applyBook(q,remote)
 if(q.dirty)setTimeout(()=>exchange(q),600)
 }catch(e){infoIf(q,e.message==='large'?'Lịch sử vượt giới hạn đồng bộ. Bản trên máy vẫn còn.':'Chưa đồng bộ · Kiểm tra kết nối và quyền Firestore ('+(e.code||'lỗi dữ liệu')+')')}
 finally{q.busy=false}
}
async function importGuest(){
 const q=session,g=read('progress'+url)
 if(!g)return alert('Thiết bị này chưa có tiến độ khách cho bộ từ hiện tại.')
 if(!q?.ref||!navigator.onLine)return alert('Hãy kết nối mạng trước khi nhập.')
 if(!confirm('Bổ sung tiến độ khách vào tài khoản '+person.email+'? Bản khách vẫn được giữ trên máy.'))return
 const incoming=record(emptyBook(),expand(emptyBook()),g,'1-guest')
 q.dirty=true;applyBook(q,incoming);info('Đang nhập tiến độ…');exchange(q)
}
async function login(){
 try{await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())}
 catch(e){info('Không đăng nhập được · '+e.code+'. Kiểm tra tên miền và quyền mở cửa sổ bật lên.')}
}
async function logout(){
 if(session?.dirty&&!confirm('Còn thay đổi chưa gửi. Chúng sẽ được gửi khi đăng nhập lại trên máy này. Đăng xuất?'))return
 await auth.signOut()
}
async function boot(){
 if(!cfg){document.querySelector("#account").textContent="Tài khoản";return}
 try{
 for(const module of ['app','auth','firestore'])await new Promise((ok,fail)=>{
 const s=document.createElement('script');s.src='https://www.gstatic.com/firebasejs/11.10.0/firebase-'+module+'-compat.js';s.onload=ok;s.onerror=fail;document.head.append(s)
 })
 firebase.initializeApp(cfg);auth=firebase.auth();db=firebase.firestore()
 auth.onAuthStateChanged(user=>{
 ready=true
 if(person?.uid!==user?.uid){person=user;init()}
 if(!user)info('Chỉ lưu trên thiết bị')
 else if(panel().open)profile()
 })
 }catch{info('Không tải được Firebase · Kiểm tra mạng và cấu hình')}
}
window.addEventListener('online',()=>exchange(session,true))
window.addEventListener('offline',()=>{if(session)info('Ngoại tuyến · Tạm lưu trên thiết bị')})
document.addEventListener('visibilitychange',()=>exchange(session,!document.hidden))
setInterval(()=>exchange(session),20000)
