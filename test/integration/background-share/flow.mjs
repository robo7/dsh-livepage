// Deterministic adapter response, using DSH's built-in write tool in the isolated work directory.
export function* respond(messages){
 if(!JSON.stringify(messages).includes('background-write')){
  const block={type:'tool-call',id:'background-write',name:'write',arguments:JSON.stringify({file_path:'proof.md',content:'one\ntwo\nthree\nfour'})}
  yield {type:'block-start',index:0,blockType:'tool-call'}
  yield {type:'tool-call-delta',index:0,id:block.id,name:block.name,argumentsDelta:block.arguments}
  yield {type:'block-end',index:0,block}
  yield {type:'finish',reason:{kind:'tool-calls'}}
  return
 }
 yield {type:'block-start',index:0,blockType:'text'}
 yield {type:'text-delta',index:0,text:'Done'}
 yield {type:'block-end',index:0,block:{type:'text',text:'Done'}}
 yield {type:'finish',reason:{kind:'stop'}}
}
