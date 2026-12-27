// Runs in the rendered viewer frame. Only rendered elements/text and rasterized media leave it.
function shareViewCapture(nonce,schema,limits){
 const {port1,port2}=new MessageChannel(), tags=new Set(schema.tags), styles=schema.styles
 const maxNodes=4000, maxBytes=limits.viewBytes
 const win=window, doc=document
 const getStyle=win.getComputedStyle.bind(win),getRect=Function.call.bind(Element.prototype.getBoundingClientRect)
 const elementAt=doc.elementFromPoint.bind(doc),createRange=doc.createRange.bind(doc)
 const invisibleTags=new Set(['script','style','link','meta','template','noscript','head','base','iframe','frame','object','embed','audio','source','track','title'])
 const clip=(a,b)=>({left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)})
 const positive=r=>r&&r.right>r.left&&r.bottom>r.top
 const within=(a,b)=>a.left>=b.left-0.5&&a.right<=b.right+0.5&&a.top>=b.top-0.5&&a.bottom<=b.bottom+0.5
 const alphaZero=c=>c==='transparent'||/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(c||'')
 let count=0
 function isCovered(el,rect){
  const x=(rect.left+rect.right)/2,y=(rect.top+rect.bottom)/2
  if(x<0||y<0||x>=win.innerWidth||y>=win.innerHeight)return false
  const top=elementAt(x,y)
  return !!top&&top!==el&&!el.contains(top)&&!top.contains(el)
 }
 function filterText(node,limit,css){
  const raw=node.textContent||''
  if(!raw||alphaZero(css.color)||parseFloat(css.fontSize)<=0)return ''
  const range=createRange();range.selectNodeContents(node)
  const rects=[...range.getClientRects()].filter(positive)
  if(!rects.length)return /^\s+$/.test(raw)?raw:''
  if(rects.every(r=>within(r,limit)&&!isCovered(node.parentElement,r)))return raw
  if(raw.length>12000)return ''
  let result=''
  for(let i=0;i<raw.length;){
   const size=raw.codePointAt(i)>0xffff?2:1
   range.setStart(node,i);range.setEnd(node,i+size)
   const rs=[...range.getClientRects()].filter(positive)
   if(rs.some(r=>within(r,limit)&&!isCovered(node.parentElement,r)))result+=raw.slice(i,i+size)
   i+=size
  }
  range.detach?.()
  return result
 }
 function computed(css){
  const result={}
  for(const key of styles){
   const value=css.getPropertyValue(key)
   if(value&&value.length<=512&&!/url\s*\(|expression\s*\(|var\s*\(/i.test(value))result[key]=value
  }
  // Keep safe CSS gradients without copying raw background URLs.
  const image=css.backgroundImage
  if(image&&/^(linear|radial|conic|repeating-linear|repeating-radial)-gradient\(/i.test(image)&&!image.includes('url('))result['background-image']=image
  return result
 }
 async function raster(el,tag,rect,limit,css){
  const visible=clip(rect,limit)
  if(!positive(visible))return null
  let source=el
  if(tag==='svg'){
   const clone=el.cloneNode(true)
   clone.setAttribute('xmlns','http://www.w3.org/2000/svg')
   clone.setAttribute('width',String(Math.max(1,rect.width)))
   clone.setAttribute('height',String(Math.max(1,rect.height)))
   const srcEls=[el,...el.querySelectorAll('*')], dstEls=[clone,...clone.querySelectorAll('*')]
   srcEls.forEach((x,i)=>{const c=getStyle(x);for(const k of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','color','opacity'])dstEls[i]?.setAttribute(k,c.getPropertyValue(k))})
   source=new Image()
   source.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(clone))
   await source.decode()
  }
  const sw=source.naturalWidth||source.videoWidth||source.width,sh=source.naturalHeight||source.videoHeight||source.height
  if(!Number.isFinite(sw)||!Number.isFinite(sh)||sw<=0||sh<=0)return null
  const ratio=Math.min(1,1200/Math.max(visible.right-visible.left,visible.bottom-visible.top))
  const canvas=doc.createElement('canvas');canvas.width=Math.max(1,Math.round((visible.right-visible.left)*ratio));canvas.height=Math.max(1,Math.round((visible.bottom-visible.top)*ratio))
  const ctx=canvas.getContext('2d')
  ctx.scale(ratio,ratio)
  let dw=rect.width,dh=rect.height
  if(tag==='img'||tag==='video'){
   const fit=css.objectFit
   if(fit==='cover'||fit==='contain'||fit==='scale-down'){
    const k=fit==='cover'?Math.max(dw/sw,dh/sh):Math.min(dw/sw,dh/sh,fit==='scale-down'?1:Infinity)
    dw=sw*k;dh=sh*k
   }else if(fit==='none'){dw=sw;dh=sh}
  }
  const pos=(css.objectPosition||'50% 50%').split(/\s+/)
  const offset=(space,p)=>/^-?\d+(\.\d+)?%$/.test(p)?space*parseFloat(p)/100: /^-?\d+(\.\d+)?px$/.test(p)?parseFloat(p):space/2
  ctx.drawImage(source,rect.left-visible.left+offset(rect.width-dw,pos[0]),rect.top-visible.top+offset(rect.height-dh,pos[1]||'50%'),dw,dh)
  const png=canvas.toDataURL('image/png')
  if(png.length>limits.rasterUrlBytes)throw Error('当前视图图片过大')
  return png
 }
 async function visit(el,limit,depth=0){
  if(++count>maxNodes||depth>80)throw Error('当前视图过大')
  const tag=el.localName.toLowerCase()
  if(invisibleTags.has(tag)||el.hidden||tag==='input'&&el.type==='hidden')return null
  const css=getStyle(el)
  if(css.display==='none'||css.visibility!=='visible'||parseFloat(css.opacity)<=0.01||css.contentVisibility==='hidden'||css.clipPath&&css.clipPath!=='none'||css.clip&&css.clip!=='auto'||css.maskImage&&css.maskImage!=='none'||css.filter&&css.filter!=='none')return null
  const rect=getRect(el)
  const body=el===doc.body
  if(!body&&css.display!=='contents'&&(!positive(rect)||!positive(clip(rect,limit))))return null
  if(!body&&isCovered(el,rect)&&el.childElementCount===0)return null
  const node={tag:tags.has(tag)?tag:css.display.startsWith('inline')?'span':'div',style:computed(css),children:[]}
  if(tag==='a')node.tag='span'
  if(body)node.tag='div'
  if(['svg','img','canvas','video'].includes(tag)){
   try{
    const png=await raster(el,tag,rect,limit,css)
    if(!png){node.tag='div';return node}
    node.tag='img';node.png=png
    return node
   }catch(e){throw Error('当前视图含无法安全捕获的图像，请先调整页面后再分享')}
  }
  if(tag==='select'){
   node.children=[{tag:'option',selected:true,children:[el.selectedOptions[0]?.textContent||'']}]
   return node
  }
  if(tag==='textarea'||tag==='input'){
   // Do not publish hidden form values, password characters or clipped offscreen text.
   const type=tag==='input'?el.type:'text'
   if(tag==='input')node.inputType=type
   if(['checkbox','radio'].includes(type)){node.checked=el.checked;return node}
   let value=type==='password'?'•'.repeat(Math.min(el.value.length,100)):type==='file'?'':String(el.value||'')
   const c=doc.createElement('canvas').getContext('2d');c.font=css.font
   const available=el.clientWidth-parseFloat(css.paddingLeft||0)-parseFloat(css.paddingRight||0)
   if(c.measureText(value).width>available){
    const offset=el.scrollLeft||0
    let start=0,x=0
    while(start<value.length&&x<offset){x+=c.measureText(value[start]).width;start++}
    let end=start,used=0
    while(end<value.length&&used+c.measureText(value[end]).width<=available){used+=c.measureText(value[end]).width;end++}
    value=value.slice(start,end)
   }
   if(tag==='textarea')node.children=[value];else node.value=value
   return node
  }
  if(tag==='details')node.open=el.open
  if(tag==='td'||tag==='th'){node.colSpan=el.colSpan;node.rowSpan=el.rowSpan}
  let nextLimit=limit
  if(!body){
   const x=/^(hidden|clip|auto|scroll)$/.test(css.overflowX),y=/^(hidden|clip|auto|scroll)$/.test(css.overflowY)
   if(x||y)nextLimit=clip(limit,{left:x?rect.left:-Infinity,right:x?rect.right:Infinity,top:y?rect.top:-Infinity,bottom:y?rect.bottom:Infinity})
  }
  // Only the visible summary of a collapsed details is copied.
  for(const child of el.childNodes){
   if(tag==='details'&&!el.open&&!(child.nodeType===1&&child.localName==='summary'))continue
   if(child.nodeType===3){const value=filterText(child,nextLimit,css);if(value)node.children.push(value)}
   else if(child.nodeType===1){const c=await visit(child,nextLimit,depth+1);if(c)node.children.push(c)}
  }
  return node
 }
 // A file reader may render asynchronously. Watch only the short import window,
 // not arbitrary clicks, animations or typing elsewhere on the page.
 let watching=false, stopWatching, quiet
 function imported(){
  clearTimeout(quiet)
  quiet=setTimeout(()=>port1.postMessage({kind:'file-rendered'}),400)
 }
 const changes=new MutationObserver(imported)
 doc.addEventListener('change',e=>{
  if(!watching||!e.isTrusted||e.target.type!=='file'||!e.target.files?.length)return
  changes.observe(doc.body,{childList:true,subtree:true,characterData:true})
  imported()
  clearTimeout(stopWatching)
  stopWatching=setTimeout(()=>changes.disconnect(),5000)
 },true)
 port1.onmessage=async e=>{
  if(e.data?.kind==='watch-files'){
   watching=e.data.enabled
   if(!watching){changes.disconnect();clearTimeout(stopWatching);clearTimeout(quiet)}
   return
  }
  if(e.data?.kind!=='capture'||typeof e.data.id!=='string')return
  try{
   if(doc.readyState==='loading')await new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}))
   count=0
   const width=win.innerWidth
   const height=Math.max(doc.documentElement.scrollHeight,win.innerHeight)
   if(!doc.body||width<1||width>4096)throw Error('当前视图不可用')
   const root=await visit(doc.body,{left:0,right:width,top:-win.scrollY,bottom:height-win.scrollY})
   const view={width,root}
   if(!root||new TextEncoder().encode(JSON.stringify(view)).length>maxBytes)throw Error('当前视图过大，请缩小内容后再分享')
   port1.postMessage({id:e.data.id,view,files:!!doc.querySelector('input[type=file]')})
  }catch(error){port1.postMessage({id:e.data.id,error:String(error?.message||'无法捕获当前视图')})}
 }
 parent.postMessage({kind:'share-view-ready',nonce},'*',[port2])
}
