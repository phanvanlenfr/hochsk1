function doGet(e){
 const send=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)
 try{
 const book=SpreadsheetApp.getActiveSpreadsheet(), name=e.parameter.sheet
 const table=(sheet,n)=>{let s=book.getSheetByName(sheet);if(!s)throw Error('Thiếu '+sheet);return s.getRange(1,1,Math.max(1,s.getLastRow()),n).getDisplayValues().slice(1).map(r=>r.map(x=>x.trim())).filter(r=>r[0])}
 let units=['Lesson','Topic'].flatMap((prefix,type)=>table(prefix+'s_Index',6).filter(r=>/^(true|1|yes|x)$/i.test(r[5])).sort((a,b)=>Number(a[4])-Number(b[4])).map(([id,name,title,desc])=>{
 if(!name.startsWith(prefix+'_')||name.endsWith('_Index'))throw Error('Sai Sheet_Name: '+name)
 return {id,type,name,title,desc}
 }))
 if(name){if(!units.some(u=>u.name===name))throw Error('Sheet không hoạt động')
 let words=table(name,8);if(words.some(w=>!w[1]||!w[2]||!w[3]))throw Error('Thiếu dữ liệu bắt buộc ở '+name);return send({words})}
 for(let u of units){u.ids=table(u.name,1).map(r=>r[0]);if(u.ids.length!==new Set(u.ids).size)throw Error('Trùng ID trong '+u.name)}
 return send({units,version:3})
 }catch(err){return send({error:err.message})}
}

function taoBangMau(){
 const book=SpreadsheetApp.getActiveSpreadsheet()
 const labels=['你好！','你是哪国人？','你叫什么名字？','她是我的汉语老师','他儿子今年二十岁了','我会说汉语','今天几号？','我想喝茶','你儿子在哪儿工作？','我能坐这儿吗？','现在几点？','明天天气怎么样？','他在学做中国菜呢','她买了不少衣服','我是坐飞机来的']
 const topics=['Chào hỏi','Gia đình','Trường học','Nghề nghiệp','Đồ ăn và thức uống','Mua sắm','Thời gian','Địa điểm']
 const samples=[['001','你好','nǐ hǎo','Xin chào','你好！','Nǐ hǎo!','Xin chào!',''],['002','谢谢','xièxie','Cảm ơn','谢谢你。','Xièxie nǐ.','Cảm ơn bạn.','']]
 function create(name,rows,widths,color){
  if(book.getSheetByName(name))return
  const s=book.insertSheet(name)
  s.setTabColor(color).setFrozenRows(1)
  s.getRange('A:A').setNumberFormat('@')
  s.getRange(1,1,rows.length,widths.length).setValues(rows)
  s.getRange(1,1,1,widths.length).setBackground('#183153').setFontColor('#ffffff').setFontWeight('bold')
  s.setRowHeight(1,36)
  widths.forEach((w,j)=>s.setColumnWidth(j+1,w))
  s.getRange(2,1,99,widths.length).setBackground('#eff6ff').setVerticalAlignment('middle')
  s.setRowHeights(2,99,30)
  s.getRange(2,widths.length,99,1).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP)
 }
 ;[labels,topics].forEach((names,type)=>{
 const p=type?'Topic':'Lesson',c=type?'#269876':'#387bbe'
 const list=names.map((label,i)=>{const n=String(i+1).padStart(2,'0');return [n,p+'_'+n,label,'',i+1,true]})
 create(p+'s_Index',[[p+'_ID','Sheet_Name',p+'_Title','Description','Order','Active'],...list],[105,150,325,270,85,90],c)
 for(const row of list)create(row[1],[['ID','Chinese','Pinyin','Vietnamese','Example_CN','Example_Pinyin','Example_VI','Image_URL'],...(row[0]==='01'?samples:[])],[135,135,165,220,240,260,280,240],c)
 })
}
function doPost(e){
 const send=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)
 const lock=LockService.getScriptLock()
 try{
 const b=JSON.parse(e.postData.contents),key=PropertiesService.getScriptProperties().getProperty('EDITOR_KEY')
 if(!key||key.length<16||b.key!==key)return send({error:'Kiểm tra EDITOR_KEY trong thuộc tính tập lệnh (ít nhất 16 ký tự).'})
 if(!Array.isArray(b.row)||b.row.length!==8||b.row.some(x=>typeof x!=='string'))throw Error('Sai định dạng.')
 const r=b.row.map(x=>x.trim())
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(r[0])||r.slice(1,4).some(x=>!x)||r.slice(0,7).some(x=>x.length>1000||/^=/.test(x)))throw Error('Kiểm tra ID, chữ Hán, Pinyin và nghĩa.')
 if(r[7]&&(r[7].length>45000||!/^https:\/\//i.test(r[7])&&!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(r[7])))throw Error('Ảnh không hợp lệ.')
 lock.waitLock(10000)
 const book=SpreadsheetApp.getActiveSpreadsheet()
 const idx=JSON.parse(doGet({parameter:{}}).getContent())
 if(idx.error)throw Error(idx.error)
 if(!idx.units.some(u=>u.name===b.sheet))throw Error('Bộ từ chưa bật.')
 for(const u of idx.units.filter(u=>u.ids.includes(r[0]))){
  const old=book.getSheetByName(u.name).getRange(u.ids.indexOf(r[0])+2,1,1,8).getDisplayValues()[0]
  const actual=book.getSheetByName(u.name).getDataRange().getDisplayValues().slice(1).find(a=>a[0].trim()===r[0])||old
  if(actual[1].trim()!==r[1])throw Error('ID đã dùng cho từ khác.')
  if(u.name===b.sheet){
   if(r.every((v,i)=>v===(actual[i]||'').trim()))return send({ok:true})
   throw Error('ID đã tồn tại. Để sửa, hãy chỉnh dòng trên Sheets.')
  }
 }
 const s=book.getSheetByName(b.sheet)
 if(!s.getRange('H1').getValue())s.getRange('H1').setValue('Image_URL')
 const dest=s.getRange(s.getLastRow()+1,1,1,8)
 dest.setNumberFormat('@').setValues([r])
 dest.getCell(1,8).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP)
 SpreadsheetApp.flush()
 return send({ok:true})
 }catch(err){return send({error:err.message})}finally{if(lock.hasLock())lock.releaseLock()}
}
