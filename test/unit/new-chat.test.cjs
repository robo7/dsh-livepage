const assert=require('node:assert/strict'),fs=require('node:fs')
const code=fs.readFileSync(__dirname+'/../../src/client/client.base','utf8')
const {livepageWorkspace,newChat}=new Function(code.slice(code.indexOf('// Match DSH'))+'\nreturn {livepageWorkspace,newChat}')()
const signal=new AbortController().signal
const a={workspaceId:'a',sessionIds:['sa'],createdAt:'2026-12-21T00:00:00Z'},b={workspaceId:'b',sessionIds:['sb'],createdAt:'2026-12-22T00:00:00Z'}
function fixture({workspaces=[a,b],byId={sa:{updatedAt:10,retainedBy:{mainView:1}},sb:{updatedAt:100,retainedBy:{}}},skill=true,draftState='applied'}={}){
 let calls=[],draft='',opens=[]
 const w={phase:'ready',items:workspaces},s={phase:'ready',byId,ids:Object.keys(byId)},list=x=>({getSnapshot:()=>x,subscribe:()=>()=>{}})
 const ctx={workspaces:{list:list(w),initializeDefault:async()=>{calls.push('initialize');return {workspaceId:'init'}}},sessions:{list:list(s),create:async opts=>{calls.push(opts);return 'fresh'},using:async(id,opts,fn)=>fn({binding:{ctx:{}}})},remote:{skills:{list:async ({sessionId})=>{assert.equal(sessionId,'fresh');return {ok:true,value:{skills:skill?[{name:'livepage'}]:[]}}}}},conversation:{input:{requestDraftInitialization:(binding,opts)=>{assert.equal(opts.whenDraftExists,'keep');if(draftState==='applied')draft=opts.prompt;return draftState}}},uiWorkspace:{openSession:id=>opens.push(id)}}
 return {ctx,calls,opens,get draft(){return draft},w,s}
}
;(async()=>{
 let f=fixture();assert.equal(await livepageWorkspace(f.ctx,undefined,signal),'a');await newChat(f.ctx,undefined,'/livepage 我想创建一个活页，关于 ',signal);assert.deepEqual(f.calls,[{workspaceId:'a'}]);assert.deepEqual(f.opens,['fresh']);assert.equal(f.draft,'/livepage 我想创建一个活页，关于 ')
 f=fixture({byId:{sa:{updatedAt:10},sb:{updatedAt:100}}});assert.equal(await livepageWorkspace(f.ctx,undefined,signal),'b');assert.equal(await livepageWorkspace(f.ctx,'a',signal),'a')
 f=fixture({workspaces:[],byId:{}});await newChat(f.ctx,undefined,'/livepage ',signal);assert.deepEqual(f.calls,['initialize',{workspaceId:'init'}])
 f=fixture({workspaces:[],byId:{old:{updatedAt:10}}});await assert.rejects(newChat(f.ctx,undefined,'/livepage ',signal),/选择或创建工作区/);assert.deepEqual(f.calls,[])
 f=fixture({skill:false});await assert.rejects(newChat(f.ctx,undefined,'/livepage ',signal),/未找到可用/);assert.deepEqual(f.opens,[])
 f=fixture({draftState:'preserved'});await assert.rejects(newChat(f.ctx,undefined,'/livepage ',signal),/保留原草稿/);assert.deepEqual(f.opens,[])
 let g=fixture();g.w.phase='pending';const listeners=[];g.ctx.workspaces.list.subscribe=fn=>{listeners.push(fn);return()=>{}};const pending=livepageWorkspace(g.ctx,undefined,signal);g.w.phase='ready';listeners.forEach(fn=>fn());assert.equal(await pending,'a')
 console.log('OK new-chat workspace current/recent/initialization, explicit target, no-workspace refusal, skill validation, preserve existing draft, readiness')
})().catch(e=>{console.error(e);process.exitCode=1})
