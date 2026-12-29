import {sharePolicy} from './share-policy.mjs'
import {registerOwnerRoute,sameOrigin} from './web-auth.mjs'
import {createShareSources} from './share-sources.mjs'
import {readyRenderer,guestShell,guestFrameDocument,publicState,publicFiles} from './share-guest.mjs'
import http from 'node:http'
import os from 'node:os'
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { MAX_HTML_BYTES } from './store.mjs'
const deriveKey=promisify(scrypt)

function boundedCall(operation,signal){
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
    const abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true})
    Promise.resolve().then(()=>{signal.throwIfAborted();return operation()}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))
  })
}
const MAX_SHARES = 16
const MAX_BODY_BYTES = 26 * 1024 * 1024
const MAX_DATA_BYTES = 512 * 1024
const MAX_STATE_BYTES = 262_144
const MAX_FILES_BYTES = 10 * 1024 * 1024
const MAX_FILE_ENTRIES = 8
const MAX_FILE_COUNT = 16
const FRAME_HANDLE_TTL_MS = 30000
const token = bytes => randomBytes(bytes).toString('hex')
const fail = (status, message) => Object.assign(new Error(message), { status })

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

function normalizeTheme(theme) {
  if (theme === undefined || theme === '') return ''
  if (theme === 'light' || theme === 'dark') return theme
  throw fail(400, '主题参数无效')
}

function validateData(data, scope) {
  if (data === undefined) return { hasData: false, stateData: null, stateJSON: '' }
  try { data=sharePolicy.project(scope,data) } catch(e) { throw fail(400,e.message) }
  let encoded
  try { encoded = JSON.stringify(data) } catch { throw fail(400, '分享数据格式无效') }
  if (encoded === undefined || Buffer.byteLength(encoded, 'utf8') > MAX_DATA_BYTES) throw fail(400, '分享数据过大')
  return { hasData: true, stateData: data, stateJSON: encoded }
}

function validatePageState(pageState) {
  if (pageState === undefined) return { allowState: false, hasPageState: false, pageState: null, pageStateJSON: '' }
  if (pageState === null) return { allowState: true, hasPageState: true, pageState: null, pageStateJSON: 'null' }
  let encoded
  try { encoded = JSON.stringify(pageState) } catch { throw fail(400, '页面状态格式无效') }
  if (encoded === undefined) throw fail(400, '页面状态格式无效')
  if (Buffer.byteLength(encoded, 'utf8') > MAX_STATE_BYTES) throw fail(413, '页面状态不能超过 256 KiB')
  return { allowState: true, hasPageState: true, pageState: JSON.parse(encoded), pageStateJSON: encoded }
}

function validateFiles(files) {
  if (files === undefined) return { files: [], filesJSON: '' }
  if (!Array.isArray(files) || files.length > MAX_FILE_ENTRIES) throw fail(400, '导入文件参数无效')
  let totalCount = 0, totalBytes = 0
  const normalized = []
  for (const entry of files) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw fail(400, '导入文件参数无效')
    const { inputId = '', inputName = '', inputIndex = 0, files: list } = entry
    if (typeof inputId !== 'string' || inputId.length > 256 ||
        typeof inputName !== 'string' || inputName.length > 256 ||
        !Number.isInteger(inputIndex) || inputIndex < 0 || inputIndex > 64 ||
        !Array.isArray(list) || !list.length) throw fail(400, '导入文件参数无效')
    const outFiles = []
    for (const f of list) {
      if (!f || typeof f !== 'object' || Array.isArray(f)) throw fail(400, '导入文件参数无效')
      if (++totalCount > MAX_FILE_COUNT) throw fail(400, '导入文件数量过多')
      const { name, type = '', lastModified = 0, base64 } = f
      if (typeof name !== 'string' || !name || name.length > 256 || /[\x00-\x1f]/.test(name) ||
          typeof type !== 'string' || type.length > 128 || /[\x00-\x1f]/.test(type) ||
          typeof base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length % 4 !== 0) {
        throw fail(400, '导入文件内容无效')
      }
      const approxBytes = Math.floor(base64.length * 3 / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0)
      totalBytes += approxBytes
      if (totalBytes > MAX_FILES_BYTES) throw fail(413, '导入文件总大小不能超过 10 MiB')
      outFiles.push({
        name,
        type,
        lastModified: Number.isFinite(lastModified) && lastModified >= 0 ? Math.trunc(lastModified) : 0,
        base64
      })
    }
    normalized.push({ inputId, inputName, inputIndex, files: outFiles })
  }
  return { files: normalized, filesJSON: normalized.length ? JSON.stringify(normalized) : '' }
}

