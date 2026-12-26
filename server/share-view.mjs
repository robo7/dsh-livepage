import {readFileSync} from 'node:fs'
const {tags,styles}=JSON.parse(readFileSync(new URL('../config/share-view-schema.json',import.meta.url),'utf8'))
const limits=JSON.parse(readFileSync(new URL('../config/limits.json',import.meta.url),'utf8'))
const allowedTags=new Set(tags),allowedStyles=new Set(styles)
const voidTags=new Set(['br','hr','img','input'])
const text=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const MAX_VIEW_BYTES=limits.viewBytes,MAX_NODES=4000,MAX_DEPTH=80
const bad=()=>Object.assign(new Error('当前视图无法安全分享或内容过大'),{status:400})
export function renderView(view) {
  if(!view||typeof view!=='object'||!Number.isFinite(view.width)||view.width<1||view.width>4096||!view.root)throw bad()
  const encoded=JSON.stringify(view)
  if(Buffer.byteLength(encoded)>MAX_VIEW_BYTES)throw bad()
  let count=0
  function render(node,depth=0) {
    if(++count>MAX_NODES||depth>MAX_DEPTH)throw bad()
    if(typeof node==='string')return text(node)
    if(!node||typeof node!=='object'||Array.isArray(node)||!allowedTags.has(node.tag))throw bad()
    let attrs='',css=[]
    if(node.style&&typeof node.style==='object'&&!Array.isArray(node.style))for(const [k,v] of Object.entries(node.style)){
      if(!allowedStyles.has(k)||typeof v!=='string'||v.length>512||/[;{}@<>\\\x00-\x1f]/.test(v)||/url\s*\(|expression\s*\(|var\s*\(/i.test(v))continue
      css.push(k+':'+v)
    }
    if(css.length)attrs+=' style="'+text(css.join(';'))+'"'
    if(node.tag==='img'){
      if(typeof node.png!=='string'||node.png.length>limits.rasterUrlBytes||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(node.png))throw bad()
      const bytes=Buffer.from(node.png.slice(22),'base64')
      // Capture downscales to 1200 px; reject forged PNG headers with huge decoded dimensions.
      if(bytes.length<33||bytes.length>MAX_VIEW_BYTES||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(8)!==13||bytes.subarray(12,16).toString('ascii')!=='IHDR')throw bad()
      const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20)
      if(!width||!height||width>1200||height>1200)throw bad()
      attrs+=' src="'+text(node.png)+'" alt=""'
    }
    if(node.tag==='input'){
      const types=new Set(['text','checkbox','radio','range','number','color','date','time'])
      attrs+=' type="'+(types.has(node.inputType)?node.inputType:'text')+'" disabled'
      if(node.checked===true)attrs+=' checked'
      if(typeof node.value==='string')attrs+=' value="'+text(node.value)+'"'
    }
    if(node.tag==='select')attrs+=' disabled'
    if(node.tag==='option'&&node.selected===true)attrs+=' selected'
    if(node.tag==='textarea')attrs+=' readonly'
    if(node.tag==='button')attrs+=' type="button" aria-disabled="true"'
    if(node.tag==='details'&&node.open===true)attrs+=' open'
    if(node.tag==='th'||node.tag==='td'){
      for(const k of ['colSpan','rowSpan'])if(Number.isInteger(node[k])&&node[k]>0&&node[k]<=100)attrs+=' '+k.toLowerCase()+'="'+node[k]+'"'
    }
    if(voidTags.has(node.tag))return '<'+node.tag+attrs+'>'
    const children=Array.isArray(node.children)?node.children:[]
    return '<'+node.tag+attrs+'>'+children.map(ch=>render(ch,depth+1)).join('')+'</'+node.tag+'>'
  }
  const html='<div style="width:'+Math.round(view.width)+'px;max-width:none">'+render(view.root)+'</div>'
  if(Buffer.byteLength(html)>limits.renderedBytes)throw bad()
  return html
}
