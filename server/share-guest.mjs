// Only package-owned UI code is delivered. User HTML and its scripts never enter this renderer.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const seed=x=>JSON.stringify(x).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
const hash=x=>"'sha256-"+createHash('sha256').update(x).digest('base64')+"'"
const controller=`'use strict';(()=>{
 const e=document.getElementById('lp-init'),panel=document.getElementById('lp-view'),status=document.getElementById('lp-status');
 let current=JSON.parse(e.textContent);e.remove();
 let timer,waiting=false,stopped=false,errors=0;const sinks=new Set();
 const cover=msg=>{status.textContent=msg;status.hidden=!msg;panel.hidden=!!msg};
 const draw=()=>{if(current.status!=='live'||!current.data)return cover(current.status==='revoked'?'已停止同步：授权来源已改变，请联系分享者重新分享。':'后台同步已暂停。请联系分享者检查数据源。');cover('');for(const f of sinks)f(current.data,current.updatedAt)};
 window.LivePage=Object.freeze({subscribe(f){if(typeof f!=='function')return ()=>{};sinks.add(f);draw();return ()=>sinks.delete(f)}});
 window.__publicMetrics=current.config;
 const check=async()=>{
   if(waiting||stopped)return;waiting=true;clearTimeout(timer);
   try{
     const r=await fetch(location.pathname+'/state',{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'If-None-Match':'"'+current.revision+'"'},signal:AbortSignal.timeout(6000)});
     if(r.status===401){stopped=true;location.replace(location.pathname);return}
     if(r.status===404||r.status===410){stopped=true;cover('分享已停止');return}
     if(r.status===304){if(errors)draw();errors=0;return}
     if(!r.ok)throw Error();const next=await r.json();
     if(next.revision>=current.revision){current=next;draw()}errors=0;
   }catch{errors++;cover('暂时无法连接分享服务，正在重试…')}
   finally{waiting=false;if(!stopped)timer=setTimeout(check,errors?Math.min(30000,2000*errors):document.hidden?8000:2000)}
 };
 draw();timer=setTimeout(check,2000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 addEventListener('pagehide',()=>{clearTimeout(timer);stopped=true});
 addEventListener('pageshow',ev=>{if(ev.persisted){stopped=false;check()}});
})();`
const metricsJS=`'use strict';(()=>{
 const c=window.__publicMetrics, card=document.querySelector('#metrics'),select=document.querySelector('#metric-filter'),plot=document.querySelector('#metric-chart'),nodes=new Map();
 const format=(v,f)=>(v/f.divisor).toFixed(f.digits);
 for(const f of c.fields){const box=document.createElement('article'),label=document.createElement('h2'),strong=document.createElement('strong'),unit=document.createElement('small'),opt=document.createElement('option');
  label.textContent=f.label;unit.textContent=f.unit;box.append(label,strong,unit);card.append(box);opt.value=f.key;opt.textContent=f.label;select.append(opt);strong.dataset.field=f.key;nodes.set(f.key,{box,strong})}
 select.onchange=()=>{for(const [key,n] of nodes)n.box.hidden=!!select.value&&select.value!==key};
 if(!c.compare)plot.hidden=true;
 window.LivePage.subscribe((row,at)=>{for(const f of c.fields)nodes.get(f.key).strong.textContent=format(row[f.key],f);
  if(c.compare){const q=row[c.compare.target]>0?100*row[c.compare.actual]/row[c.compare.target]:NaN;document.querySelector('#public-rate').textContent=Number.isFinite(q)?q.toFixed(1)+'%':'—';document.querySelector('#public-bar').style.width=Math.max(0,Math.min(100,Number.isFinite(q)?q*.8:0))+'%'}
  document.querySelector('#public-at').textContent='更新于 '+new Date(at).toLocaleString('zh-CN')});
})();`
const metricsCSS='body{margin:0;background:#f4f7f6;color:#183a34;font:16px/1.6 system-ui}main.dashboard{max-width:880px;margin:5vh auto;padding:28px}header small,footer{color:#496c64}.dashboard h1{margin:4px 0 20px}.dashboard header{display:flex;align-items:center;justify-content:space-between;gap:16px}.dashboard select{font:inherit;padding:6px 10px;border-radius:8px;border:1px solid #afc9c2}.dashboard section.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px}.dashboard article,.score{padding:18px 22px;border:1px solid #d8e5e1;background:white;border-radius:14px}.dashboard h2{font-size:15px;color:#4b6c63;margin:0}.dashboard strong{font-size:30px;font-variant-numeric:tabular-nums}.dashboard article small{margin-left:6px}.dashboard .score{margin:14px 0}.track{height:12px;background:#e6f1ed;position:relative;border-radius:5px}.track i{display:block;background:#078469;height:100%;border-radius:5px}.track:after{content:"";position:absolute;left:80%;top:-3px;height:18px;border-left:2px solid #344f48}'
const statusCSS='[hidden]{display:none!important}#lp-status{margin:10vh auto;padding:20px;text-align:center;font:16px system-ui;color:#475569}'
let stats
function trustedStats(){
 if(stats)return stats
 const page=readFileSync(new URL('./guest-workstats.html',import.meta.url),'utf8').replace(/\r\n?/g,'\n'),css=page.match(/<style>([\s\S]*?)<\/style>/)?.[1],b=page.match(/<body>([\s\S]*?)<script>([\s\S]*?)<\/script>\s*<\/body>/)
 // Re-review the bundled public UI before allowing a changed template to run on the guest origin.
 if(!css||!b||createHash('sha256').update(page).digest('hex')!=='63929a6b458c8cb78fffa85250b99c75528d6f42bd99a2e5c9cb5b5c11318e39')throw Error('内置访客视图不可用')
 stats={html:b[1].replace('全部未归档会话','所选工作区 · 未归档会话'),css,js:b[2]}
 return stats
}
export function readyRenderer(kind){if(kind==='stats')trustedStats();return true}
export function publicState(r){return {revision:r.revision,status:r.bgStatus,updatedAt:r.updatedAt,config:r.source.config,data:r.publicData}}
export function guestDocument(r){
 const item=r.source.kind==='stats'?trustedStats():{css:metricsCSS,js:metricsJS,html:'<main class="dashboard"><header><div><small>只读分享 · 公开指标</small><h1>'+esc(r.title)+'</h1></div><label>显示 <select id="metric-filter"><option value="">全部指标</option></select></label></header><section id="metrics" class="cards"></section><section class="score" id="metric-chart"><h2>目标达成率</h2><strong id="public-rate"></strong><div class="track"><i id="public-bar"></i></div></section><footer id="public-at"></footer></main>'}
 const policy="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; script-src "+hash(controller)+' '+hash(item.js)+"; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'"
 const body='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(r.title)+'</title><style>'+item.css+statusCSS+'</style></head><body><div id="lp-status" role="status" hidden></div><div id="lp-view">'+item.html+'</div><script type="application/json" id="lp-init">'+seed(publicState(r))+'</script><script>'+controller+'</script><script>'+item.js+'</script></body></html>'
 return {policy,body}
}
