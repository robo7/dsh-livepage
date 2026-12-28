const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn,execFileSync}=require('node:child_process')
const {setTimeout:delay}=require('node:timers/promises')
const root=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'lp-bg-'))
const repo=path.resolve(__dirname,'../../..')
const control=process.argv.slice(3).includes('--control')
const stage=root+'/stage',home=root+'/home',work=root+'/work',pages=home+'/.dsh/livepages'
const bin=fs.realpathSync(process.argv[2]||execFileSync('which',['dsh'],{encoding:'utf8'}).trim())
const sdk=path.resolve(path.dirname(bin),'../node_modules')
fs.symlinkSync(fs.existsSync(sdk+'/@deepseek-ai/dsh-llm')?sdk:path.resolve(path.dirname(bin),'../../..'),root+'/node_modules','junction')
const env={HOME:home,DSH_HOME:home+'/.dsh',PATH:process.env.PATH,CI:'true',LANG:'zh_CN.UTF-8',LP_TRACE:root+'/trace'}
console.log('Disposable test root',root)
fs.mkdirSync(work)
fs.mkdirSync(pages,{recursive:true})
fs.writeFileSync(env.LP_TRACE,'')
require('../../helpers/stage-test-package.cjs')(repo,stage)
function patch(file,from,to){
 const s=fs.readFileSync(stage+'/'+file,'utf8')
 if(s.split(from).length!==2)throw Error('Unexpected plugin source '+from)
 fs.writeFileSync(stage+'/'+file,s.replace(from,()=>to))
}
// Run the built shipping package. Bind ONLY the disposable sharing listeners to loopback.
// The foreground-control branch also disables the optional background-source capability.
const net="()=>[{name:'loopback',address:'127.0.0.1',mask:'255.0.0.0'}]"
patch('server/share.mjs','interfaces=lanInterfaces,sources=createShareSources()', 'interfaces='+net+',sources='+(control?'({prepare:async()=>null,bind:()=>()=>{}})':'createShareSources()'))
fs.copyFileSync(repo+'/examples/经营指标.v1.livepage.html',pages+'/经营看板.v1.livepage.html')
if(!control){
  const plain=fs.readFileSync(pages+'/经营看板.v1.livepage.html','utf8')
    .replace('经营看板','全量月报').replace(/,"share":.*?<\/script>/,'}</script>')
  fs.writeFileSync(pages+'/全量月报.v1.livepage.html',plain)
  fs.writeFileSync(pages+'/全量月报.data.json',JSON.stringify({net:4065900,target:4180000,month:11,extra:'PUBLIC_EXTRA'}))
}
fs.writeFileSync(pages+'/静态便签.v1.livepage.html','<!doctype html><html><title>静态便签</title><body><h1>公开便签</h1><p>可见的说明</p><div hidden>UNPUBLISHED_TEST_NOTE</div></body></html>')
fs.writeFileSync(pages+'/经营看板.data.json',JSON.stringify({net:4065900,target:4180000,month:11,private:'DO_NOT_PUBLISH'}))
fs.copyFileSync(__dirname+'/../agent-p0/fixture.mjs',root+'/fixture.mjs')
for(const f of ['trigger.mjs','flow.mjs'])fs.copyFileSync(__dirname+'/'+f,root+'/'+f)
fs.writeFileSync(root+'/patch.yml',`- id: sandbox-policy
  name: "@deepseek-ai/dsh-sandbox-policy"
  config:
    mode: workspace-write
    workspaceRoot: ${JSON.stringify(work)}
- insert:
    - id: lp-bg-model
      name: ${JSON.stringify(root+'/fixture.mjs')}
    - id: lp-bg-trigger
      name: ${JSON.stringify(root+'/trigger.mjs')}
- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config:
    provider: lpprobe
    model: fixture
`)
const opts={cwd:work,env,encoding:'utf8'}
const pkg=execFileSync('npm',['pack','--offline','--ignore-scripts','--silent'],{...opts,cwd:stage}).trim()
const version=execFileSync(process.execPath,[bin,'--version'],opts).trim()
console.log('DSH',version)
execFileSync(process.execPath,[bin,'plugin','--profile','web','add',stage+'/'+pkg,'--offline'],opts)
const log=root+'/web.log',fd=fs.openSync(log,'wx',0o600)
const server=spawn(process.execPath,[bin,'--profile','web','--patch',root+'/patch.yml','--no-open','--host','127.0.0.1','--port','0'],{...opts,stdio:['ignore',fd,fd]})
fs.closeSync(fd)
const stop=()=>{if(server.exitCode===null&&!server.signalCode)server.kill('SIGINT')}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
;(async()=>{
 try{
  for(let n=0;n<100;n++){
   if(server.exitCode!==null)throw Error('DSH failed to boot')
   const url=fs.readFileSync(log,'utf8').match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[^\s]+/)?.[0]
   if(url)return await require(control?'./browser.cjs':'./production.cjs')({root,pages,work,url,version,server,control})
   await delay(250)
  }
  throw Error('DSH startup timeout')
 }finally{stop()}
})().catch(e=>{console.error(e.stack.replace(/(token=|127\.0\.0\.1:\d+\/)[^\s]+/g,'[redacted]').slice(0,900));process.exitCode=1})