function validate(input) {
  if (!input || typeof input!=='object' || Array.isArray(input)) throw fail(400,'分享参数无效')
  const allowed=['key','name','title','html','theme','data','files','pageState','password','dynamic','backgroundTicket']
  const {key,name,title,html,theme='',data,files,pageState,password='',dynamic=false,backgroundTicket}=input
  if(backgroundTicket!==undefined&&(typeof backgroundTicket!=='string'||!/^([a-f0-9]{48})$/.test(backgroundTicket)||html!==undefined||data!==undefined||files!==undefined||pageState!==undefined||dynamic))throw fail(400,'后台分享确认无效')
  if(typeof dynamic!=='boolean'||Object.keys(input).some(k=>!allowed.includes(k))||
      typeof key!=='string'||key.length<1||key.length>512||/[\x00-\x1f]/.test(key)||
      typeof name!=='string'||name.length>512||/[\x00-\x1f]/.test(name)||
      typeof title!=='string'||!title.trim()||title.length>200||
      typeof password!=='string'||Buffer.byteLength(password)>128)throw fail(400,'分享参数或密码无效')
  if(password&&password.length<4)throw fail(400,'访问密码至少 4 个字符')
  let checkedHtml=''
  if(!backgroundTicket){
    if(typeof html!=='string'||!html.trim())throw fail(400,'当前活页内容无效')
    if(Buffer.byteLength(html,'utf8')>MAX_HTML_BYTES)throw fail(413,'当前活页内容过大，无法分享')
    checkedHtml=html
  }
  const checkedTheme=normalizeTheme(theme)
  const scope=sharePolicy.foreground(checkedHtml)
  if(scope?.kind==='invalid')throw fail(400,'分享声明无效，请检查活页的数据源和公开字段。')
  if(scope?.kind==='metrics'&&files!==undefined)throw fail(400,'公开指标分享不允许附带原始文件')
  if(scope?.kind==='metrics'&&pageState!==undefined)throw fail(400,'公开指标分享不允许附带页面状态')
  const checkedData=validateData(data,scope)
  const checkedFiles=validateFiles(files)
  const checkedPageState=validatePageState(pageState)
  return {
    key,name,title,html:checkedHtml,theme:checkedTheme,
    ...checkedData,...checkedPageState,scope,allowFiles:files!==undefined,allowData:data!==undefined,
    files:checkedFiles.files,
    filesJSON:checkedFiles.filesJSON,
    filesRevision:checkedFiles.files.length?1:0,
    pageStateRevision:checkedPageState.hasPageState?1:0,
    password,dynamic,backgroundTicket,revision:1
  }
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
function sessionHashOf(record,req){
  if(!record.passwordHash)return null
  const c=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(passwordCookie+'='))
  const value=c?.slice(passwordCookie.length+1)
  if(!value||!/^[a-f0-9]{64}$/.test(value))return false
  const hash=digest(value)
  const expiry=record.sessions.get(hash)
  return expiry&&expiry>Date.now()?hash:false
}
function issueFrameHandle(record,sessionHash){
  const now=Date.now()
  for(const [k,v] of record.frameHandles)if(v.expiresAt<=now)record.frameHandles.delete(k)
  while(record.frameHandles.size>=128)record.frameHandles.delete(record.frameHandles.keys().next().value)
  const handle=token(24),nonce=token(16)
  record.frameHandles.set(handle,{nonce,sessionHash,expiresAt:now+FRAME_HANDLE_TTL_MS})
  return {handle,nonce}
}
function consumeFrameHandle(record,handle){
  const entry=record.frameHandles.get(handle)
  if(!entry)return null
  record.frameHandles.delete(handle)
  if(entry.expiresAt<=Date.now())return null
  if(record.passwordHash){
    const expiry=entry.sessionHash&&record.sessions.get(entry.sessionHash)
    if(!expiry||expiry<=Date.now())return null
  }
  return entry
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
  constructor({interfaces=lanInterfaces,sources=createShareSources(),interval=2500}={}) {
    this.sources=sources;this.interval=interval;this.life=new AbortController();this.tickets=new Map();this.authEpoch=new Map();this.preparing=0
    this.interfaces=interfaces
    this.records=new Map()
    this.keys=new Map()
    this.disposed=false
  }
  networks() {return this.interfaces().map(({name,address})=>({name,address}))}
  publicInfo(r) {
    return {id:r.id,key:r.key,name:r.name,title:r.title,address:r.address,url:'http://'+r.address+':'+r.port+'/'+r.publicToken,passwordProtected:!!r.passwordHash,startedAt:r.startedAt,mode:r.source?'background':r.dynamic?'foreground':'interactive',status:r.bgStatus||'ready',revision:r.revision,updatedAt:r.updatedAt||r.startedAt}
  }
  list() {return [...this.records.values()].filter(r=>r.ready).map(r=>this.publicInfo(r))}
  dropTickets(key){for(const [t,v] of this.tickets)if(v.key===key||v.until<=Date.now())this.tickets.delete(t)}
  invalidate(key){const x=this.authEpoch.get(key);if(x)x.rev++;this.dropTickets(key)}
  revoke({key,name}={}){
    if(typeof key!=='string'||typeof name!=='string'||key.length>512||name.length>512)throw fail(400,'来源无效')
    this.invalidate(key)
    const r=this.records.get(this.keys.get(key))
    if(r&&r.name===name&&(r.source||r.allowData))this.close(r)
  }
  async prepare(input){
    if(this.disposed||!input||typeof input.key!=='string'||input.key.length>512||this.preparing>=8||this.keys.has(input.key))return null
    const key=input.key,x=this.authEpoch.get(key)||{rev:0,n:0},epoch=x.rev
    x.n++;this.authEpoch.set(key,x);this.preparing++
    try{
      const s=AbortSignal.any([this.life.signal,AbortSignal.timeout(4500)]),source=await boundedCall(()=>this.sources.prepare(input,s),s)
      if(!source)return null
      readyRenderer(source.kind)
      const sample=await boundedCall(()=>source.read(s),s);s.throwIfAborted()
      if(this.disposed||x.rev!==epoch||this.keys.has(key))return null
      for(const [t,v] of this.tickets)if(v.until<=Date.now())this.tickets.delete(t)
      while(this.tickets.size>=64)this.tickets.delete(this.tickets.keys().next().value)
      const ticket=token(24)
      this.tickets.set(ticket,{key,name:input.name,source,until:Date.now()+120000})
      return {ticket,kind:source.kind,notice:source.notice,preview:source.kind==='metrics'?source.config.fields.map(f=>f.label+'：'+sample[f.key]).join('；'):''}
    }catch{return null}finally{this.preparing--;if(--x.n===0)this.authEpoch.delete(key)}
  }
  async refreshBackground(r,initial=false){
    if(!r.source||r.reading||r.controller.signal.aborted||r.permanent)return
    r.reading=true
    try{
      const sig=AbortSignal.any([r.controller.signal,AbortSignal.timeout(5000)])
      const data=await boundedCall(()=>r.source.read(sig),sig);sig.throwIfAborted()
      if(this.records.get(r.id)!==r)return
      const encoded=JSON.stringify(data)
      if(r.publicJSON!==encoded||r.bgStatus!=='live'){
        r.publicData=data;r.publicJSON=encoded;r.bgStatus='live';r.updatedAt=Date.now();r.revision++
      }
    }catch(e){
      if(r.controller.signal.aborted)return
      if(initial)throw fail(409,'来源已变化或暂不可用，请重新确认')
      const status=e.final?'revoked':'paused'
      if(r.bgStatus!==status){r.publicData=null;r.publicJSON=null;r.bgStatus=status;r.updatedAt=Date.now();r.revision++}
      if(e.final){r.permanent=true;clearInterval(r.timer)}
    }finally{r.reading=false}
  }
  async start(input) {
    if(this.disposed)throw fail(503,'分享服务已关闭')
    const p=validate(input)
    if(this.keys.has(p.key))throw fail(409,'该活页正在分享，请先停止')
    if(this.records.size>=MAX_SHARES)throw fail(429,'本机分享数量已达上限')
    const network=this.interfaces()[0]
    if(!network)throw fail(400,'请选择本机可用的局域网地址')
    const {password,backgroundTicket,...rest}=p
    let source
    if(backgroundTicket){
      const v=this.tickets.get(backgroundTicket)
      if(!v||v.until<=Date.now()||v.key!==p.key||v.name!==p.name)throw fail(409,'分享确认已失效，请重新打开分享框')
      source=v.source
      rest.html=typeof source.html==='string'?source.html:''
    }
    this.invalidate(p.key)
    const record={...rest,source,controller:new AbortController(),bgStatus:source?'starting':null,address:network.address,network,id:token(16),publicToken:token(32),startedAt:Date.now(),ready:false,sockets:new Set(),passwordSalt:null,passwordHash:null,sessions:new Map(),frameHandles:new Map(),attempts:new Map(),attemptsGlobal:[]}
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
      const framePrefix=root+'/frame/'
      if(req.url&&req.url.startsWith(framePrefix)){
        if(req.method!=='GET'){headers(res,'text/plain; charset=utf-8');res.statusCode=405;res.setHeader('allow','GET');return res.end()}
        const handle=req.url.slice(framePrefix.length)
        if(!/^[a-f0-9]{48}$/.test(handle)){headers(res,'text/plain; charset=utf-8');res.statusCode=404;return res.end('Not found')}
        const entry=consumeFrameHandle(record,handle)
        if(!entry){headers(res,'text/plain; charset=utf-8');res.statusCode=404;return res.end('Not found')}
        const doc=guestFrameDocument(record,entry.nonce)
        headers(res,'text/html; charset=utf-8',doc.policy)
        return res.end(doc.body)
      }
      const hasState=!!(record.source||record.dynamic)
      const stateURL=hasState&&req.url===root+'/state'
      const filesURL=record.allowFiles&&req.url===root+'/files'
      if(!stateURL&&!filesURL&&req.url!==root){headers(res,'text/plain; charset=utf-8');res.statusCode=404;return res.end('Not found')}
      const sessionHash=sessionHashOf(record,req)
      if(sessionHash===false){
        headers(res,'text/html; charset=utf-8',policyBase+"; form-action 'self'")
        res.statusCode=401;return res.end(req.method==='HEAD'?undefined:loginDocument(record))
      }
      if(hasState)res.setHeader('X-View-Revision',String(record.revision))
      if(stateURL){
        const etag='"'+record.revision+'"'
        headers(res,'application/json; charset=utf-8',policyBase);res.setHeader('etag',etag)
        if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end()}
        return res.end(req.method==='HEAD'?undefined:JSON.stringify(publicState(record)))
      }
      if(filesURL){
        const etag='"f'+record.filesRevision+'"'
        headers(res,'application/json; charset=utf-8',policyBase);res.setHeader('etag',etag)
        if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end()}
        return res.end(req.method==='HEAD'?undefined:JSON.stringify(publicFiles(record)))
      }
      if(req.method==='HEAD'){
        headers(res,'text/html; charset=utf-8',policyBase)
        return res.end()
      }
      const {handle,nonce}=issueFrameHandle(record,sessionHash)
      const page=guestShell(record,handle,nonce)
      headers(res,'text/html; charset=utf-8',page.policy)
      return res.end(page.body)
    })
    server.maxConnections=64
    server.maxHeadersCount=64
    record.server=server
    server.on('connection',socket=>{record.sockets.add(socket);socket.on('close',()=>record.sockets.delete(socket))})
    this.records.set(record.id,record)
    this.keys.set(record.key,record.id)
    try{
      if(source)await this.refreshBackground(record,true)
      if(password){record.passwordSalt=randomBytes(16);record.passwordHash=await deriveKey(password,record.passwordSalt,32)}
      if(this.disposed||!this.records.has(record.id))throw fail(503,'分享服务已关闭')
      await boundedCall(()=>new Promise((resolve,reject)=>{
        server.once('error',reject)
        server.listen({host:record.address,port:0,exclusive:true,signal:record.controller.signal},()=>{
          server.off('error',reject)
          if(record.controller.signal.aborted){server.close();reject(fail(409,'分享已停止'));return}
          resolve()
        })
      }),record.controller.signal)
      if(this.disposed||!this.records.has(record.id))throw fail(503,'分享服务已关闭')
      record.port=server.address().port
      record.ready=true
      if(source){record.timer=setInterval(()=>{void this.refreshBackground(record)},this.interval);record.timer.unref?.()}
      server.on('error',()=>this.close(record))
      server.unref()
      return this.publicInfo(record)
    }catch(e){this.close(record);if(e?.status)throw e;throw fail(503,'无法在该局域网地址启动分享服务，请检查网络')}
  }
  update(input) {
    if(!input||typeof input!=='object'||Array.isArray(input))throw fail(400,'分享更新参数无效')
    const allowed=['id','key','name','data','files','pageState','theme']
    if(Object.keys(input).some(k=>!allowed.includes(k)))throw fail(400,'分享更新参数无效')
    const {id,key,name,data,files,pageState,theme}=input
    const record=this.records.get(id)
    if(!record?.ready)throw fail(404,'分享已停止或不存在')
    if(!record.dynamic||record.source||record.key!==key||record.name!==name)throw fail(409,'分享版本不匹配')
    if(data!==undefined&&!record.allowData)throw fail(409,'本次分享未授权实时数据')
    if(files!==undefined&&!record.allowFiles)throw fail(409,'本次分享未授权原始文件')
    if(pageState!==undefined&&!record.allowState)throw fail(409,'本次分享未授权页面状态')
    const nextData=validateData(data,record.scope)
    const nextFiles=validateFiles(files)
    const nextPageState=validatePageState(pageState)
    let changed=false
    if(theme!==undefined){
      const nextTheme=normalizeTheme(theme)
      if(record.theme!==nextTheme){record.theme=nextTheme;changed=true}
    }
    if(data!==undefined){
      if(!record.hasData||record.stateJSON!==nextData.stateJSON){
        record.hasData=nextData.hasData
        record.stateData=nextData.stateData
        record.stateJSON=nextData.stateJSON
        changed=true
      }
    }
    if(files!==undefined){
      if(record.filesJSON!==nextFiles.filesJSON){
        record.files=nextFiles.files
        record.filesJSON=nextFiles.filesJSON
        record.filesRevision++
        changed=true
      }
    }
    if(pageState!==undefined){
      if(!record.hasPageState||record.pageStateJSON!==nextPageState.pageStateJSON){
        record.hasPageState=true
        record.pageState=nextPageState.pageState
        record.pageStateJSON=nextPageState.pageStateJSON
        record.pageStateRevision++
        changed=true
      }
    }
    if(changed){
      record.updatedAt=Date.now()
      record.revision++
    }
  }
  close(record) {
    if(this.records.get(record.id)!==record)return
    record.ready=false
    clearInterval(record.timer);record.controller.abort();record.publicData=null;record.publicJSON=null;record.stateData=null;record.stateJSON='';record.hasPageState=false;record.pageState=null;record.pageStateJSON='';record.pageStateRevision=0;record.files=[];record.filesJSON='';record.html='';this.invalidate(record.key)
    record.sessions.clear();record.frameHandles.clear();record.attempts.clear();record.attemptsGlobal=[]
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
  dispose() {this.disposed=true;this.life.abort();this.tickets.clear();for(const r of [...this.records.values()])this.close(r)}
}

