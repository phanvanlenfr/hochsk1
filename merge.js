// Each field has an independent logical timestamp. Deletions retain their timestamp.
function emptyBook(){return {fields:{},events:{}}}
function flatten(s){
 const out={}
 for(const [id,r] of Object.entries(s.srs||{}))out['d'+id]=r
 for(const v of s.tests||[])out['q'+v.id]=v
 for(const [id,v] of Object.entries(s.s))out['s'+id]=v
 for(const id of s.fav)out['f'+id]=true
 for(const [key,v] of Object.entries(s.reset))out['r'+key]=v
 if(s.last)out.c=[s.last,s.cursor]
 return out
}
function record(book,before,after,stamp){
 const a=flatten(before),b=flatten(after)
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
  if(JSON.stringify(a[k])!==JSON.stringify(b[k]))book.fields[k]=[stamp,b[k]??null]
 }
 for(const row of after.log.slice(before.log.length))book.events[JSON.stringify(row)]=1
 return book
}
function combine(a,b){
 const fields={...a.fields}
 for(const [k,v] of Object.entries(b.fields))if(!fields[k]||v[0]>fields[k][0])fields[k]=v
 return {fields,events:{...a.events,...b.events}}
}
function expand(book){
 const s={s:{},fav:[],log:Object.keys(book.events).map(k=>JSON.parse(k)).sort((a,b)=>a[0]-b[0]),reset:{}}
 for(const [key,[,v]] of Object.entries(book.fields)){
  if(v==null)continue
  const id=key.slice(1)
  if(key[0]==='s')s.s[id]=v
  if(key[0]==='f')s.fav.push(id)
  if(key[0]==='r')s.reset[id]=v
  if(key[0]==='q')(s.tests??=[]).push(v)
  if(key[0]==='d')(s.srs??={})[id]=v
  if(key==='c')[s.last,s.cursor]=v
 }
 return s
}
