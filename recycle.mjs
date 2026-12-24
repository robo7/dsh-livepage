import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import {globalDir,NAME_RE} from './store.mjs'

const exec=promisify(execFile)
const manage=fileURLToPath(new URL('./manage.mjs',import.meta.url))
const ID_RE=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const REV_RE=/^[0-9a-f]{24}$/
const fail=(status,message)=>Object.assign(new Error(message),{status})
export const RECYCLE_PATHS={list:'/livepage-api/trash',inspect:'/livepage-api/trash/inspect',recycle:'/livepage-api/trash/recycle',restore:'/livepage-api/trash/restore',inspectPurge:'/livepage-api/trash/purge-inspect',purge:'/livepage-api/trash/purge'}
function reply(res,status,body){
  res.statusCode=status
  res.setHeader('content-type','application/json; charset=utf-8')
  res.setHeader('cache-control','no-store')
  res.setHeader('x-content-type-options','nosniff')
  res.end(JSON.stringify(body))
}
function sameOrigin(req){
  const origin=req.headers?.origin,host=req.headers?.host
  if(typeof origin!=='string'||typeof host!=='string'||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return false
  try{const u=new URL(origin);return ['http:','https:'].includes(u.protocol)&&u.host.toLowerCase()===host.toLowerCase()&&u.origin===origin}catch{return false}
}
async function json(req){
  const max=2048,length=Number(req.headers['content-length'])
  if(Number.isFinite(length)&&length>max)throw fail(413,'回收请求过大')
  const chunks=[];let total=0
  for await(const c of req){const b=Buffer.from(c);total+=b.length;if(total>max)throw fail(413,'回收请求过大');chunks.push(b)}
  try{const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!body||typeof body!=='object'||Array.isArray(body))throw Error();return body}catch{throw fail(400,'回收请求无效')}
}
const exact=(body,keys)=>Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k))
// Reuse the CLI's locked and revision-checked operations. Fixed executable and arguments;
// callers cannot choose paths, environment, arbitrary commands or permanent-delete actions.
async function command(root,args){
  try{
    const out=await exec(process.execPath,[manage,...args],{env:{...process.env,LIVEPAGE_DIR:root},encoding:'utf8',maxBuffer:2*1024*1024})
    return JSON.parse(out.stdout)
  }catch(e){
    const known=['另一个活页操作正在进行，请稍后重试','无法获取活页写入锁','未找到作品','需要确认且作品版本和内容必须与预览一致','已有同名活页，停止恢复','回收记录异常','回收目录异常','不是普通文件或超过 10 MiB','回收记录已变化，请重新确认','彻底删除未完成，剩余文件已保留，请刷新核对']
    const msg=String(e.stderr||'').trim()
    if(known.includes(msg))throw fail(msg==='未找到作品'?404:409,msg)
    if(msg.includes('ENOENT')&&['restore','inspect-trash','purge'].includes(args[0]))throw fail(404,'回收记录已不存在')
    throw fail(500,'回收站操作失败，请刷新后核对文件状态')
  }
}
export function registerRecycleRoutes(webCtx,{root=globalDir(),shares}={}){
  const connection=Reflect.get(webCtx,'connection')
  const handler=kind=>async(req,res)=>{
    try{
      if(typeof connection?.requestRejection!=='function')return reply(res,503,{ok:false,message:'当前 DSH 不支持安全的回收站接口'})
      const rejected=connection.requestRejection(req)
      if(rejected!==undefined&&rejected!==null){res.statusCode=rejected;return res.end()}
      const method=['list','inspect','inspectPurge'].includes(kind)?'GET':'POST'
      if(req.method!==method){res.setHeader('allow',method);return reply(res,405,{ok:false,message:'请求方法错误'})}
      if(kind==='list')return reply(res,200,{ok:true,records:await command(root,['trash'])})
      if(kind==='inspect'){
        const base=new URL(req.url,'http://localhost').searchParams.get('base')
        if(typeof base!=='string'||!NAME_RE.test(base))throw fail(400,'作品名无效')
        const result=await command(root,['inspect',base])
        return reply(res,200,{ok:true,base:result.name,files:result.files,revision:result.revision})
      }
      if(kind==='inspectPurge'){
        const id=new URL(req.url,'http://localhost').searchParams.get('id')
        if(typeof id!=='string'||!ID_RE.test(id))throw fail(400,'回收编号无效')
        return reply(res,200,{ok:true,...await command(root,['inspect-trash',id])})
      }
      if(!sameOrigin(req)||!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))return reply(res,403,{ok:false,message:'只允许已登录 DSH 同源页面操作回收站'})
      const body=await json(req)
      if(kind==='recycle'){
        if(!exact(body,['base','revision'])||typeof body.base!=='string'||!NAME_RE.test(body.base)||typeof body.revision!=='string'||!REV_RE.test(body.revision))throw fail(400,'回收参数无效')
        if(shares?.list().some(x=>x.key==='file:'+body.base))throw fail(409,'此活页正在分享，请先停止分享')
        return reply(res,200,{ok:true,...await command(root,['delete',body.base,body.revision,'--confirmed'])})
      }
      if(kind==='purge'){
        if(!exact(body,['id','revision'])||typeof body.id!=='string'||!ID_RE.test(body.id)||typeof body.revision!=='string'||!REV_RE.test(body.revision))throw fail(400,'彻底删除参数无效')
        return reply(res,200,{ok:true,...await command(root,['purge',body.id,body.revision,'--confirmed'])})
      }
      if(!exact(body,['id'])||typeof body.id!=='string'||!ID_RE.test(body.id))throw fail(400,'回收编号无效')
      return reply(res,200,{ok:true,...await command(root,['restore',body.id])})
    }catch(e){return reply(res,Number.isInteger(e?.status)?e.status:500,{ok:false,message:e?.status?e.message:'回收站操作失败，请刷新后核对文件状态'})}
  }
  for(const [kind,path] of Object.entries(RECYCLE_PATHS))webCtx.effect(()=>webCtx.webServer.register({kind:'exact',path,handler:handler(kind)}),'dsh-livepage: recycle '+kind)
}