export const SHARE_PATHS={prepare:'/livepage-api/share/prepare',revoke:'/livepage-api/share/revoke',list:'/livepage-api/shares',start:'/livepage-api/share/start',update:'/livepage-api/share/update',stop:'/livepage-api/share/stop'}
function respond(res,status,payload) {
  res.statusCode=status;headers(res,'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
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
  const handler=kind=>async(req,res)=>{
    try{
      const method=kind==='list'?'GET':'POST'
      if(req.method!==method){res.setHeader('allow',method);return respond(res,405,{ok:false,message:'请求方法错误'})}
      if(kind==='list')return respond(res,200,{ok:true,shares:registry.list(),networks:registry.networks(),backgroundVersion:1})
      if(!sameOrigin(req)||!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))return respond(res,403,{ok:false,message:'只允许已登录 DSH 同源页面操作分享'})
      const body=await readBody(req)
      if(kind==='prepare')return respond(res,200,{ok:true,background:await registry.prepare(body)})
      if(kind==='revoke'){registry.revoke(body);return respond(res,200,{ok:true})}
      if(kind==='start')return respond(res,200,{ok:true,share:await registry.start(body)})
      if(typeof body?.id!=='string'||!/^([a-f0-9]{32})$/.test(body.id))throw fail(400,'分享 ID 无效')
      if(kind==='update')registry.update(body)
      else registry.stop(body.id)
      return respond(res,200,{ok:true})
    }catch(e){return respond(res,Number.isInteger(e?.status)?e.status:500,{ok:false,message:e?.status?e.message:'分享服务操作失败'})}
  }
  webCtx.inject?.(['sessionController','workspaceController'],dep=>dep.effect(()=>registry.sources.bind(dep),'dsh-livepage: share statistics'))
  webCtx.effect(()=>()=>registry.dispose(),'dsh-livepage: close LAN shares')
  for(const [kind,path] of Object.entries(SHARE_PATHS))webCtx.effect(()=>registerOwnerRoute(webCtx,path,handler(kind)),'dsh-livepage: LAN share '+kind)
  return registry
}
