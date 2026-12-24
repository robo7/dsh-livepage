import http from 'node:http'
import os from 'node:os'
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { renderView } from './share-view.mjs'
const deriveKey=promisify(scrypt)

const MAX_SHARES = 16
const MAX_BODY_BYTES = 14 * 1024 * 1024
const token = bytes => randomBytes(bytes).toString('hex')
const fail = (status, message) => Object.assign(new Error(message), { status })
const escapeHtml = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

function ipv4(value) {
  const p = String(value).replace(/^::ffff:/i,'').split('.')
  if (p.length!==4 || p.some(n=>!/^\d{1,3}$/.test(n)||Number(n)>255)) return null
  return p.reduce((acc,n)=>(acc*256)+Number(n),0) >>> 0
}
export function privateIP(value) {
  const n=ipv4(value)
  return n!==null && ((n>>>24)===10 || (n>>>20)===0xac1 || (n>>>16)===0xc0a8)
}
export function sameSubnet(address, mask, remote) {
  const a=ipv4(address), m=ipv4(mask), r=ipv4(remote)
  return a!==null && m!==null && m!==0 && r!==null && (a&m)===(r&m)
}
export function lanInterfaces(networks=os.networkInterfaces()) {
  const choices=[], seen=new Set()
  for (const [name, entries] of Object.entries(networks)) {
    // Explicitly avoid common VPN/tunnel/virtual interfaces.
    if (/^(utun|tun|tap|wg|tailscale|docker|veth|bridge|br-|lo|vpn|virbr|vmnet)/i.test(name)) continue
    for (const entry of entries||[]) {
      if (entry.internal || (entry.family!=='IPv4'&&entry.family!==4) || !privateIP(entry.address) || !sameSubnet(entry.address,entry.netmask,entry.address) || seen.has(entry.address)) continue
      seen.add(entry.address)
      choices.push({ name, address:entry.address, mask:entry.netmask })
    }
  }
  return choices.sort((a,b)=>a.name.localeCompare(b.name)||a.address.localeCompare(b.address))
}

function validate(input) {
  if (!input || typeof input!=='object' || Array.isArray(input)) throw fail(400,'分享参数无效')
  const {key,name,title,view,password=''}=input
  if(Object.keys(input).some(k=>!['key','name','title','view','password'].includes(k))||
      typeof key!=='string'||key.length<1||key.length>512||/[\x00-\x1f]/.test(key)||
      typeof name!=='string'||name.length>512||/[\x00-\x1f]/.test(name)||
      typeof title!=='string'||!title.trim()||title.length>200||
      typeof password!=='string'||Buffer.byteLength(password)>128)throw fail(400,'分享参数或密码无效')
  if(password&&password.length<4)throw fail(400,'访问密码至少 4 个字符')
  return {key,name,title,viewHTML:renderView(view),password}
}

