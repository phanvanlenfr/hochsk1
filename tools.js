function tone(text){
 return text.replace(/([a-züÜvV]+)([0-5])/gi,(_,raw,n)=>{
 let s=raw.replaceAll('v','ü').replaceAll('V','Ü')
 if(n==0||n==5)return s
 let i=s.search(/a/i)
 if(i<0)i=s.search(/e/i)
 if(i<0)i=s.search(/ou/i)
 if(i<0)for(let j=s.length-1;j>=0;j--)if(/[aiouü]/i.test(s[j])){i=j;break}
 return i<0?_: (s.slice(0,i+1)+['','\u0304','\u0301','\u030c','\u0300'][n]+s.slice(i+1)).normalize('NFC')
 })
}
function speak(i=1,rate=0.9){
 if(!window.speechSynthesis)return say('Trình duyệt chưa hỗ trợ đọc. Hãy thử Chrome và bật giọng Quan thoại.')
 const synth=window.speechSynthesis; synth.cancel()
 const voice=synth.getVoices().find(v=>/^(zh[-_]CN|cmn|zh-Hans)/i.test(v.lang))
 const a=new SpeechSynthesisUtterance(deck[pos][i]);a.lang='zh-CN';a.rate=rate
 if(voice)a.voice=voice
 a.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))say('Không phát được. Kiểm tra âm lượng và cài giọng tiếng Trung (Trung Quốc) trên thiết bị.')}
 synth.speak(a)
}
function safeImage(src){return /^(https:\/\/|data:image\/jpeg;base64,)/i.test(src||'')?src:''}
function illustration(src){
 if(!safeImage(src))return ''
 return '<img class=picture loading=lazy referrerpolicy=no-referrer alt="Ảnh minh họa" src="'+esc(src)+'" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><small hidden>Không tải được ảnh.</small>'
}
function soundbar(){
 return '<div class="row center sounds">'+btn('Nghe từ','speak()','active')+btn('Đọc chậm','speak(1,0.58)')+(deck[pos][4]?'<span id=sentence hidden>'+btn('Nghe ví dụ','speak(4)')+'</span>':'')+'</div>'
}
function openWordEditor(i=0,original=null,remove=false){
 if(!url||!units.length){go(6);say('Kết nối Google Sheets trước để thêm từ vào đúng bài. Xem hướng dẫn thiết lập.');return}
 const d=$('#editor')
 d.innerHTML='<div class="row spread"><h2>Thêm từ vựng</h2>'+btn('Đóng',"$(\'#editor\').close()")+'</div><form id=addWord><label>Bài học hoặc chủ đề<select name=sheet>'+units.map((u,j)=>'<option value="'+esc(u.name)+'" '+(j===i?'selected':'')+'>'+esc(title(j))+'</option>').join('')+'</select></label>'+
 ['ID · tự tạo, có thể thay bằng ID cũ','Chữ Hán *','Pinyin *','Nghĩa tiếng Việt *','Ví dụ tiếng Trung','Pinyin ví dụ','Nghĩa ví dụ','Đường dẫn ảnh HTTPS'].map((l,k)=>'<label>'+l+'<input name=w'+k+' maxlength="1000" '+(k<4?'required':'')+' placeholder="'+['','你好','ni3 hao3','Xin chào','你好！','Ni3 hao3!','Xin chào!','https://…'][k]+'"></label>').join('')+
 '<small>Gõ ni3 hao3 để được nǐ hǎo. Dùng v cho ü. Cùng từ ở nhiều bộ dùng cùng ID.</small><label>Hoặc chọn ảnh từ máy<input type=file name=photo accept="image/jpeg,image/png,image/webp"></label><div id=preview></div><label>Mã ghi của bảng tính<input type=password autocomplete=off name=key minlength=16 required></label><small>Chỉ nhập mã nếu bạn quản lý URL Apps Script này.</small><small id=dest></small><p id=result role=status></p><button class=primary>Lưu vào Google Sheets</button></form>'
 const f=$('#addWord'),endpoint=url
 $('#dest').textContent=endpoint
 f.w0.value='W'+crypto.randomUUID().slice(0,12)
 for(const inp of [f.w2,f.w5])inp.onblur=()=>inp.value=tone(inp.value)
 let imageData='',busy=false
 const submit=f.querySelector('button')
 const fields=['Hán Việt','Bộ thủ','Từ loại'].map((l,j)=>'<label>'+l+'<input name=w'+(j+8)+' maxlength=500></label>').join('')
 f.w7.parentElement.insertAdjacentHTML('beforebegin',fields+'<small>Hán tự và ví dụ được tự động phiên âm khi ô Pinyin trống. Kiểm tra chữ đa âm trước khi lưu.</small>')
 if(original){
 d.querySelector('h2').textContent=remove?'Xóa từ khỏi bộ này':'Chỉnh sửa từ'
 for(let j=0;j<11;j++)f.elements['w'+j].value=original[j]||''
 f.w0.readOnly=true;f.elements.namedItem('sheet').disabled=true
 if(original[7]?.startsWith('data:')){imageData=original[7];f.w7.value=''}
 $('#preview').innerHTML=illustration(original[7])
 f.w7.oninput=()=>{imageData=''}
 f.w7.parentElement.insertAdjacentHTML('afterend','<button type=button id=clearPic>Xóa ảnh hiện tại</button>')
 $('#clearPic').onclick=()=>{imageData='';f.photo.value='';f.w7.value='';$('#preview').innerHTML=''}
 submit.textContent=remove?'Xác nhận xóa khỏi bộ này':'Lưu thay đổi'
 if(remove){submit.className='danger';for(let el of f.querySelectorAll('input:not([name=key]),#clearPic'))el.disabled=true}
 }
 autoPin(f)
 f.w7.onchange=()=>{if(!f.photo.files.length)$('#preview').innerHTML=illustration(f.w7.value.trim())}
 f.photo.onchange=async()=>{
 const file=f.photo.files[0];imageData='';$('#preview').innerHTML=''
 if(!file)return
 busy=true
 try{
 if(file.size>15000000)throw Error('Ảnh quá lớn')
 const pic=await createImageBitmap(file),c=document.createElement('canvas')
 for(let n=640;n>=120;n-=40){
 const scale=Math.min(1,n/Math.max(pic.width,pic.height));c.width=Math.max(1,pic.width*scale);c.height=Math.max(1,pic.height*scale)
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(pic,0,0,c.width,c.height)
 const encoded=c.toDataURL('image/jpeg',0.76)
 if(encoded.length<=45000){imageData=encoded;break}
 }
 pic.close();if(!imageData)throw Error()
 $('#preview').innerHTML=illustration(imageData);$('#result').textContent=''
 }catch{$('#result').textContent='Chọn ảnh JPG, PNG hoặc WebP dưới 15 MB.'}finally{busy=false}
 }
 f.onsubmit=async e=>{
 e.preventDefault()
 const result=$('#result')
 if(busy||f.photo.files.length&&!imageData)return result.textContent='Hãy kiểm tra ảnh trước khi lưu.'
 const row=Array.from({length:11},(_,j)=>f.elements['w'+j].value.trim())
 row[2]=tone(row[2]);row[5]=tone(row[5]);row[7]=imageData||row[7]
 if(row[7]&&!safeImage(row[7]))return result.textContent='Dùng URL ảnh trực tiếp bắt đầu bằng https://.'
 if(url!==endpoint)return result.textContent='Nguồn đã thay đổi. Hãy mở lại cửa sổ.'
 if(remove&&!confirm('Xóa '+original[1]+' khỏi '+units[i].name+'? Các bộ khác vẫn giữ từ này.'))return
 const button=submit;button.disabled=true;result.textContent='Đang lưu…'
 try{
 const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:f.elements.namedItem('key').value,row,original:original?.original||original,action:remove?'delete':original?'edit':'add',sheet:f.elements.namedItem('sheet').value}),signal:AbortSignal.timeout(45000)})
 const out=await resp.json();if(!out.ok)throw Error(out.error||'Cập nhật Code.gs và triển khai phiên bản mới.')
 f.elements.namedItem('key').value='';d.close();await sync(endpoint,true)
 if(original&&units[i]&&units[i].ids.includes(row[0])!==remove){manageWords(i);return}
 if(units.some(u=>u.name===f.elements.namedItem('sheet').value&&u.ids.includes(row[0])))say('Đã thêm '+row[1]+' vào '+f.elements.namedItem('sheet').value+'.')
 }catch(err){result.textContent='Chưa xác nhận được việc lưu. Kiểm tra Sheets trước khi thử lại. '+err.message}finally{button.disabled=false}
 }
 d.showModal()
}
// Refresh the index without interrupting a card, search, editor or account session.
let polling=false
async function pullIndex(){
 if(polling||!url||document.hidden||!navigator.onLine||Date.now()-data.time<59000||$('dialog[open]')||!$('.hero'))return
 const prev=url,clock=token
 polling=true
 try{
 const fresh=await api(prev,'')
 if(prev!==url||clock!==token||!$('.hero')||$('dialog[open]')||!Array.isArray(fresh.units))return
 fresh.time=Date.now()
 write('index',fresh);units=fresh.units;data=fresh;ids=unique(units.flatMap(u=>u.ids));dashboard()
 }catch{say('Chưa làm mới được Google Sheets. Đang dùng danh sách cũ.')}finally{polling=false}
}
setInterval(pullIndex,60000)
window.addEventListener('focus',pullIndex)
