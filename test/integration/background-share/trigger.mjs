// The disposable host's local driver only; neither visitors nor plugin endpoints expose these commands.
import {appendFileSync,existsSync,realpathSync,mkdirSync} from 'node:fs'
import path from 'node:path'
export const name='lp-test-trigger'
export const inject=['sessionController','workspaceController']
export function apply(ctx){
 const trace=status=>appendFileSync(process.env.LP_TRACE,JSON.stringify({at:Date.now(),status})+'\n')
 ctx.effect(()=>{
  const ac=new AbortController()
  let active=false,started=false,other=false,archived=false,origin
  async function write(workspaceId){
    const {sessionId}=await ctx.sessionController.create({workspaceId})
    const result=await ctx.sessionController.prompt({sessionId,requestId:crypto.randomUUID(),mode:'queue',content:[{type:'text',text:'LP_TEST_PRIVATE_NOTE'}]},ac.signal)
    trace({accepted:result.accepted})
    // 0.2.0-rc.2 has no optional wait; browser assertions await the actual file and projection.
    if(typeof ctx.sessionController.wait==='function')await ctx.sessionController.wait({sessionId,afterSeq:0,timeoutMs:20000,maxMessages:5},ac.signal)
    return sessionId
  }
  const run=async()=>{
   if(active||ac.signal.aborted)return;active=true
   try{
    if(!started&&existsSync('run-probe')){
      started=true;const it=ctx.workspaceController.follow(ac.signal)[Symbol.asyncIterator]()
      let workspaceId
      try{const f=await it.next();workspaceId=f.value?.value?.items?.find(w=>realpathSync(w.path)===realpathSync(process.cwd()))?.workspaceId}finally{await it.return?.()}
      if(!workspaceId)throw Error('isolated workspace missing')
      origin=await write(workspaceId);trace({workspaceWrite:true})
    }else if(origin&&!other&&existsSync('run-other')){
      other=true;const dir=path.resolve('second-test-workspace');mkdirSync(dir,{recursive:true})
      const {workspace}=await ctx.workspaceController.create({path:dir})
      await write(workspace.workspaceId);trace({unsharedWorkspaceWrite:true})
    }else if(origin&&!archived&&existsSync('run-archive')){
      archived=true;await ctx.workspaceController.archiveSession({sessionId:origin});trace({archived:true})
    }
   }catch(e){trace({failure:e.message.slice(0,140)})}finally{active=false}
  }
  const timer=setInterval(run,300)
  return ()=>{clearInterval(timer);ac.abort()}
 },'LP test trigger')
}