function headers(res, type, policy) {
  res.setHeader('content-type',type)
  res.setHeader('cache-control','no-store')
  res.setHeader('referrer-policy','no-referrer')
  res.setHeader('x-content-type-options','nosniff')
  res.setHeader('x-robots-tag','noindex, nofollow')
  res.setHeader('permissions-policy','camera=(), microphone=(), geolocation=(), payment=()')
  if(policy)res.setHeader('content-security-policy',policy)
}
const policyBase="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; object-src 'none'; base-uri 'none'; connect-src 'none'; frame-ancestors 'none'; script-src 'none'"
function sharedDocument(record) {
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escapeHtml(record.title)+'</title><style>html,body{margin:0;min-height:100%;background:white}</style><body>'+record.viewHTML+'</body></html>'
}
function loginDocument(record,wrong=false) {
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>访问活页</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f7f9;color:#172324;font:16px/1.6 system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;padding:20px}main{width:min(100%,390px);background:white;padding:28px;border:1px solid #dfe6e4;border-radius:16px}h1{font-size:24px;margin:0 0 12px}p{font-size:14px;color:#64716e}input,button{width:100%;font:inherit;padding:12px;border-radius:8px;margin-top:12px}input{border:1px solid #c7d2ce}button{border:0;background:#009d7c;color:white;font-weight:600}.error{color:#b42d2d}</style><main><h1>请输入访问密码</h1><p>分享者已为此活页设置密码。</p>'+(wrong?'<p class="error">密码不正确，请重试。</p>':'')+'<form method="post" action="/'+record.publicToken+'/unlock"><label for="password">访问密码</label><input id="password" name="password" type="password" maxlength="128" required autocomplete="current-password"><button type="submit">查看活页</button></form></main></html>'
}
const digest=value=>createHash('sha256').update(value).digest('hex')
const passwordCookie='lp_access'
const WINDOW_MS=60000
function attemptAllowed(record,ip){
  const now=Date.now()
  const global=record.attemptsGlobal.filter(x=>now-x<WINDOW_MS)
  record.attemptsGlobal=global
  for(const [key,times] of record.attempts){const recent=times.filter(x=>now-x<WINDOW_MS);if(recent.length)record.attempts.set(key,recent);else record.attempts.delete(key)}
  const local=record.attempts.get(ip)||[]
  if(global.length>=25||local.length>=5)return false
  global.push(now);local.push(now);record.attempts.set(ip,local);return true
}
function authorized(record,req){
  if(!record.passwordHash)return true
  const c=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(passwordCookie+'='))
  const value=c?.slice(passwordCookie.length+1)
  if(!value||!/^[a-f0-9]{64}$/.test(value))return false
  const expiry=record.sessions.get(digest(value))
  return !!expiry&&expiry>Date.now()
}
async function unlock(record,req,res){
  headers(res,'text/html; charset=utf-8',policyBase+"; form-action 'self'")
  if(!record.passwordHash||!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(String(req.headers['content-type']||''))){res.statusCode=400;return res.end('Bad request')}
  // The no-referrer HTTP login form may carry Origin: null. Unlock is token-scoped,
  // read-only, attempt-limited; reject explicit cross-origin callers and cross-site fetch metadata.
  const origin=req.headers.origin,site=req.headers['sec-fetch-site']
  if(origin&&origin!=='null'&&origin!=='http://'+record.address+':'+record.port || site&&site!=='same-origin'&&site!=='none'){res.statusCode=403;return res.end('Forbidden')}
  const ip=req.socket.remoteAddress
  if(!attemptAllowed(record,ip)){res.statusCode=429;res.setHeader('retry-after','60');return res.end('尝试次数过多，请 1 分钟后再试。')}
  let body='',size=0
  for await(const chunk of req){size+=chunk.length;if(size>1024){res.statusCode=413;return res.end('Request too large')}body+=chunk}
  const password=new URLSearchParams(body).get('password')||''
  let ok=false
  if(password&&Buffer.byteLength(password)<=128){
    const candidate=await deriveKey(password,record.passwordSalt,32)
    ok=timingSafeEqual(candidate,record.passwordHash)
  }
  if(!record.ready){res.statusCode=404;return res.end('Not found')}
  if(!ok){res.statusCode=401;return res.end(loginDocument(record,true))}
  const sid=token(32),now=Date.now()
  for(const [k,v] of record.sessions)if(v<=now)record.sessions.delete(k)
  while(record.sessions.size>=128)record.sessions.delete(record.sessions.keys().next().value)
  record.sessions.set(digest(sid),now+3600000)
  res.setHeader('set-cookie',passwordCookie+'='+sid+'; Path=/'+record.publicToken+'; Max-Age=3600; HttpOnly; SameSite=Strict')
  res.statusCode=303;res.setHeader('location','/'+record.publicToken);res.end()
}

export class ShareRegistry {
  constructor({interfaces=lanInterfaces}={}) {
    this.interfaces=interfaces
    this.records=new Map()
    this.keys=new Map()
    this.disposed=false
  }
  networks() {return this.interfaces().map(({name,address})=>({name,address}))}
  publicInfo(r) {
    return {id:r.id,key:r.key,name:r.name,title:r.title,address:r.address,url:'http://'+r.address+':'+r.port+'/'+r.publicToken,passwordProtected:!!r.passwordHash,startedAt:r.startedAt}
  }
  list() {return [...this.records.values()].filter(r=>r.ready).map(r=>this.publicInfo(r))}
  async start(input) {
    if(this.disposed)throw fail(503,'分享服务已关闭')
    const p=validate(input)
    if(this.keys.has(p.key))throw fail(409,'该活页正在分享，请先停止')
    if(this.records.size>=MAX_SHARES)throw fail(429,'本机分享数量已达上限')
    const network=this.interfaces()[0]
    if(!network)throw fail(400,'请选择本机可用的局域网地址')
    const {password,...view}=p
    const record={...view,address:network.address,network,id:token(16),publicToken:token(32),startedAt:Date.now(),ready:false,sockets:new Set(),passwordSalt:null,passwordHash:null,sessions:new Map(),attempts:new Map(),attemptsGlobal:[]}
    const server=http.createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:5000,keepAliveTimeout:2000},(req,res)=>{
      // No routes, directory access, host APIs, login cookies, or file resolution on this listener.
      if(!record.ready || !sameSubnet(record.address,record.network.mask,req.socket.remoteAddress) || req.headers.host!==record.address+':'+record.port) {
        headers(res,'text/plain; charset=utf-8');res.statusCode=404;return res.end('Not found')
      }
      const root='/'+record.publicToken
      if(req.url===root+'/unlock'&&req.method==='POST') {
        void unlock(record,req,res).catch(()=>{if(!res.headersSent)res.statusCode=400;res.end('访问密码验证失败')})
        return
      }
      if(req.method!=='GET'&&req.method!=='HEAD') {
        headers(res,'text/plain; charset=utf-8');res.statusCode=405;res.setHeader('allow','GET, HEAD');return res.end()
      }
      if(req.url!==root){headers(res,'text/plain; charset=utf-8');res.statusCode=404;return res.end('Not found')}
      if(!authorized(record,req)){
        headers(res,'text/html; charset=utf-8',policyBase+"; form-action 'self'")
        res.statusCode=401;return res.end(req.method==='HEAD'?undefined:loginDocument(record))
      }
      headers(res,'text/html; charset=utf-8',policyBase+"; form-action 'none'")
      res.end(req.method==='HEAD'?undefined:sharedDocument(record))
    })
    server.maxConnections=64
    server.maxHeadersCount=64
    record.server=server
    server.on('connection',socket=>{record.sockets.add(socket);socket.on('close',()=>record.sockets.delete(socket))})
    this.records.set(record.id,record)
    this.keys.set(record.key,record.id)
    try{
      if(password){record.passwordSalt=randomBytes(16);record.passwordHash=await deriveKey(password,record.passwordSalt,32)}
      if(this.disposed||!this.records.has(record.id))throw fail(503,'分享服务已关闭')
      await new Promise((resolve,reject)=>{
        server.once('error',reject)
        server.listen({host:record.address,port:0,exclusive:true},()=>{server.off('error',reject);resolve()})
      })
      if(this.disposed||!this.records.has(record.id))throw fail(503,'分享服务已关闭')
      record.port=server.address().port
      record.ready=true
      server.on('error',()=>this.close(record))
      server.unref()
      return this.publicInfo(record)
    }catch(e){this.close(record);throw fail(e?.status||503,'无法在该局域网地址启动分享服务，请检查网络')}
  }
  close(record) {
    record.ready=false
    record.sessions.clear();record.attempts.clear();record.attemptsGlobal=[]
    record.passwordHash?.fill(0);record.passwordSalt?.fill(0);record.passwordHash=null;record.passwordSalt=null
    this.records.delete(record.id)
    if(this.keys.get(record.key)===record.id)this.keys.delete(record.key)
    try{record.server.close()}catch{}
    record.server.closeAllConnections?.()
    for(const socket of record.sockets)socket.destroy()
  }
  stop(id) {
    const record=this.records.get(id)
    if(!record)throw fail(404,'分享已停止或不存在')
    this.close(record)
  }
  dispose() {this.disposed=true;for(const r of [...this.records.values()])this.close(r)}
}

