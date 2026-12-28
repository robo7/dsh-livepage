// Runs in the owner's viewer frame to remember locally selected <input type="file">
// files so interactive shares can replay them and sync subsequent file changes.
function shareViewCapture(nonce){
 const {port1,port2}=new MessageChannel()
 const doc=document
 const MAX_FILES_BYTES=10*1024*1024
 const MAX_FILE_COUNT=16
 const entries=new Map()
 let revision=0,watching=false,pendingRead=Promise.resolve(),fileError=''

 function toBase64(buffer){
  const bytes=new Uint8Array(buffer)
  let out=''
  const step=0x8000
  for(let i=0;i<bytes.length;i+=step){
   out+=String.fromCharCode(...bytes.subarray(i,i+step))
  }
  return btoa(out)
 }

 function snapshotEntries(){
  return [...entries.values()].map(x=>({
   inputId:x.inputId,
   inputName:x.inputName,
   inputIndex:x.inputIndex,
   files:x.files
  }))
 }

 doc.addEventListener('change',e=>{
  const target=e.target
  if(!target||target.tagName!=='INPUT'||target.type!=='file'||!target.files?.length)return
  const inputs=[...doc.querySelectorAll('input[type="file"]')]
  const inputId=typeof target.id==='string'?target.id:''
  const inputName=typeof target.name==='string'?target.name:''
  const inputIndex=Math.max(0,inputs.indexOf(target))
  const key=inputId?'id:'+inputId:inputName?'name:'+inputName:'idx:'+inputIndex
  const picked=[...target.files]
  const job=async()=>{
   let totalBytes=0,totalCount=0
   for(const [k,v] of entries){
    if(k===key)continue
    totalBytes+=v.size
    totalCount+=v.files.length
   }
   if(totalCount+picked.length>MAX_FILE_COUNT){
    fileError='导入文件数量超过 16 个，无法同步到分享页'
    return
   }
   const nextSize=picked.reduce((sum,f)=>sum+(f.size||0),0)
   if(totalBytes+nextSize>MAX_FILES_BYTES){
    fileError='导入文件总大小超过 10 MiB，无法同步到分享页'
    return
   }
   const encoded=[]
   for(const f of picked){
    const buf=await f.arrayBuffer()
    encoded.push({
     name:f.name||'file',
     type:f.type||'',
     lastModified:Number.isFinite(f.lastModified)?f.lastModified:0,
     base64:toBase64(buf)
    })
   }
   fileError=''
   entries.set(key,{inputId,inputName,inputIndex,size:nextSize,files:encoded})
   revision++
   if(watching)port1.postMessage({kind:'file-rendered'})
  }
  pendingRead=pendingRead.then(job).catch(()=>{fileError='无法读取导入文件，请重新选择'})
 },true)

 port1.onmessage=async e=>{
  if(e.data?.kind==='watch-files'){
   watching=!!e.data.enabled
   return
  }
  if(e.data?.kind!=='capture'||typeof e.data.id!=='string')return
  try{
   if(doc.readyState==='loading')await new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}))
   await pendingRead
   if(fileError)throw Error(fileError)
   port1.postMessage({
    id:e.data.id,
    revision,
    names:snapshotEntries().flatMap(entry=>entry.files.map(f=>f.name)),
    files:e.data.preview?undefined:snapshotEntries(),
    hasFileInput:!!doc.querySelector('input[type="file"]')
   })
  }catch(error){
   port1.postMessage({id:e.data.id,error:String(error?.message||'无法读取当前页面状态')})
  }
 }
 parent.postMessage({kind:'share-view-ready',nonce},'*',[port2])
}
