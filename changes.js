import {createHash} from 'node:crypto'
import {diffArrays} from 'diff'
import {z} from 'zod'

const diffTotal=()=>({added:0,modified:0,deleted:0,skipped:0})
const dayTotal=()=>({added:0,modified:0,deleted:0,docAdded:0,docModified:0,files:0,sessions:0,skipped:0})
const count=z.number().int().nonnegative()
const daySchema=z.object({
  added:count,
  modified:count,
  deleted:count,
  docAdded:count,
  docModified:count,
  files:count,
  sessions:count,
  skipped:count,
})
const days=z.record(z.string(),daySchema)
const pendingEntry=z.object({
  lines:count.nullable().optional(),
  fileKey:z.string().nullable().optional(),
  isDoc:z.boolean().optional(),
})
const lines=text=>text==null||text===''?[]:text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n')
const dateKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')

const DOC_EXT_RE=/\.(md|mdx|markdown|txt|rst|adoc|asciidoc|org|tex|rtf|doc|docx|odt|pdf|ppt|pptx|xls|xlsx|csv)$/i
const DOC_BASE_RE=/^(readme|changelog|changes|history|license|licence|notes|todo|contributing|authors)(\.[a-z0-9]+)?$/i
const MAX_DAYS=31
const MAX_FILES_PER_DAY=500

function extractPath(obj){
  if(!obj||typeof obj!=='object')return ''
  for(const k of ['filePath','file_path','path','target_file','targetFile','filename','file']){
    if(typeof obj[k]==='string'&&obj[k].trim())return obj[k].trim()
  }
  return ''
}

function isDocPath(p){
  if(typeof p!=='string'||!p.trim())return false
  const clean=p.trim().replace(/\\/g,'/').replace(/\/+$/,'')
  const base=clean.slice(clean.lastIndexOf('/')+1)
  return DOC_EXT_RE.test(base)||DOC_BASE_RE.test(base)
}

function hashFile(p){
  return createHash('sha256').update(p.replace(/\\/g,'/').toLowerCase()).digest('hex').slice(0,12)
}

// Hunk metadata includes unchanged context. Only pair removals and insertions
// within a single contiguous edit, never across an unchanged line.
export function measure(oldText,newText){
  if((oldText?.length||0)+(newText?.length||0)>1000000)return { ...diffTotal(),skipped:1 }
  const before=lines(oldText),after=lines(newText)
  const out=diffTotal()
  if(!before.length||!after.length)return {...out,added:after.length,deleted:before.length}
  const parts=diffArrays(before,after,{maxEditLength:1500,timeout:50})
  if(!parts)return {...out,skipped:1}
  let plus=0,minus=0
  function finish(){
    const pairs=Math.min(plus,minus)
    out.modified+=pairs
    out.added+=plus-pairs
    out.deleted+=minus-pairs
    plus=minus=0
  }
  for(const part of parts){
    if(part.added)plus+=part.count
    else if(part.removed)minus+=part.count
    else finish()
  }
  finish()
  return out
}

const viewCache=new WeakMap()
function viewDays(state){
  let cached=viewCache.get(state.days)
  if(!cached){
    cached={days:state.days}
    viewCache.set(state.days,cached)
  }
  return cached
}

export const changes={
  key:'livepageLines',stateVersion:2,
  stateSchema:z.object({
    days,
    filesByDay:z.record(z.string(),z.array(z.string())),
    pending:z.record(z.string(),pendingEntry),
  }),
  init:()=>({days:{},filesByDay:{},pending:{}}),
  apply(state,event){
    const data=event.data
    if(event.type==='turn/end')return Object.keys(state.pending).length?{...state,pending:{}}:state
    if(event.type==='tool/call'&&typeof data?.callId==='string'){
      try{
        const args=typeof data.arguments==='string'?JSON.parse(data.arguments):data.arguments
        if(args&&typeof args==='object'){
          const rawPath=extractPath(args)
          const isWrite=data.name==='write'||data.name==='write_file'||data.name==='create_file'
          const lineCount=isWrite&&typeof args.content==='string'?lines(args.content).length:null
          if(rawPath||lineCount!==null){
            return {
              ...state,
              pending:{
                ...state.pending,
                [data.callId]:{
                  lines:lineCount,
                  fileKey:rawPath?hashFile(rawPath):null,
                  isDoc:rawPath?isDocPath(rawPath):false,
                },
              },
            }
          }
        }
      }catch{}
      return state
    }
    if(event.type!=='tool/result'||(event.surfaceOp&&event.surfaceOp!=='append'))return state
    const id=data.message?.source?.callId
    const pending={...state.pending}
    const callInfo=typeof id==='string'&&Object.hasOwn(pending,id)?pending[id]:null
    if(typeof id==='string')delete pending[id]
    if(data.error||data.message?.isError)return {...state,pending}
    const meta=data.meta
    const created=typeof callInfo?.lines==='number'?callInfo.lines:null
    if(!Array.isArray(meta?.diffs)&&created===null)return state
    const key=dateKey(new Date(event.time))
    const row={...dayTotal(),...(state.days[key]||{})}
    const fileSet=new Set(state.filesByDay?.[key]||[])
    const metaPath=extractPath(meta)
    const defaultFileKey=metaPath?hashFile(metaPath):(callInfo?.fileKey||null)
    const defaultIsDoc=metaPath?isDocPath(metaPath):Boolean(callInfo?.isDoc)
    const trackFile=fileKey=>{
      if(fileSet.size>=MAX_FILES_PER_DAY)return
      if(fileKey)fileSet.add(fileKey)
      else fileSet.add('c:'+hashFile(String(id||event.time)))
    }
    let touched=false
    if(meta?.operation==='create'&&created!==null){
      row.added+=created
      if(defaultIsDoc)row.docAdded+=created
      trackFile(defaultFileKey)
      touched=true
    }else if(!meta?.diffs?.length){
      if(meta?.operation!=='update')row.skipped++
    }else{
      let size=0
      for(const h of meta.diffs){
        if(!(h?.oldText===null||typeof h?.oldText==='string')||typeof h?.newText!=='string'){row.skipped++;continue}
        size+=(h.oldText?.length||0)+h.newText.length
        if(size>2000000){row.skipped++;break}
        const delta=measure(h.oldText,h.newText)
        row.added+=delta.added
        row.modified+=delta.modified
        row.deleted+=delta.deleted
        row.skipped+=delta.skipped
        const hunkPath=extractPath(h)
        const hunkIsDoc=hunkPath?isDocPath(hunkPath):defaultIsDoc
        const hunkFileKey=hunkPath?hashFile(hunkPath):defaultFileKey
        if(hunkIsDoc){
          row.docAdded+=delta.added
          row.docModified+=delta.modified
        }
        if(delta.added||delta.modified||delta.deleted){
          trackFile(hunkFileKey)
          touched=true
        }
      }
    }
    if(touched){
      row.files=fileSet.size
      row.sessions=1
    }
    const history={...state.days,[key]:row}
    const filesByDay={...(state.filesByDay||{}),[key]:[...fileSet]}
    for(const k of Object.keys(history).sort().slice(0,-MAX_DAYS)){
      delete history[k]
      delete filesByDay[k]
    }
    return {days:history,filesByDay,pending}
  },
  wire:{viewSchema:z.object({days}),view:viewDays,summary:true}
}
