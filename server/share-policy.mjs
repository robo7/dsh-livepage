// Bundled into the owner UI as well as imported by the Host.
export const sharePolicy=(()=>{
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
  const only=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k))
  const safeKey=k=>typeof k==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(k)&&!['constructor','prototype','toString','valueOf'].includes(k)
  const label=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&/^[\p{L}\p{N} %％°·（）()_-]+$/u.test(x)
  function parseLivepageHeader(html){
    if(typeof html!=='string'||(html.match(/<script\b[^<>]*?\s+id\s*=\s*(?:"livepage"|'livepage'|livepage(?=[\s/>]))/gi)||[]).length!==1)return null
    const m=html.slice(0,65536).match(/<script id="livepage" type="application\/json">([^<]{1,6000})<\/script>/)
    if(!m)return null
    // Deliberately narrow header grammar: an example hidden in a comment or template is not a declaration.
    const before=html.slice(0,m.index);let pos=0
    const header=/\s+|<!doctype\s+html\s*>|<(?:html|head|meta)\b[^<>]*>|<title\b[^<>]*>[^<>]*<\/title\s*>|<!--[\s\S]*?-->/giy
    while(pos<before.length){header.lastIndex=pos;const part=header.exec(before);if(!part)return null;pos=header.lastIndex}
    try{const raw=JSON.parse(m[1]);return obj(raw)?raw:null}catch{return null}
  }

  function publicMetrics(html){
    const raw=parseLivepageHeader(html)
    if(!raw)return null
    const sh=raw.share
    if(raw.v!==1||raw.source!=='json'||!only(sh,['view','fields','compare'])||sh.view!=='metrics'||!Array.isArray(sh.fields)||sh.fields.length<1||sh.fields.length>12)return null
    const fields=[],seen=new Set()
    for(const x of sh.fields){
      if(!only(x,['key','label','unit','divisor','digits'])||!safeKey(x.key)||seen.has(x.key)||!label(x.label,32)||
         (x.unit!==undefined&&!label(x.unit,8))||![1,100,1000,10000,1000000].includes(x.divisor??1)||
         !Number.isInteger(x.digits??0)||(x.digits??0)<0||(x.digits??0)>4)return null
      seen.add(x.key);fields.push({key:x.key,label:x.label,unit:x.unit||'',divisor:x.divisor??1,digits:x.digits??0})
    }
    let compare=null
    if(sh.compare!==undefined){
      const c=sh.compare
      if(!only(c,['actual','target'])||!seen.has(c.actual)||!seen.has(c.target)||c.actual===c.target)return null
      compare={actual:c.actual,target:c.target}
    }
    return {kind:'metrics',fields,compare}
  }

  function jsonShareConfig(html){
    const raw=parseLivepageHeader(html)
    if(!raw||raw.v!==1||raw.source!=='json')return null
    if(raw.share!==undefined)return publicMetrics(html)
    if(!only(raw,['v','source']))return null
    return {kind:'json'}
  }


  // Match the viewer's more permissive declaration syntax too. If the strict
  // parser cannot verify a declared scope, never fall back to the whole row.
  function foreground(html){
    const match=html.match(/<script id="livepage" type="application\/json">([\s\S]*?)<\/script>/i)
    if(!match)return null
    let raw
    try{raw=JSON.parse(match[1])}catch{return {kind:'invalid'}}
    if(!obj(raw))return {kind:'invalid'}
    if(raw.share!==undefined||raw.source==='json'){
      return jsonShareConfig(html)||{kind:'invalid'}
    }
    return null
  }

  function project(config,row){
    if(config?.kind==='invalid')throw Error('分享声明无效，请检查活页的数据源和公开字段。')
    if(config?.kind!=='metrics')return row
    const result={}
    for(const {key} of config.fields){
      if(!obj(row)||!Object.hasOwn(row,key)||!Number.isFinite(row[key])||Math.abs(row[key])>Number.MAX_SAFE_INTEGER)
        throw Error('公开字段缺失或数值无效，请检查数据源。')
      result[key]=row[key]
    }
    return result
  }
  return {obj,only,publicMetrics,jsonShareConfig,foreground,project}
})()