export const SHARE_PATHS={list:'/livepage-api/shares',start:'/livepage-api/share/start',stop:'/livepage-api/share/stop'}
function respond(res,status,payload) {
  res.statusCode=status;headers(res,'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}
function sameOrigin(req) {
  const origin=req.headers?.origin, host=req.headers?.host
  if(typeof origin!=='string'||typeof host!=='string'||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return false
  try{const u=new URL(origin);return (u.protocol==='http:'||u.protocol==='https:')&&u.host.toLowerCase()===host.toLowerCase()&&u.origin===origin}catch{return false}
}
async function readBody(req) {
  const length=Number(req.headers['content-length'])
  if(Number.isFinite(length)&&length>MAX_BODY_BYTES)throw fail(413,'分享请求过大')
  let size=0;const chunks=[]
  for await(const c of req){
    const chunk=Buffer.from(c);size+=chunk.length
    if(size>MAX_BODY_BYTES)throw fail(413,'分享请求过大')
    chunks.push(chunk)
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fail(400,'分享请求无效')}
}
export function registerShareRoutes(webCtx,{registry=new ShareRegistry()}={}) {
  const connection=Reflect.get(webCtx,'connection')
  const handler=kind=>async(req,res)=>{
    try{
      // Sharing modifies a network listener. Never use the legacy read-only fallback.
      if(typeof connection?.requestRejection!=='function')return respond(res,503,{ok:false,message:'当前 DSH 不支持安全的分享管理接口'})
      const rejection=connection.requestRejection(req)
      if(rejection!==undefined&&rejection!==null){res.statusCode=rejection;return res.end()}
      const method=kind==='list'?'GET':'POST'
      if(req.method!==method){res.setHeader('allow',method);return respond(res,405,{ok:false,message:'请求方法错误'})}
      if(kind==='list')return respond(res,200,{ok:true,shares:registry.list(),networks:registry.networks()})
      if(!sameOrigin(req)||!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))return respond(res,403,{ok:false,message:'只允许已登录 DSH 同源页面操作分享'})
      const body=await readBody(req)
      if(kind==='start')return respond(res,200,{ok:true,share:await registry.start(body)})
      if(typeof body?.id!=='string'||!/^([a-f0-9]{32})$/.test(body.id))throw fail(400,'分享 ID 无效')
      registry.stop(body.id)
      return respond(res,200,{ok:true})
    }catch(e){return respond(res,Number.isInteger(e?.status)?e.status:500,{ok:false,message:e?.status?e.message:'分享服务操作失败'})}
  }
  webCtx.effect(()=>()=>registry.dispose(),'dsh-livepage: close LAN shares')
  for(const [kind,path] of Object.entries(SHARE_PATHS))webCtx.effect(()=>webCtx.webServer.register({kind:'exact',path,handler:handler(kind)}),'dsh-livepage: LAN share '+kind)
  return registry
}
