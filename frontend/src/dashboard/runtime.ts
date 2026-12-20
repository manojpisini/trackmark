// @ts-nocheck
export function initDashboard() {
window.setLogView=function(v){
  if(!window.ui)window.ui={};
  window.ui.logView=v;
  try{const cur=JSON.parse(localStorage.getItem("tm-ui")||"{}");cur.logView=v;localStorage.setItem("tm-ui",JSON.stringify(cur))}catch(e){}
  if(typeof paint==="function")paint();
};
window.setTicketView=function(v){
  if(!window.ui)window.ui={};
  window.ui.ticketView=v;
  try{const cur=JSON.parse(localStorage.getItem("tm-ui")||"{}");cur.ticketView=v;localStorage.setItem("tm-ui",JSON.stringify(cur))}catch(e){}
  if(typeof paint==="function")paint();
};
window.setDoc=function(v){
  if(!window.ui)window.ui={};
  window.ui.doc=v;
  try{const cur=JSON.parse(localStorage.getItem("tm-ui")||"{}");cur.doc=v;localStorage.setItem("tm-ui",JSON.stringify(cur))}catch(e){}
  if(typeof paint==="function")paint();
};
window.VIEW=function(S,ui){
const P=S.phases,T=P.flatMap(p=>p.tasks.map(t=>({...t,p:p.id}))),n=T.length,cnt=s=>T.filter(t=>t.s===s).length,d=cnt("done"),w=cnt("wip"),b=cnt("blocked"),pct=n?Math.round(100*d/n):0,now=Date.now();
const days=Object.keys(S.doneByDay).sort(),I={open:"○",wip:"◐",done:"●",blocked:"✕"},G=S.git||{ok:false},cm=G.commits||[],C=S.config,F=window.FORGE,byT={};cm.forEach(x=>x.ids.forEach(i=>(byT[i]=byT[i]||[]).push(x)));
const v7=days.filter(x=>now-Date.parse(x)<7*864e5).reduce((a,x)=>a+S.doneByDay[x],0)/7,lc={ok:0,info:0,warn:0,error:0};S.log.forEach(r=>lc[r.lvl]=(lc[r.lvl]||0)+1);
const TK=S.tickets||[],tk_open=TK.filter(t=>t.status==="open").length,tk_wip=TK.filter(t=>t.status==="wip").length,tk_breached=TK.filter(t=>t.sla_status==="breached").length,tk_atrisk=TK.filter(t=>t.sla_status==="at-risk").length;
const OR=["initial","user","agent","import"],oc=k=>T.filter(t=>t.src===k).length;
const seg=(a,b2,c2,t)=>`<div class="bar"><i class="bg-a" style="width:${100*a/(t||1)}%"></i><i style="width:${100*b2/(t||1)}%;background:color-mix(in srgb,var(--a) 40%,var(--l))"></i><i class="bg-b" style="width:${100*c2/(t||1)}%"></i></div>`;
const kpi=(l,v,k="",x="")=>`<div class="c kpi">${x}<div><b class="${k}">${v}</b><span class="l">${l}</span></div></div>`;
const ring=(p,sz=44)=>{const r=sz/2-4.5,c=2*Math.PI*r;return`<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" role="img" aria-label="${p}% complete" style="flex:none"><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="var(--l)" stroke-width="${sz>50?5:4.2}"/><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="var(--a)" stroke-width="${sz>50?5:4.2}" stroke-linecap="round" stroke-dasharray="${(c*p/100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${sz/2} ${sz/2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" style="font:700 ${sz>50?13:11.5}px var(--mono);fill:var(--t)">${p}%</text></svg>`};
const spark=(w=76,h=28)=>{const v=Array.from({length:14},(_,i)=>S.doneByDay[ymd(new Date(now-(13-i)*864e5))]||0),mx=Math.max(1,...v);return`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="tasks done per day, last 14 days" style="flex:none">${v.map((x,i)=>`<rect x="${(i*(w/14)).toFixed(1)}" y="${h-Math.max(2,x/mx*(h-4))}" width="${Math.max(2,w/14-1.8).toFixed(1)}" height="${Math.max(2,x/mx*(h-4))}" rx="1" fill="var(--a)" opacity="${x?1:.2}"/>`).join("")}</svg>`};
const overviewKpi=()=>{
  const done7=days.filter(x=>now-Date.parse(x)<7*864e5).reduce((a,x)=>a+S.doneByDay[x],0);
  const w_tasks=T.filter(t=>t.s==="wip"), b_tasks=T.filter(t=>t.s==="blocked");
  const next_ms=(S.schedule||[]).find(m=>m.status!=="done")||(S.schedule||[])[0];
  const next_ms_days=next_ms?Math.ceil((Date.parse(next_ms.due)-now)/864e5):null;
  return `
  <div class="c kpi-card hl-a" data-k="kpi-tasks">
    <div class="kpi-head">
      <span class="title">${ic("plan")}Tasks</span>
      <span class="chip ${pct===100?'ok':'a'}" style="font-size:10px;padding:1px 6px">${pct}% complete</span>
    </div>
    <div class="kpi-val-row">
      <div>
        <div class="kpi-num">${d}<small>/${n}</small></div>
        <div class="m" style="font-size:11px;margin-top:2px">${n-d} open remaining</div>
      </div>
      ${ring(pct,44)}
    </div>
    <div class="kpi-foot">
      ${seg(d,w,b,n)}
    </div>
  </div>

  <div class="c kpi-card ${w?'hl-a':''}" data-k="kpi-wip">
    <div class="kpi-head">
      <span class="title">${ic("play")}In Progress</span>
      <span class="chip ${w?'a':'ok'}" style="font-size:10px;padding:1px 6px">${w?'in flight':'idle'}</span>
    </div>
    <div class="kpi-val-row">
      <div>
        <div class="kpi-num ${w?'a':''}">${w}</div>
        <div class="m" style="font-size:11px;margin-top:2px">${w===1?'1 active task':w?w+' active tasks':'ready for next'}</div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:color-mix(in srgb,var(--a) 14%,transparent);color:var(--a);flex:none">
        ${w?'<span class="spin" style="margin:0;width:15px;height:15px;border-color:var(--a);border-top-color:transparent"></span>':ic("tasks")}
      </div>
    </div>
    <div class="kpi-foot">
      ${w_tasks.length?`<span style="overflow:hidden;text-overflow:ellipsis" title="${e(w_tasks[0].id+': '+w_tasks[0].t)}"><code>${e(w_tasks[0].id)}</code> ${e(w_tasks[0].t)}</span>`:'<span class="m">Pick task with <code>TM next</code></span>'}
    </div>
  </div>

  <div class="c kpi-card ${b?'hl-b':''}" data-k="kpi-blocked">
    <div class="kpi-head">
      <span class="title">${ic("x")}Blocked</span>
      <span class="chip ${b?'b':'ok'}" style="font-size:10px;padding:1px 6px">${b?'attention':'clear'}</span>
    </div>
    <div class="kpi-val-row">
      <div>
        <div class="kpi-num ${b?'b':'ok'}">${b}</div>
        <div class="m" style="font-size:11px;margin-top:2px">${b?'needs resolution':'no impediment'}</div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:color-mix(in srgb,${b?'var(--b)':'var(--ok)'} 14%,transparent);color:${b?'var(--b)':'var(--ok)'};flex:none">
        ${ic(b?"x":"check")}
      </div>
    </div>
    <div class="kpi-foot">
      ${b_tasks.length?`<span class="b" style="overflow:hidden;text-overflow:ellipsis" title="${e(b_tasks[0].id+': '+b_tasks[0].t)}"><code>${e(b_tasks[0].id)}</code> ${e(b_tasks[0].t)}</span>`:'<span class="ok mono">Flow unobstructed ✓</span>'}
    </div>
  </div>

  <div class="c kpi-card hl-a" data-k="kpi-velocity">
    <div class="kpi-head">
      <span class="title">${ic("sparkle")}Velocity</span>
      <span class="chip a" style="font-size:10px;padding:1px 6px">7d run-rate</span>
    </div>
    <div class="kpi-val-row">
      <div>
        <div class="kpi-num a">${v7.toFixed(1)}<small>/day</small></div>
        <div class="m" style="font-size:11px;margin-top:2px">${done7} tasks in 7d</div>
      </div>
      ${spark(76,28)}
    </div>
    <div class="kpi-foot">
      <span class="m">14-day completion trend</span>
    </div>
  </div>

  <div class="c kpi-card" data-k="kpi-forecast">
    <div class="kpi-head">
      <span class="title">${ic("git")}Forecast ETA</span>
      <span class="chip ${(S.forecast&&((S.forecast.p80_days??Math.ceil((new Date(S.forecast.p80+"T00:00:00")-new Date())/86400000))>14))?'w':'ok'}" style="font-size:10px;padding:1px 6px">${(()=>{const fD=d=>d?Math.max(0,Math.ceil((new Date(d+"T00:00:00")-new Date())/86400000)):null;const p50d=S.forecast?(S.forecast.p50_days??fD(S.forecast.p50)):next_ms_days;return p50d!==null?p50d+"d left":"on track"})()}</span>
    </div>
    <div class="kpi-val-row">
      <div>
        <div class="kpi-num" style="font-size:17px;letter-spacing:-.3px">${S.forecast?e(S.forecast.p50):(next_ms?e(next_ms.due):"—")}</div>
        <div class="m" style="font-size:11px;margin-top:2px">${next_ms?e(next_ms.name):'target'}</div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:color-mix(in srgb,var(--a) 14%,transparent);color:var(--a);flex:none">
        ${ic("plan")}
      </div>
    </div>
    <div class="kpi-foot">
      ${S.forecast?`<span class="mono m" style="font-size:10.5px">p50 ${e(S.forecast.p50.slice(5))} · p80 ${e(S.forecast.p80.slice(5))}</span>`:next_ms?`<span class="mono m">${e(next_ms.due)} (${next_ms.pct}%)</span>`:'<span class="m">Schedule on track</span>'}
    </div>
  </div>

  <div class="c kpi-card ${lc.error?'hl-b':lc.warn?'hl-w':'hl-ok'}" data-k="kpi-health">
    <div class="kpi-head">
      <span class="title">${ic("check")}Health &amp; Log</span>
      <span class="chip ${lc.error?'b':lc.warn?'w':'ok'}" style="font-size:10px;padding:1px 6px">${lc.error?'errors':lc.warn?'warnings':'healthy'}</span>
    </div>
    <div class="kpi-val-row">
      <div>
        <div class="kpi-num ${lc.error?'b':lc.warn?'w':''}">${S.log.length}<small style="font-size:10px">entries</small></div>
        <div class="m" style="font-size:11px;margin-top:2px">${lc.error} err · ${lc.warn} warn</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:3px;align-items:flex-end">
        <span class="chip ok" style="font-size:9px;padding:0 4px">✓ ${lc.ok} ok</span>
        ${lc.warn?`<span class="chip w" style="font-size:9px;padding:0 4px">▲ ${lc.warn}</span>`:''}
        ${lc.error?`<span class="chip b" style="font-size:9px;padding:0 4px">✕ ${lc.error}</span>`:''}
      </div>
    </div>
    <div class="kpi-foot">
      ${S.log.length?`<span style="overflow:hidden;text-overflow:ellipsis" title="${e(S.log[0].n)}"><code class="mono">${e(S.log[0].s)}</code> ${e(S.log[0].n)}</span>`:'<span class="m">Clean audit trail</span>'}
    </div>
  </div>`;
};
const lvI={ok:"ok",info:"info",warn:"warn",error:"err"},lvC=r=>`<span class="li" aria-label="${r}">${ic(lvI[r]||"info")}</span>`;
const origin=t=>`<span class="chip o-${e(t||"initial")}" title="origin: ${e(t||"initial")}">${e(t||"initial")}</span>`;
const meta=t=>(t.waiting&&t.waiting.length&&t.s==="open"?`<b class="w" title="waiting on dependencies">⏳ ${e(t.waiting.join(", "))}</b>`:"")+(t.est?`<span class="chip">${+t.est.toFixed(1)}h est</span>`:"")+(t.s==="wip"?`<b class="a">started <span data-live-elapsed="${e(t.start||t.at)}">${liveElapsed(t.start||t.at)}</span> ago</b>`:t.s==="done"?`done <span data-live-ago="${e(t.end||t.at)}">${ago(t.end||t.at)}</span>${t.start?" · took "+dur(t.start,t.end):""}`:t.s==="blocked"?`<b class="b">blocked <span data-live-ago="${e(t.at)}">${ago(t.at)}</span></b>`:"")+(t.by&&t.s!=="open"?`<span class="chip">${e(t.by)}</span>`:"")+origin(t.src);
const hl=x=>{const c=cd(x),q=ui.q;return q?c.replace(new RegExp("("+q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+")","gi"),"<mark>$1</mark>"):c};
const PF=(k,l,ph)=>{let v=(S.profile||{})[k];if(k==="Name"&&(!v||v==="TODO"))v=C.name;return`<label data-k="lbl-pf-${k}">${l}<input data-k="pf-${k}" data-pf="${k}" value="${e(v==="TODO"?"":v||"")}" placeholder="${ph}"></label>`};
const pform=g=>`<div class="g two" data-k="pform-box">${g?'<label data-k="lbl-pf-Goal" style="grid-column:1/-1">Goal (one sentence)<input data-k="pf-Goal" data-pf="Goal" placeholder="what this project must achieve"></label>':""}${PF("Name","Project name","")}${PF("Language","Language / stack","e.g. Rust 1.80, Go 1.23")}${PF("Build","Build command","cargo build")}${PF("Test","Test command","cargo test")}${PF("Lint","Lint / format","cargo clippy")}${PF("Run","Run locally","cargo run")}</div><div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px"><span class="m" data-hold id="psaved"></span><button class="gh2" data-act="discard-profile">Discard</button><button class="pri" data-act="profile">Save setup</button></div>`;
const heat=()=>{const weeks=ui.hr==="26"?27:53,o={},sj={};cm.forEach(x=>{o[x.d]=(o[x.d]||0)+1;(sj[x.d]=sj[x.d]||[]).push(x.s)});const mx=Math.max(1,...Object.values(o)),end=new Date();end.setHours(0,0,0,0);const st=new Date(end);st.setDate(end.getDate()-end.getDay()-(weeks-1)*7);
let h="",pm=-1,tot=0,act=0,run=0,best=0;const bw=[0,0,0,0,0,0,0],bd=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];["Mon","Wed","Fri"].forEach((l,i)=>h+=`<span style="grid-column:1;grid-row:${3+i*2};font-size:9px;line-height:11px;padding-right:4px">${l}</span>`);
for(let wk=0;wk<weeks;wk++){const f=new Date(st);f.setDate(st.getDate()+wk*7);if(f.getMonth()!==pm){pm=f.getMonth();if(wk<weeks-2)h+=`<span style="grid-column:${wk+2};grid-row:1;font-size:9.5px;line-height:14px">${f.toLocaleString("en",{month:"short"})}</span>`}
for(let dd=0;dd<7;dd++){const x=new Date(st);x.setDate(st.getDate()+wk*7+dd);if(x>end)continue;const k=ymd(x),v=o[k]||0;tot+=v;if(v){act++;run++;best=Math.max(best,run);bw[dd]+=v}else run=0;
h+=`<i style="grid-column:${wk+2};grid-row:${dd+2}" class="${v?"l"+Math.min(4,Math.ceil(4*v/mx)):""}" data-d="${k}" data-n="${v}" data-s="${e((sj[k]||[]).slice(0,3).join(" · "))}"></i>`}}
const grid=`<div class="gh-wrap"><div class="gh" style="grid-template-columns:26px repeat(53,minmax(0,1fr))">${h}</div></div>`;
return`<div class="bar2"><span class="m">${tot} commits · ${weeks>30?"last 12 months":"last 6 months"}</span><span class="sp"></span><div class="seg"><button data-act="hr" data-v="26" class="${ui.hr==="26"?"on":""}">6 mo</button><button data-act="hr" data-v="52" class="${ui.hr!=="26"?"on":""}">12 mo</button></div></div>${grid}<div class="hst"><span><b>${act}</b> active days</span><span><b>${run}</b>-day streak now</span><span><b>${best}</b> longest streak</span><span>busiest <b>${tot?bd[bw.indexOf(Math.max(...bw))]:"—"}</b></span><span class="sp"></span><span class="lg">Less ${[0,1,2,3,4].map(i=>`<i style="background:var(--h${i})"></i>`).join("")} More</span></div><div class="m mono" id="hminfo" data-hold style="margin-top:4px;min-height:16px">hover a day</div>`};
const burn=()=>{let cum=0,q=days.map(x=>[Date.parse(x),cum+=S.doneByDay[x]]);if(!q.length)return'<p class="m">No completed tasks in the log yet.</p>';q.unshift([q[0][0]-864e5,0]);q.push([Math.max(now,q[q.length-1][0]),cum]);const x0=q[0][0],x1=q[q.length-1][0],X=t=>8+544*(t-x0)/((x1-x0)||1),Y=v=>124-112*v/Math.max(n,1),pts=q.map(p=>X(p[0]).toFixed(1)+","+Y(p[1]).toFixed(1)).join("L");
return`<div style="display:flex;flex-direction:column;flex:1;justify-content:space-between"><svg viewBox="0 0 560 140" style="width:100%;height:auto;flex:none"><line x1="8" x2="552" y1="${Y(n)}" y2="${Y(n)}" stroke="var(--m)" stroke-dasharray="3 3" stroke-width=".8"/><text x="10" y="${Y(n)-3}" style="font:9px var(--mono);fill:var(--m)">scope ${n}</text><path d="M${pts}L${X(x1)},124L${X(x0)},124Z" fill="var(--a)" opacity=".14"/><path d="M${pts}" fill="none" stroke="var(--a)" stroke-width="1.6"/></svg><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(80px,1fr));gap:6px;margin-top:10px;padding-top:8px;border-top:1px solid var(--l)"><div><span class="m" style="font-size:10px;display:block">Scope</span><b>${n}</b> tasks</div><div><span class="m" style="font-size:10px;display:block">Done</span><b class="ok">${d}</b> <small class="m">(${pct}%)</small></div><div><span class="m" style="font-size:10px;display:block">Open</span><b class="${n-d?'w':'ok'}">${n-d}</b></div><div><span class="m" style="font-size:10px;display:block">Pace</span><b class="a">${v7.toFixed(1)}/d</b></div></div>${S.forecast?`<div style="margin-top:8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="chip ok">p50: ${e(S.forecast.p50)}</span><span class="chip ${S.forecast.p80_days>14?'w':'ok'}">p80: ${e(S.forecast.p80)}</span><span class="m mono" style="font-size:11px">${S.forecast.p50_days}d~${S.forecast.p80_days}d left</span></div>`:""}</div>`};
const schedViz=()=>{
  const Sched=S.schedule||[];
  if(!Sched.length)return`<div class="c" style="display:flex;flex-direction:column;height:340px"><h3>${ic("plan")}Schedule &amp; Deadlines<span class="sp"></span><button class="gh2 sm" data-tab="plan">manage</button></h3><div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:16px;text-align:center"><span class="m" style="font-size:12px">No milestones scheduled yet.</span><button class="gh2 sm" data-tab="plan" style="margin-top:10px">${ic("plus")}Add milestone in Plan</button></div></div>`;
  const rows=Sched.map(m=>{
    const dueD=new Date(m.due+"T00:00:00");
    const diffDays=Math.ceil((dueD-now)/864e5);
    const chipCls=m.status==="done"?"ok":m.status==="late"?"b":m.status==="at-risk"?"w":"ok";
    const statusTxt=m.status==="done"?"complete":diffDays<0?`${Math.abs(diffDays)}d overdue`:diffDays===0?"due today":`${diffDays}d left`;
    return`<div style="border-bottom:1px solid var(--l);padding:8px 0;display:flex;flex-direction:column;gap:5px" data-milestone="${e(m.name)}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
        <b style="font-size:12.5px;color:var(--t)">${e(m.name)}</b>
        <div style="display:flex;align-items:center;gap:6px">
          <span class="chip ${chipCls}" style="font-size:10px;padding:1px 6px">${statusTxt}</span>
          <span class="m mono" style="font-size:11px">${m.pct}%</span>
        </div>
      </div>
      <div class="bar" style="height:5px"><i class="bg-a" style="width:${m.pct}%"></i></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--m)">
        <span class="mono">${e(m.due)} · ${e((m.phases||[]).join(","))}</span>
        <div style="display:inline-flex;gap:3px;align-items:center">
          <button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(m.name)}|-7" title="Bring forward 1 week (-7d)">-1w</button>
          <button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(m.name)}|-1" title="Bring forward 1 day (-1d)">-1d</button>
          <button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(m.name)}|+1" title="Push back 1 day (+1d)">+1d</button>
          <button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(m.name)}|+7" title="Push back 1 week (+7d)">+1w</button>
          <button class="gh2" style="padding:1px 5px;font-size:10px" data-edit-ms="${e(m.name)}|${e(m.due)}" title="Set deadline date">📅</button>
        </div>
      </div>
    </div>`;
  }).join("");
  return`<div class="c" style="display:flex;flex-direction:column;height:340px">
    <h3 style="flex:none">${ic("plan")}Schedule &amp; Deadlines<span class="sp"></span><button class="gh2 sm" data-tab="plan">manage</button></h3>
    <div class="scroll-wrap">
      <div class="scroll-hide" style="flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;-ms-overflow-style:none;padding-bottom:36px" onscroll="const f=this.parentElement.querySelector('.scroll-fade-bottom');if(f)f.style.opacity=(this.scrollHeight-this.scrollTop<=this.clientHeight+6)?'0':'1'">${rows}</div>
      ${Sched.length>3?`<div class="scroll-fade-bottom" aria-hidden="true"></div>`:''}
    </div>
  </div>`;
};
const slaViz=()=>{
  const tkTotal=TK.length,tkResolved=TK.filter(t=>t.status==="resolved"||t.status==="closed").length;
  const tkActive=tk_open+tk_wip,tkMet=TK.filter(t=>t.sla_status==="met").length;
  const urgent=TK.filter(t=>t.status==="open"||t.status==="wip").sort((a,b)=>(a.priority==="P0"?-1:b.priority==="P0"?1:a.priority==="P1"?-1:1)).slice(0,4);
  return`<div class="c" style="display:flex;flex-direction:column;height:340px"><h3>${ic("check")}Quality &amp; Risk Intelligence<span class="sp"></span><button class="gh2 sm" data-tab="tickets">tickets</button></h3>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px">
      <div style="background:var(--bg);padding:6px 8px;border-radius:8px;border:1px solid var(--l)"><span class="m" style="font-size:10px;display:block">Active</span><b style="font-size:15px;color:var(--t)">${tkActive}</b></div>
      <div style="background:var(--bg);padding:6px 8px;border-radius:8px;border:1px solid var(--l)"><span class="m" style="font-size:10px;display:block">At Risk</span><b style="font-size:15px;color:${tk_atrisk?'var(--w)':'var(--m)'}">${tk_atrisk}</b></div>
      <div style="background:var(--bg);padding:6px 8px;border-radius:8px;border:1px solid var(--l)"><span class="m" style="font-size:10px;display:block">Breached</span><b style="font-size:15px;color:${tk_breached?'var(--b)':'var(--ok)'}">${tk_breached}</b></div>
    </div>
    <div style="margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px"><span class="m">SLA Compliance</span><b class="${tk_breached?'b':'ok'}">${tkTotal?Math.round((tkTotal-tk_breached)*100/tkTotal):100}%</b></div>
      <div class="bar" style="height:6px"><i class="bg-ok" style="width:${tkTotal?(tkMet+tkResolved)*100/tkTotal:100}%"></i><i class="bg-w" style="width:${tkTotal?tk_atrisk*100/tkTotal:0}%"></i><i class="bg-b" style="width:${tkTotal?tk_breached*100/tkTotal:0}%"></i></div>
    </div>
    <div style="flex:1;display:flex;flex-direction:column;gap:5px;border-top:1px solid var(--l);padding-top:8px"><span class="m" style="font-size:10px;text-transform:uppercase;letter-spacing:.5px;font-weight:600">Urgent Tickets</span>
      ${urgent.map(t=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11.5px" data-k="urg-${e(t.id)}"><div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1"><span class="chip ${t.priority==='P0'?'b':t.priority==='P1'?'w':'m'}" style="font-size:10px;padding:0 5px">${e(t.priority)}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${e(t.title)}">${e(t.title)}</span></div><span class="chip ${t.sla_status==='breached'?'b':t.sla_status==='at-risk'?'w':'ok'}" style="font-size:9.5px;padding:0 4px">${e(t.sla_status)}</span></div>`).join("")||'<span class="m" style="font-size:11px">No open tickets. All SLAs met.</span>'}
    </div></div>`;
};
const pipe=()=>{const ST=window.STACK,pr=S.profile||{},ok=v=>v&&v!=="TODO",tmc=C.tm,steps=[["build","Build"],["test","Test"],["lint","Lint"],["run","Run"]].map(([k,L])=>[L,ok(pr[L])?pr[L]:ST&&ST.commands[k]]).filter(x=>x[1]),
ext=[...((ST&&ST.extra)||[]).slice(0,6).map(x=>EB(x.l,x.c)),...["doctor","check","context"].map(c=>EB(c,tmc+" "+c,"plan"))].join("");
if(!steps.length)return`<div class="c"><h3>${ic("play")}Pipeline</h3><p class="m">No build/test commands yet — fill the profile (Settings) or re-run onboarding.</p><div class="btns">${ext}</div>${con("p")}</div>`;
return`<div class="c hl"><h3>${ic("play")}Pipeline<span class="sp"></span><button class="gh2" data-act="runall">${ic("play")}run build → test → lint</button></h3><div class="flow">${steps.map(([L,c],i)=>{const s=rs(c),r=window.RUNS[c]||{};return`<div class="node ${s}" data-k="pn${i}"><button class="nb" data-exec="${e(c)}" title="${e(c)}  (shift-click: run in a terminal tab)"><span class="ring">${s==="passed"?"✓":s==="failed"?"✕":s==="running"?"":ic("play")}</span><b>${L}</b><small>${e(c)}${r.ms&&s!=="running"?" · "+fmt(r.ms):""}</small></button>${i<steps.length-1?`<span class="link ${s}"></span>`:""}</div>`}).join("")}</div><div class="btns" style="margin-top:6px">${ext}</div>${con("p")}</div>`};
const renderAdrs=t=>{
  const lines=t.split("\n"),adrs=[];
  let cur=null;
  lines.forEach(l=>{
    const m=l.match(/^##\s+(ADR-\d+)(?::\s*(.+))?/);
    if(m){
      if(cur)adrs.push(cur);
      cur={id:m[1],title:m[2]||m[1],status:"Accepted",date:"",deciders:"",context:"",options:[],decision:"",consequences:[],verification:[]};
    } else if(cur){
      const st=l.match(/^\s*-\s*\*\*Status:\*\*\s*(.+)/i);
      const dt=l.match(/^\s*-\s*\*\*Date:\*\*\s*(.+)/i);
      const dec=l.match(/^\s*-\s*\*\*Deciders:\*\*\s*(.+)/i);
      if(st)cur.status=st[1].trim();
      else if(dt)cur.date=dt[1].trim();
      else if(dec)cur.deciders=dec[1].trim();
      else if(l.match(/^\s*-\s*\*\*Technical Context:\*\*\s*(.+)/i))cur.context=l.match(/^\s*-\s*\*\*Technical Context:\*\*\s*(.+)/i)[1].trim();
      else if(l.match(/^###\s+Decision Outcome/i))cur._sec="decision";
      else if(l.match(/^###\s+Verification & Compliance/i))cur._sec="verification";
      else if(cur._sec==="decision"){
        if(l.match(/^\s*-\s*\*\*Chosen Option:\*\*\s*(.+)/i))cur.decision=l.match(/^\s*-\s*\*\*Chosen Option:\*\*\s*(.+)/i)[1].trim();
        else if(l.match(/^\s*-\s*\*\*Rationale:\*\*\s*(.+)/i))cur.rationale=l.match(/^\s*-\s*\*\*Rationale:\*\*\s*(.+)/i)[1].trim();
        else if(l.match(/^\s*-\s*Positive:\s*(.+)/i))cur.consequences.push({t:"pos",m:l.match(/^\s*-\s*Positive:\s*(.+)/i)[1].trim()});
        else if(l.match(/^\s*-\s*Negative:\s*(.+)/i))cur.consequences.push({t:"neg",m:l.match(/^\s*-\s*Negative:\s*(.+)/i)[1].trim()});
        else if(l.match(/^\s*-\s*Neutral \/ Risks?:\s*(.+)/i))cur.consequences.push({t:"risk",m:l.match(/^\s*-\s*Neutral \/ Risks?:\s*(.+)/i)[1].trim()});
      } else if(cur._sec==="verification"){
        if(l.match(/^\s*-\s*(.+)/))cur.verification.push(l.match(/^\s*-\s*(.+)/)[1].trim());
      }
    }
  });
  if(cur)adrs.push(cur);
  if(!adrs.length)return`<div class="c m" style="padding:32px 16px;text-align:center"><div style="font-size:24px;margin-bottom:6px">${ic("book")}</div><b style="font-size:12.5px;color:var(--t)">No Architecture Decision Records (ADRs) Recorded</b><p style="margin:4px auto 0;font-size:11.5px;max-width:420px">Document technical decisions, stack baselines, and trade-offs in <code>.tm/docs/ADR.md</code> using the ADR template.</p></div>`;
  return`<div class="doc-grid">${adrs.map(a=>{
    const sLow=a.status.toLowerCase(),stCls=sLow.includes("accept")?"s-done":sLow.includes("prop")?"s-at-risk":sLow.includes("deprec")||sLow.includes("super")?"s-blocked":"s-info";
    return`<div class="c adr-card hl">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
        <div>
          <span class="chip mono a" style="font-size:10.5px">${e(a.id)}</span>
          <h4 style="margin:4px 0 2px;font:700 14px var(--mono);color:var(--t)">${e(a.title)}</h4>
          <span class="m" style="font-size:11px">${a.date?'Decided '+e(a.date):''} ${a.deciders?'by '+e(a.deciders):''}</span>
        </div>
        <span class="chip ${stCls}" style="font-weight:700">${e(a.status)}</span>
      </div>
      ${a.context?`<div style="font-size:12px;color:var(--m);background:var(--bg);padding:8px 10px;border-radius:8px;border:1px solid var(--l)"><b>Context:</b> ${cd(a.context)}</div>`:''}
      ${a.decision?`<div><b style="font:700 11px var(--mono);color:var(--a);text-transform:uppercase;letter-spacing:.6px">Decision:</b> <span style="font-size:12.5px">${cd(a.decision)}</span>${a.rationale?`<div class="m" style="font-size:11.5px;margin-top:3px">${cd(a.rationale)}</div>`:''}</div>`:''}
      ${a.consequences.length?`<div style="display:flex;flex-direction:column;gap:4px">
        <b style="font:700 10.5px var(--mono);color:var(--m);text-transform:uppercase;letter-spacing:.6px">Consequences:</b>
        ${a.consequences.map(c=>`<div style="font-size:11.5px;display:flex;align-items:flex-start;gap:6px"><span class="chip ${c.t==='pos'?'ok':c.t==='neg'?'b':'w'}" style="font-size:9.5px;padding:0 4px">${c.t==='pos'?'+':c.t==='neg'?'-':'!'}</span><span>${cd(c.m)}</span></div>`).join("")}
      </div>`:''}
      ${a.verification.length?`<div style="border-top:1px solid var(--l);padding-top:6px;font-size:11.5px" class="m">
        <b style="font:700 10px var(--mono);text-transform:uppercase;letter-spacing:.5px">Verification:</b>
        ${a.verification.map(v=>`<div style="margin-top:2px">✓ <code>${cd(v)}</code></div>`).join("")}
      </div>`:''}
    </div>`}).join("")}</div>`;
};
const renderBlockers=t=>{
  const lines=(t||"").split("\n"),rows=[];
  lines.forEach(l=>{
    if(/^\s*\|\s*B-\d+/.test(l)){
      const p=l.trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim());
      if(p.length>=7)rows.push({id:p[0],task:p[1],prio:p[2],reason:p[3],unblock:p[4],owner:p[5],status:p[6],opened:p[7]||"",resolved:p[8]||""});
    }
  });
  if(!rows.length)return`<div class="c m" style="padding:40px 16px;text-align:center"><div style="font-size:26px;margin-bottom:8px">${ic("bug")}</div><b style="font-size:13px;color:var(--t)">No Blockers Recorded</b><p style="margin:6px auto 0;font-size:12px;max-width:440px">Active impediments, dependencies, and resolution receipts recorded in <code>.tm/docs/BLOCKERS.md</code> with <code>B-XXXX</code> format will appear here.</p></div>`;
  const act=rows.filter(r=>r.status==="open"||r.status==="blocked"),res=rows.filter(r=>r.status==="resolved");
  return`<div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px">
      <div class="c kpi-card hl-b"><span class="m" style="font-size:10px;text-transform:uppercase">Active Blockers</span><b class="b" style="font-size:22px">${act.length}</b><span class="m" style="font-size:11px">impeding progress</span></div>
      <div class="c kpi-card hl-w"><span class="m" style="font-size:10px;text-transform:uppercase">Critical Severity</span><b class="w" style="font-size:22px">${act.filter(r=>r.prio==="Critical"||r.prio==="P0").length}</b><span class="m" style="font-size:11px">requires immediate unblock</span></div>
      <div class="c kpi-card hl-ok"><span class="m" style="font-size:10px;text-transform:uppercase">Resolved</span><b class="ok" style="font-size:22px">${res.length}</b><span class="m" style="font-size:11px">cleared checkpoints</span></div>
    </div>
    <h4 style="margin:14px 0 8px;font:700 12px var(--mono);text-transform:uppercase;color:var(--a)">Active Blockers (${act.length})</h4>
    <div class="doc-grid">${act.map(r=>{
      const pCls=r.prio==="Critical"||r.prio==="P0"?"b":r.prio==="High"||r.prio==="P1"?"w":"m";
      return`<div class="c hl-b" style="border-left:3px solid var(--b);gap:8px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;gap:6px;align-items:center"><code class="b">${e(r.id)}</code>${r.task?`<span class="chip a">${e(r.task)}</span>`:''}</div>
          <span class="chip ${pCls}">${e(r.prio)}</span>
        </div>
        <div style="font-weight:600;font-size:13px;color:var(--t)">${cd(r.reason)}</div>
        <div style="font-size:12px;background:var(--bg);padding:6px 8px;border-radius:6px;border:1px solid var(--l)"><b>Unblock Action:</b> ${cd(r.unblock)}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--m);margin-top:auto">
          <span>Owner: <b>${e(r.owner||'agent')}</b></span>
          <span>Opened: ${e(r.opened)}</span>
        </div>
      </div>`}).join("")||'<div class="c okb" style="padding:16px;text-align:center;border-radius:8px"><b class="ok">✓ All paths clear — 0 active blockers</b></div>'}</div>
    ${res.length?`<h4 style="margin:18px 0 8px;font:700 12px var(--mono);text-transform:uppercase;color:var(--m)">Resolved Blockers (${res.length})</h4>
    <div style="display:flex;flex-direction:column;gap:6px">${res.map(r=>`<div class="fl" style="background:var(--p);padding:8px 10px;border-radius:8px;border:1px solid var(--l);justify-content:space-between">
      <div style="display:flex;gap:8px;align-items:center"><code class="ok">${e(r.id)}</code><span class="m">${e(r.task)}</span><span>${cd(r.reason)}</span></div>
      <div style="display:flex;gap:8px;align-items:center"><span class="chip ok">✓ resolved ${e(r.resolved)}</span><span class="m">by ${e(r.owner)}</span></div>
    </div>`).join("")}</div>`:''}
  </div>`;
};
const renderEvidences=t=>{
  const lines=(t||"").split("\n"),rows=[];
  lines.forEach(l=>{
    if(/^\s*\|\s*EV-\d+/.test(l)){
      const p=l.trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim());
      if(p.length>=6)rows.push({id:p[0],topic:p[1],source:p[2],takeaway:p[3],agent:p[4],date:p[5],confidence:p[6]||"High",relates:p[7]||""});
    }
  });
  if(!rows.length)return`<div class="c m" style="padding:40px 16px;text-align:center"><div style="font-size:26px;margin-bottom:8px">${ic("sparkle")}</div><b style="font-size:13px;color:var(--t)">No Evidence Records Found</b><p style="margin:6px auto 0;font-size:12px;max-width:440px">Task verification proofs, test outputs, and benchmarks recorded in <code>.tm/docs/EVIDENCES.md</code> with <code>EV-XXXX</code> format will appear here.</p></div>`;
  return`<div>
    <div class="bar2" style="margin-bottom:12px">
      <span class="chip mono">${rows.length} verified evidence items</span>
      <span class="sp"></span>
      <span class="m" style="font-size:11.5px">Prevents duplicate research &amp; token spend across agents</span>
    </div>
    <div class="doc-grid">${rows.map(r=>{
      const cCls=r.confidence.toLowerCase().includes("high")?"ok":r.confidence.toLowerCase().includes("med")?"w":"m";
      return`<div class="c hl" style="gap:8px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;gap:6px;align-items:center"><code class="a">${e(r.id)}</code><b style="font-size:13px">${e(r.topic)}</b></div>
          <span class="chip ${cCls}">${e(r.confidence)}</span>
        </div>
        <div style="font-size:12.5px;color:var(--t);background:var(--bg);padding:8px 10px;border-radius:8px;border:1px solid var(--l)">
          ${cd(r.takeaway)}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px" class="m">
          <span><b>Source:</b> <code>${cd(r.source)}</code></span>
          ${r.relates?`<span><b>Relates:</b> <span class="chip mono" style="font-size:9.5px">${e(r.relates)}</span></span>`:''}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--m);margin-top:auto;border-top:1px solid var(--l);padding-top:6px">
          <span>Logged by <b>${e(r.agent)}</b></span>
          <span>${e(r.date)}</span>
        </div>
      </div>`}).join("")||'<div class="c m">No evidence records yet. Log research with EV-0001 format.</div>'}</div>
  </div>`;
};
const renderLedger=t=>{
  const lines=(t||"").split("\n"),rows=[];
  lines.forEach(l=>{
    if(/^\s*\|\s*(?:LX-\d+|TX-\d+|LED-\d+|20\d\d-)/i.test(l)){
      const p=l.trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim());
      if(/^(LX|TX|LED)-\d+/i.test(p[0])){
        if(p.length>=7)rows.push({id:p[0],ts:p[1],agent:p[2],action:p[3],artifacts:p[4],verification:p[5],status:p[6]});
      } else if(p.length>=6){
        rows.push({id:"—",ts:p[0],agent:p[1],action:p[2],artifacts:p[3],verification:p[4],status:p[5]});
      }
    }
  });
  if(!rows.length)return`<div class="c m" style="padding:40px 16px;text-align:center"><div style="font-size:26px;margin-bottom:8px">${ic("cpu")}</div><b style="font-size:13px;color:var(--t)">No Ledger Records Recorded</b><p style="margin:6px auto 0;font-size:12px;max-width:440px">Agent state transitions, token spend, and execution receipts recorded in <code>.tm/docs/LEDGER.md</code> with <code>LX-XXXX</code> format will appear here.</p></div>`;
  return`<div>
    <div class="bar2" style="margin-bottom:10px">
      <span class="chip mono">${rows.length} execution transitions</span>
      <span class="sp"></span>
      <span class="m" style="font-size:11.5px">Immutable state journal &amp; verification receipts</span>
    </div>
    <div class="c" style="padding:0;overflow:hidden">
      <table>
        <thead><tr><th>ID</th><th>Timestamp</th><th>Agent</th><th>Action / Task</th><th>Artifacts Mutated</th><th>Verification / Evidence</th><th>Status</th></tr></thead>
        <tbody>
          ${rows.map(r=>`<tr>
            <td><code class="a">${e(r.id)}</code></td>
            <td class="mono m" style="white-space:nowrap">${e(r.ts)}</td>
            <td><span class="chip mono">${e(r.agent)}</span></td>
            <td><code>${e(r.action)}</code></td>
            <td class="mono" style="font-size:11.5px">${cd(r.artifacts)}</td>
            <td style="font-size:11.5px"><code>${cd(r.verification)}</code></td>
            <td><span class="chip ${r.status==='ok'?'ok':'w'}">${e(r.status)}</span></td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </div>`;
};
const renderHandoff=t=>{
  if(!t||!t.trim()||t.includes("<!-- TEMPLATE"))return`<div class="c m" style="padding:40px 16px;text-align:center"><div style="font-size:26px;margin-bottom:8px">${ic("shuffle")}</div><b style="font-size:13px;color:var(--t)">No Active Handoff Checkpoint</b><p style="margin:6px auto 0;font-size:12px;max-width:440px">Transition checkpoints between agents recorded via <code>TM handoff</code> or in <code>.tm/docs/HANDOFF.md</code> will appear here.</p></div>`;
  const mOut=t.match(/Outgoing Agent:\*\*\s*(.+)/i),mIn=t.match(/Incoming Agent:\*\*\s*(.+)/i);
  const mPh=t.match(/Current Phase:\*\*\s*(.+)/i),mObj=t.match(/Session Objective:\*\*\s*(.+)/i);
  const mRun=t.match(/Run this first:\*\*\s*(.+)/i),mTask=t.match(/Target task:\*\*\s*(.+)/i);
  const mCode=t.match(/```markdown([\s\S]*?)```/);
  return`<div>
    <div class="c hl-a" style="border-left:4px solid var(--a);background:color-mix(in srgb,var(--a) 6%,var(--p));padding:14px;margin-bottom:12px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <h4 style="margin:0;font:700 13px var(--mono);text-transform:uppercase;letter-spacing:.8px;color:var(--a)">Active Handoff Checkpoint</h4>
        <div style="display:flex;gap:6px;align-items:center">
          <span class="chip o-agent">${e(mOut?mOut[1].trim():'Agent')}</span>
          <span style="font-size:14px">➔</span>
          <span class="chip ok">${e(mIn?mIn[1].trim():'Next Agent')}</span>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:10px">
        <div><span class="m" style="font-size:10px;text-transform:uppercase">Target Phase &amp; Task</span><div style="font-size:14px;font-weight:700"><code>${e(mPh?mPh[1].trim():'—')}</code> · <b>${e(mTask?mTask[1].trim():'—')}</b></div></div>
        <div><span class="m" style="font-size:10px;text-transform:uppercase">Session Objective</span><div style="font-size:12.5px">${e(mObj?mObj[1].trim():'—')}</div></div>
      </div>
      ${mRun?`<div style="display:flex;align-items:center;gap:8px;margin-top:10px;background:var(--p);padding:8px 10px;border-radius:8px;border:1px solid var(--l)">
        <span class="m mono" style="font-size:11px">Run first:</span>
        <code style="flex:1">${e(mRun[1].trim())}</code>
        <button class="cmd sm" data-exec="${e(mRun[1].trim())}">${ic("play")}run</button>
      </div>`:''}
    </div>
    ${mCode?`<div class="c" style="margin-bottom:12px">
      <h3>${ic("log")}Checkpoint State Block</h3>
      <pre class="mdp" style="margin:0">${e(mCode[1].trim())}</pre>
    </div>`:''}
    <div class="c">
      <h3>${ic("file")}Full Handoff Document</h3>
      <div class="md">${md(t)}</div>
    </div>
  </div>`;
};
const renderDocView=(k,Dk)=>{
  if(!Dk)return`<div class="c m">Document not found.</div>`;
  const isRaw=!!ui.docRaw;
  const isFilled=!!Dk.filled;
  let rich="";
  if(!isRaw&&isFilled){
    if(k==="ADR.md")rich=renderAdrs(Dk.text);
    else if(k==="BLOCKERS.md")rich=renderBlockers(Dk.text);
    else if(k==="EVIDENCES.md")rich=renderEvidences(Dk.text);
    else if(k==="LEDGER.md")rich=renderLedger(Dk.text);
    else if(k==="HANDOFF.md")rich=renderHandoff(Dk.text);
    else rich=`<div class="md">${md(Dk.text)}</div>`;
  } else {
    rich=isFilled?`<div class="md">${md(Dk.text)}</div>`:`<div class="warnb c" style="padding:8px 12px;margin-bottom:10px"><b>Template Placeholder</b> — Replace variables and delete TEMPLATE line to finalize.</div><div class="md">${md(Dk.text)}</div>`;
  }
  return`<div class="c hl" style="margin-top:10px">
    <div class="doc-tool">
      <div style="display:flex;align-items:center;gap:8px">
        <h3 style="margin:0">${ic("file")}${e(k)}</h3>
        <span class="chip ${isFilled?'s-done':'s-warn'}">${isFilled?'✓ Active':'Template'}</span>
        <span class="m mono" style="font-size:11px">${(Dk.text||"").split("\n").length} lines</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <div class="seg" role="group" aria-label="doc view format">
          <button type="button" class="${!isRaw?'on':''}" data-act="toggle-doc-view" data-mode="rich" style="padding:4px 10px;font-size:11px">${ic("overview")} Rich Cards</button>
          <button type="button" class="${isRaw?'on':''}" data-act="toggle-doc-view" data-mode="raw" style="padding:4px 10px;font-size:11px">${ic("file")} Raw Markdown</button>
        </div>
        <button class="gh2 sm" data-copy="${e(Dk.text||'')}">${ic("copy")}copy</button>
      </div>
    </div>
    ${isRaw?`<textarea style="width:100%;height:380px;font:11.5px var(--mono);background:var(--bg)" readonly>${e(Dk.text)}</textarea>`:rich}
  </div>`;
};
const tabs={
projects:()=>{const list=window.PROJECTS||[];const q=(ui.pq||"").toLowerCase();const f=list.filter(p=>!q||(p.name+" "+p.path+" "+(p.language||"")).toLowerCase().includes(q));
return`<div class="bar2" style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--l)"><div style="display:flex;align-items:center;gap:10px;flex:1;min-width:240px"><input type="search" data-ui="pq" placeholder="Filter workspaces by name, path or stack… (/ to focus)" value="${e(ui.pq||"")}" aria-label="filter projects" style="max-width:380px;width:100%"><span class="chip mono">${list.length} workspace${list.length===1?"":"s"}</span></div><span class="sp"></span><button class="pri" data-act="onboard-new">${ic("plus")}Onboard new project</button></div>
<div class="proj-grid">${f.map(p=>`<div class="proj-card ${p.is_current?'cur':''}" data-switch="${e(p.path)}"><div class="proj-card-head"><div style="flex:1;min-width:0"><h3 class="proj-card-title">${e(p.name)} ${p.is_current?'<span class="chip a" style="font-size:10px;padding:1px 6px">active</span>':''} ${p.running&&p.port?`<span class="chip ok" style="font-size:10px;padding:1px 6px" title="Serving on port ${p.port}">:${p.port}</span>`:''}</h3><div class="proj-card-path" title="${e(p.path)}">${e(p.path)}</div></div>${ring(p.pct,44)}</div><div class="proj-card-tags"><span class="chip mono" style="font-size:11px">${ic("settings")}${e(p.language||"No stack specified")}</span>${p.branch?`<span class="chip mono" style="font-size:11px">${ic("git")}${e(p.branch)}</span>`:""}</div><div class="proj-card-stats"><div class="proj-stat"><span class="l">Tasks</span><b class="ok">${p.done}<span class="m" style="font-weight:400;font-size:11px">/${p.tasks}</span></b></div><div class="proj-stat"><span class="l">In Progress</span><b class="${p.wip?'a':'m'}">${p.wip}</b></div><div class="proj-stat"><span class="l">Blocked</span><b class="${p.blocked?'b':'m'}">${p.blocked}</b></div><div class="proj-stat"><span class="l">Tickets</span><b class="${p.tickets_breached?'b':p.tickets_open?'w':'m'}">${p.tickets_open||0}</b></div></div><div class="proj-card-foot"><span class="m mono" style="font-size:11px" data-live-ago="${e(p.updated)}" data-live-prefix="synced ">${p.updated?'synced '+ago(p.updated):''}</span><div style="display:flex;gap:6px;align-items:center"><button type="button" class="gh2 sm" data-act="delete-proj-card" data-pname="${e(p.name)}" data-ppath="${e(p.path)}" title="Delete project dashboard" style="color:var(--m);padding:4px 6px">${ic("x")}</button><a href="${p.url||('/'+encodeURIComponent((p.name||'').replace(/\s+/g,'-')))}" class="pri sm" data-switch="${e(p.path)}" style="text-decoration:none">${p.running&&p.port&&String(p.port)!==location.port?`Open on :${p.port} →`:'Open dashboard →'}</a></div></div></div>`).join("")||'<div class="c m">No matching projects found.</div>'}</div>`},
overview:()=>`${C.onboarding?`<div class="c hl warnb" style="margin-bottom:10px"><h3>${ic("plan")}Onboarding pending · ${e(C.mode)} project</h3><p style="margin:4px 0 8px">An AI agent still has to read your project documents and <b>SCAN.md</b>, fill the templates in <code>.tm/docs/</code>, and run <code>ingest</code> — then the brief, phases, tasks and releases appear here. Give it this prompt:</p><div class="fl"><code style="flex:1;overflow:auto;white-space:nowrap">Read AGENTS.md and complete the ONBOARDING section.</code><button class="gh2" data-copy="Read AGENTS.md and complete the ONBOARDING section.">${ic("copy")}copy</button></div></div>`:""}${S.setup.profile||S.setup.brief?`<div class="c hl" style="margin-bottom:10px"><h3>Finish setup</h3>${pform(true)}</div>`:""}
<div class="g k">${overviewKpi()}</div>
<div style="margin-top:10px">${pipe()}</div>
<div class="g two" style="margin-top:10px"><div class="c hl"><h3>${ic("tasks")}Now</h3>${T.filter(t=>t.s==="wip"||t.s==="blocked").concat(T.filter(t=>t.s==="open"&&!(t.waiting||[]).length).slice(0,5)).map(t=>`<div class="tk ${t.s}" data-k="n-${e(t.id)}" style="grid-template-columns:20px 56px 1fr"><span class="st">${I[t.s]}</span><code>${e(t.id)}</code><span>${cd(t.t)}<span class="mt" style="margin-top:3px;justify-content:flex-start">${meta(t)}</span></span></div>`).join("")||'<p class="ok">All tasks done.</p>'}</div>
<div class="c"><h3>${ic("plan")}Phases</h3>${P.map(p=>{const k={done:0,wip:0,blocked:0};p.tasks.forEach(t=>k[t.s]!==undefined&&k[t.s]++);return`<div class="row" data-k="o-${e(p.id)}"><b class="mono a">${e(p.id)}</b><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(p.title)} ${p.src&&p.src!=="initial"?origin(p.src):""}</span><div style="width:110px">${seg(k.done,k.wip,k.blocked,p.tasks.length)}</div><span class="m mono" style="text-align:right">${k.done}/${p.tasks.length}</span></div>`}).join("")}<div class="leg" style="margin-top:10px">${OR.map(k=>`<span><i style="background:${k==="user"?"var(--a)":k==="agent"?"#2f9a8f":k==="import"?"var(--w)":"var(--m)"}"></i>${k} ${oc(k)}</span>`).join("")}</div></div></div>
<div class="g three" style="margin-top:10px"><div class="c" style="display:flex;flex-direction:column;height:340px"><h3>${ic("plan")}Burn-up</h3>${burn()}</div>${schedViz()}${slaViz()}</div>
<div class="c" style="margin-top:10px"><h3>${ic("git")}Activity</h3>${heat()}</div>
<div class="g three" style="margin-top:10px">
<div class="c"><h3>Status</h3><div style="height:150px;position:relative"><canvas id="ch1" data-hold></canvas>${!T.length?'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--m);font-size:11.5px">No tasks defined yet</div>':''}</div></div>
<div class="c"><h3>Commits / week · 26w</h3><div style="height:150px;position:relative"><canvas id="ch2" data-hold></canvas>${!cm.length?'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--m);font-size:11.5px">No commits in window</div>':''}</div></div>
<div class="c"><h3>Commit types</h3><div style="height:150px;position:relative"><canvas id="ch4" data-hold></canvas>${!cm.length?'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--m);font-size:11.5px">No commits in window</div>':''}</div></div>
</div>
<div class="g two" style="margin-top:10px">
<div class="c"><h3>${ic("git")}Plan history<span class="sp"></span><span class="m" style="font-weight:400;text-transform:none;letter-spacing:0">click a point to time-travel</span></h3><div style="height:150px;position:relative"><canvas id="ch3" data-hold></canvas>${!window.HIST||!window.HIST.length?'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--m);font-size:11.5px">No plan history snapshots yet</div>':''}</div></div>
<div class="c"><h3>${ic("log")}Recent activity<span class="sp"></span><button class="gh2" data-act="panel" data-panel="logs">all logs</button></h3>${S.log.slice(0,7).map(r=>`<div class="fl" data-k="ra${e(r.id)}">${lvC(r.lvl)}<code>${e(r.s)}</code><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${cd(r.n)}</span><span class="m" data-live-ago="${e(r.t)}">${ago(r.t)}</span></div>`).join("")||'<div class="m" style="padding:24px 0;text-align:center">No log rows yet.</div>'}</div>
</div>`,
tasks:()=>{const q=ui.q.toLowerCase(),show=t=>(ui.f==="all"||t.s===ui.f)&&!(ui.hide&&t.s==="done")&&(!q||(t.id+" "+t.t).toLowerCase().includes(q))&&(!ui.fo||t.src===ui.fo),nextP="P"+(Math.max(0,...P.map(p=>+String(p.id).replace(/\D/g,"")||0))+1),O={wip:0,blocked:1,open:2,done:3},dm=t=>(ts(t.end||new Date().toISOString().slice(0,16))-ts(t.start))||0,
srt=a=>ui.sort==="state"?[...a].sort((x,y)=>O[x.s]-O[y.s]):ui.sort==="recent"?[...a].sort((x,y)=>(y.at||"").localeCompare(x.at||"")):ui.sort==="slow"?[...a].sort((x,y)=>dm(y)-dm(x)):a,
addf=(p,at)=>`<div class="addf" data-k="af${e(p.id)}${e(at)}"><input data-ui="nt" placeholder="new task — verb + artifact + check" value="${e(ui.nt)}" aria-label="task text"><input data-ui="ne" placeholder="est 2h" value="${e(ui.ne)}" aria-label="estimate"><select data-ui="na" aria-label="depends on"><option value="">no dependency</option>${p.tasks.map(t=>`<option value="${e(t.id)}"${t.id===ui.na?" selected":""}>after ${e(t.id)}</option>`).join("")}</select><button class="pri" data-act="addtask" data-ph="${e(p.id)}" data-at="${e(at)}">${at?"insert":"add"}</button><button class="gh2" data-act="addcancel">cancel</button></div>`,
row=(p,t)=>`<div class="tk ${t.s}" data-k="t-${e(t.id)}"><span class="st">${I[t.s]}</span><code>${e(t.id)}</code><span class="x">${hl(t.t)}${t.note&&!/^added \(/.test(t.note)?`<span class="n">${cd(t.note)}</span>`:""}</span><span class="mt">${meta(t)}${byT[t.id]?`<span class="chip">${byT[t.id].length} ⎇</span>`:""}</span><span class="ta">${[["~","play","start"],["x","ok","done"],["!","x","block"],["o","refresh","reset"]].filter(a=>(a[0]==="~"&&t.s!=="wip")||(a[0]==="x"&&t.s!=="done")||(a[0]==="!"&&t.s!=="blocked")||(a[0]==="o"&&t.s!=="open")).map(a=>`<button data-ts="${e(t.id)}|${a[0]}" title="${a[2]}" aria-label="${a[2]} ${e(t.id)}">${ic(a[1])}</button>`).join("")}<button data-ins="${e(t.id)}|${e(p.id)}" title="insert a task below" aria-label="insert a task below ${e(t.id)}">${ic("plus")}</button></span></div>`;
return`<div class="bar2"><input type="search" data-ui="q" placeholder="filter tasks…" value="${e(ui.q)}" aria-label="filter tasks"><select data-ui="f" aria-label="status">${["all","open","wip","blocked","done"].map(x=>`<option${x===ui.f?" selected":""}>${x}</option>`).join("")}</select><label class="m ck"><input type="checkbox" data-ui="hide"${ui.hide?" checked":""}> hide done</label><select data-ui="sort" aria-label="sort">${[["id","plan order"],["state","by state"],["recent","recent first"],["slow","slowest first"]].map(x=>`<option value="${x[0]}"${x[0]===ui.sort?" selected":""}>${x[1]}</option>`).join("")}</select><span class="sp"></span><button class="gh2" data-act="exp">expand all</button><button class="gh2" data-act="col">collapse all</button><button class="gh2" data-act="addphase">${ic("plus")}phase</button></div>
<div class="lv">${["",...OR].map(k=>`<button class="chip lvb ${k?"o-"+k:""} ${ui.fo===k?"on":""}" data-act="origin" data-v="${k}">${k||"all origins"} ${k?oc(k):n}</button>`).join("")}</div>
${ui.addphase?`<div class="c" style="margin-bottom:10px"><h3>${ic("plus")}New phase</h3><div class="addf" style="border:0;padding:0;background:none;grid-template-columns:90px 1fr 1fr 90px auto auto"><input data-ui="pi" placeholder="${nextP}" value="${e(ui.pi)}" aria-label="phase id"><input data-ui="pt" placeholder="title" value="${e(ui.pt)}" aria-label="phase title"><input data-ui="px" placeholder="exit criteria (measurable)" value="${e(ui.px)}" aria-label="exit criteria"><input data-ui="pe" placeholder="est 2 d" value="${e(ui.pe)}" aria-label="estimate"><button class="pri" data-act="addphasego" data-id="${nextP}">create</button><button class="gh2" data-act="addcancel">cancel</button></div></div>`:""}`+
P.map(p=>{const ts_=p.tasks.filter(show);if(!ts_.length&&(q||ui.f!=="all"||ui.fo)&&ui.addph!==p.id)return"";const k={done:0,wip:0,blocked:0,open:0};p.tasks.forEach(t=>k[t.s]++);const est=p.tasks.reduce((a,t)=>a+(t.est||0),0);
return`<details class="ph" data-k="p-${e(p.id)}"${p.tasks.some(t=>t.s==="wip")||ui.addph===p.id?" open":""}><summary><span class="ptag">${e(p.id)}</span><span class="phead"><b>${e(p.title)}</b> ${origin(p.src)}<span class="n" style="display:inline;margin-left:8px">${p.exit?"exit: "+cd(p.exit):""}</span></span><div class="ph-bar">${seg(k.done,k.wip,k.blocked,p.tasks.length)}</div><span class="mono ph-count">${k.done}/${p.tasks.length}</span><span class="ph-est">${est?`<span class="chip">${+est.toFixed(1)}h</span>`:""}</span><button class="gh2 ph-add" data-act="addat" data-ph="${e(p.id)}">${ic("plus")}task</button></summary>${srt(ts_).map(t=>row(p,t)+(ui.addph===p.id&&ui.addat===t.id?addf(p,t.id):"")).join("")}${ui.addph===p.id&&!ui.addat?addf(p,""):""}</details>`}).join("")||'<div class="c m">No matching tasks.</div>'},
tickets:()=>{const curView=(window.ui&&window.ui.ticketView)||ui.ticketView||"tickets";const D=window.DOCS||{};const q=(ui.tq||"").toLowerCase(),f=ui.tf||"all",p_filt=ui.tp||"all",tgroup=ui.triageGroup||"all";
const TA=S.ticketAlerts||{alerts:[],groups:{}};const ALERTS=TA.alerts||[];const GR=TA.groups||{};
const list=(S.tickets||[]).filter(t=>{
  if(f==="active"&&t.status!=="open"&&t.status!=="wip")return false;
  if(f!=="all"&&f!=="active"&&t.status!==f)return false;
  if(p_filt!=="all"&&t.priority!==p_filt)return false;
  if(q&&!(t.id+" "+t.title+" "+(t.evidence||"")+" "+(t.task||"")+" "+(t.description||"")+" "+((t.scope||{}).impact||"")).toLowerCase().includes(q))return false;
  return true;
});
const prio_cls={P0:"b",P1:"w",P2:"a",P3:"m"};
const tk=id=>(S.tickets||[]).find(t=>t.id===id);
const sla_badge=t=>t.sla_status==="breached"?`<span class="chip b s-late" title="SLA Breached">⚠️ ${e(t.rem)}</span>`:t.sla_status==="at-risk"?`<span class="chip w s-at-risk" title="SLA At Risk (<20% left)">⏳ ${e(t.rem)}</span>`:t.sla_status==="met"?`<span class="chip ok s-done" title="SLA Met">✓ SLA met</span>`:`<span class="chip ok s-on-track" title="SLA On Track">✓ ${e(t.rem)}</span>`;
const viewBar=`<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px">
  <div class="seg" role="group" aria-label="ticket view">
    <button type="button" class="${curView==='tickets'?'on':''}" data-act="ticket-view" data-v="tickets">${ic("tickets")} SLA Tickets (${(S.tickets||[]).length})</button>
    <button type="button" class="${curView==='triage'?'on':''}" data-act="ticket-view" data-v="triage">${ic("bug")} Triage Alerts${ALERTS.length?` <small class="${TA.breached?'b':'w'}">${ALERTS.length}</small>`:""}</button>
    <button type="button" class="${curView==='blockers'?'on':''}" data-act="ticket-view" data-v="blockers">${ic("x")} Blockers Register</button>
  </div>
  ${curView==='blockers'?`<span class="m mono" style="font-size:11.5px">.tm/docs/BLOCKERS.md</span>`:`<button class="pri" data-act="ticket-add">${ic("plus")}New Ticket</button>`}
</div>`;
const alertBanner=ALERTS.length?`<div class="c warn" role="alert" style="margin-bottom:10px;display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:240px"><b>${ALERTS.length} unresolved ticket alert${ALERTS.length===1?"":"s"}</b><div class="m" style="font-size:11.5px;margin-top:3px">${ALERTS.slice(0,3).map(a=>`<div>${e(a.message)}</div>`).join("")}${ALERTS.length>3?`<div>+${ALERTS.length-3} more…</div>`:""}</div></div><button class="gh2 sm" data-act="ticket-view" data-v="triage">Open triage</button></div>`:"";
const ctxBlock=t=>{const sc=t.scope||{},ex=t.extra||{},exK=Object.keys(ex);return`<div class="g two" style="margin-top:8px;gap:8px 14px">
  <div><span class="m" style="font-size:10.5px;text-transform:uppercase">What happened</span><div style="white-space:pre-wrap">${e(t.description)||'<span class="m">not captured yet</span>'}</div></div>
  <div><span class="m" style="font-size:10.5px;text-transform:uppercase">Affected scope</span><div>${e(sc.impact)||'<span class="m">not captured yet</span>'}${(sc.components||[]).length?` <span class="chip">${e((sc.components||[]).join(", "))}</span>`:""}${(sc.files||[]).length?` <span class="chip">${e((sc.files||[]).join(", "))}</span>`:""}${sc.environment?` <span class="chip">${e(sc.environment)}</span>`:""}${sc.version?` <span class="chip">${e(sc.version)}</span>`:""}</div></div>
  <div><span class="m" style="font-size:10.5px;text-transform:uppercase">Why it matters</span><div style="white-space:pre-wrap">${e(t.rationale)||'<span class="m">not captured yet</span>'}</div></div>
  <div><span class="m" style="font-size:10.5px;text-transform:uppercase">How to reproduce</span><div style="white-space:pre-wrap">${e(t.repro)||'<span class="m">not captured yet</span>'}</div></div>
  <div><span class="m" style="font-size:10.5px;text-transform:uppercase">Who / when</span><div>${e(t.reporter||t.by||"agent")} · observed ${e(t.observed_at||t.created)} · created ${e(t.created)}</div></div>
  <div><span class="m" style="font-size:10.5px;text-transform:uppercase">Custom fields</span><div>${exK.length?exK.map(k=>`<span class="chip">${e(k)}: ${e(ex[k])}</span>`).join(" "):'<span class="m">none</span>'}</div></div>
</div>`};
const detailHtml=t=>{if(!t)return"";return`<div class="c hl" style="margin-bottom:10px">
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">${ic("tickets")}${e(t.id)} · ${e(t.title)}</h3><span class="chip ${t.status==="resolved"?"ok":t.status==="wip"?"w":"m"}">${e(t.status)}</span><b class="${prio_cls[t.priority]||'m'} mono">${e(t.priority)}</b>${sla_badge(t)}<span class="sp"></span><button class="gh2 sm" data-act="ticket-close">Close</button></div>
  ${ctxBlock(t)}
  <div class="g two" style="margin-top:12px;gap:12px">
    <div><h4 style="margin:0 0 4px">Timeline (${(t.timeline||[]).length})</h4><div class="m" style="font-size:11.5px;max-height:170px;overflow:auto">${(t.timeline||[]).map(ev=>`<div style="padding:3px 0;border-bottom:1px solid var(--l)"><b>${e(ev.event)}</b> · ${e(ev.at)} · ${e(ev.by)}<div style="white-space:pre-wrap">${e(ev.detail)}</div></div>`).join("")||'<span class="m">No events yet</span>'}</div></div>
    <div><h4 style="margin:0 0 4px">Comments (${(t.comments||[]).length})</h4><div class="m" style="font-size:11.5px;max-height:170px;overflow:auto">${(t.comments||[]).map(c=>`<div style="padding:3px 0;border-bottom:1px solid var(--l)"><b>${e(c.by)}</b> · ${e(c.at)}<div style="white-space:pre-wrap">${e(c.text)}</div></div>`).join("")||'<span class="m">No comments yet</span>'}</div></div>
  </div>
  ${t.resolution?`<div class="n ok" style="margin-top:10px;white-space:pre-wrap"><b>Resolution report</b>\n${e(t.resolution.report||t.evidence||"")}</div>`:t.evidence?`<div class="n ok" style="margin-top:10px;white-space:pre-wrap"><b>Resolution:</b> ${e(t.evidence)}</div>`:""}
  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
    ${t.status!=="resolved"&&t.status!=="closed"?`<button class="gh2 sm" data-act="ticket-edit" data-id="${e(t.id)}">${ic("settings")}Edit context</button><button class="gh2 sm" data-act="ticket-comment" data-id="${e(t.id)}">${ic("plus")}Add comment</button>`:""}
    ${t.status==="open"?`<button class="gh2 sm" data-act="ticket-wip" data-id="${e(t.id)}">Start</button>`:""}
    ${t.status!=="resolved"&&t.status!=="closed"?`<button class="cmd sm" data-act="ticket-resolve" data-id="${e(t.id)}">Resolve</button>`:""}
  </div>
</div>`};
if(curView==="blockers"){
  if(!window.DOCS){
    return viewBar + `<div class="c m" style="padding:32px 16px;text-align:center"><div style="font-size:24px;margin-bottom:6px">${ic("bug")}</div><b>Loading blockers data…</b></div>`;
  }
  return viewBar + renderBlockers((D["BLOCKERS.md"]&&D["BLOCKERS.md"].text)||"");
}
if(curView==="triage"){
  const groups=[["breached","Breached SLAs","b"],["at-risk","At risk","w"],["awaiting_user","Awaiting user","w"],["needs_context","Needs context","m"],["unassigned","Unassigned","m"]];
  const ids=ALERTS.map(a=>a.ticket);
  let shown=(S.tickets||[]).filter(t=>ids.includes(t.id));
  if(tgroup!=="all"){const allowed=new Set(GR[tgroup]||[]);shown=shown.filter(t=>allowed.has(t.id))}
  return viewBar+alertBanner+`<div class="g k">
    ${kpi("unresolved",TA.unresolved||0,TA.unresolved?"w":"")}
    ${kpi("breached SLAs",TA.breached||0,TA.breached?"b":"")}
    ${kpi("at risk",TA.at_risk||0,TA.at_risk?"w":"")}
    ${kpi("awaiting user",TA.awaiting_user||0,TA.awaiting_user?"w":"")}
    ${kpi("needs context",TA.needs_context||0,TA.needs_context?"m":"")}
  </div>
  <div class="seg" role="group" aria-label="triage filter" style="margin-top:10px;flex-wrap:wrap">
    <button type="button" class="${tgroup==='all'?'on':''}" data-act="triage-group" data-v="all">All alerts (${shown.length})</button>
    ${groups.map(g=>`<button type="button" class="${tgroup===g[0]?'on':''}" data-act="triage-group" data-v="${g[0]}">${g[1]} (${(GR[g[0]]||[]).length})</button>`).join("")}
  </div>
  ${detailHtml(ui.ticketSel?tk(ui.ticketSel):null)}
  <div class="c hl" style="margin-top:10px"><h3>${ic("bug")}Unresolved ticket triage</h3>
    ${shown.length?shown.map(t=>{const al=ALERTS.find(a=>a.ticket===t.id);return`<div class="tk" style="grid-template-columns:24px 64px 46px 1fr auto;align-items:center;padding:8px 12px">
      <span class="st">${t.status==="wip"?"◐":"○"}</span><code>${e(t.id)}</code><b class="${prio_cls[t.priority]||'m'} mono">${e(t.priority)}</b>
      <div style="min-width:0"><div style="font-weight:600">${e(t.title)}</div><div class="m" style="font-size:11px">${e(al?al.message:"Unresolved ticket")}${(t.scope||{}).impact?` · scope: ${e(t.scope.impact)}`:""}</div></div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${sla_badge(t)}<button class="gh2 sm" data-act="ticket-open" data-id="${e(t.id)}">Details</button><button class="cmd sm" data-act="ticket-resolve" data-id="${e(t.id)}">Resolve</button></div>
    </div>`}).join(""):`<p class="m">No unresolved tickets in this triage group.</p>`}
  </div>`;
}
const emptyTickets = `<div style="padding:36px 16px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font-size:26px;margin-bottom:8px">${ic("tickets")}</div><b style="font-size:13px;color:var(--t)">No Tickets Found</b><p class="m" style="margin:6px auto 14px;font-size:12px;max-width:440px">${q||f!=="all"||p_filt!=="all"?"No tickets matched your filter criteria.":"No tickets have been recorded yet. Track bugs, tasks, or SLA timers with automated breach warnings."}</p>${!ui.addticket?`<button class="pri sm" data-act="ticket-add" style="align-self:center;display:inline-flex;width:fit-content;margin:0 auto;padding:6px 16px">${ic("plus")}Create Ticket</button>`:""}</div>`;
return viewBar+alertBanner+`<div class="g k">
  ${kpi("active tickets",tk_open+tk_wip,tk_breached?"b":tk_atrisk?"w":"")}
  ${kpi("open",tk_open,"")}
  ${kpi("in progress",tk_wip,"w")}
  ${kpi("at risk (< 20%)",tk_atrisk,tk_atrisk?"w":"")}
  ${kpi("breached SLAs",tk_breached,tk_breached?"b":"")}
</div>
<div class="bar2" style="margin-top:10px">
  <input type="search" data-ui="tq" placeholder="filter tickets…" value="${e(ui.tq||"")}" aria-label="filter tickets">
  <select data-ui="tf" aria-label="ticket status">
    ${[["all","all status"],["active","active (open/wip)"],["open","open"],["wip","in progress"],["resolved","resolved"],["closed","closed"]].map(x=>`<option value="${x[0]}"${(ui.tf||"all")===x[0]?" selected":""}>${x[1]}</option>`).join("")}
  </select>
  <select data-ui="tp" aria-label="ticket priority">
    ${[["all","all priorities"],["P0","P0 (4h)"],["P1","P1 (24h)"],["P2","P2 (72h)"],["P3","P3 (7d)"]].map(x=>`<option value="${x[0]}"${(ui.tp||"all")===x[0]?" selected":""}>${x[1]}</option>`).join("")}
  </select>
  <span class="sp"></span>
  <button class="pri" data-act="ticket-add">${ic("plus")}New Ticket</button>
</div>
${detailHtml(ui.ticketSel?tk(ui.ticketSel):null)}
${ui.addticket?`<div class="c hl" style="margin-bottom:10px">
  <h3>${ic("plus")}Create Ticket with SLA Target</h3>
  <div class="g two" style="margin-top:6px">
    <label>Title<input data-ui="nt_title" placeholder="Summary of issue, bug, or request" value="${e(ui.nt_title||"")}"></label>
    <label>Priority (SLA Tier)
      <select data-ui="nt_prio">
        <option value="P0"${ui.nt_prio==="P0"?" selected":""}>P0 (Critical · 4h SLA)</option>
        <option value="P1"${ui.nt_prio==="P1"?" selected":""}>P1 (High · 24h SLA)</option>
        <option value="P2"${(!ui.nt_prio||ui.nt_prio==="P2")?" selected":""}>P2 (Normal · 72h SLA)</option>
        <option value="P3"${ui.nt_prio==="P3"?" selected":""}>P3 (Low · 7d SLA)</option>
      </select>
    </label>
    <label>Triage Category
      <select data-ui="nt_cat">
        <option value="bug"${(!ui.nt_cat||ui.nt_cat==="bug")?" selected":""}>bug</option>
        <option value="error"${ui.nt_cat==="error"?" selected":""}>error</option>
        <option value="security"${ui.nt_cat==="security"?" selected":""}>security</option>
        <option value="perf"${ui.nt_cat==="perf"?" selected":""}>perf</option>
        <option value="tech-debt"${ui.nt_cat==="tech-debt"?" selected":""}>tech-debt</option>
        <option value="ops"${ui.nt_cat==="ops"?" selected":""}>ops</option>
      </select>
    </label>
    <label>Custom SLA override (optional)<input data-ui="nt_sla" placeholder="e.g. 12h, 48h, 5d" value="${e(ui.nt_sla||"")}"></label>
    <label>Linked Task ID (optional)<input data-ui="nt_task" placeholder="e.g. P1.02" value="${e(ui.nt_task||"")}"></label>
    <label>Reporter (who)<input data-ui="nt_reporter" placeholder="name or email" value="${e(ui.nt_reporter||"")}"></label>
    <label>Affected scope (what/which)<input data-ui="nt_scope" placeholder="e.g. auth/session, checkout, staging" value="${e(ui.nt_scope||"")}"></label>
    <label style="grid-column:1/-1">Description (what happened)<textarea data-ui="nt_desc" rows="2" placeholder="Observed behavior and impact">${e(ui.nt_desc||"")}</textarea></label>
    <label>Rationale (why it matters)<input data-ui="nt_rationale" placeholder="e.g. Blocks signups on staging" value="${e(ui.nt_rationale||"")}"></label>
    <label>Reproduce / how (optional)<input data-ui="nt_repro" placeholder="Steps or command" value="${e(ui.nt_repro||"")}"></label>
  </div>
  <div style="display:flex;gap:8px;margin-top:8px">
    <button class="pri" data-act="ticket-add-go">Create Ticket</button>
    <button class="gh2" data-act="ticket-add-cancel">Cancel</button>
  </div>
</div>`:""}
<div class="c hl" style="margin-top:10px">
  <h3>${ic("tickets")}Tickets Register &amp; SLA Status</h3>
  ${list.length?list.map(t=>{
    const missing=(t.description?0:1)+(((t.scope||{}).impact||(t.scope||{}).components||[]).length?0:1)+(t.rationale?0:1);
    return`<div class="tk ${t.status==="resolved"?"done":t.status==="wip"?"wip":""}" style="grid-template-columns:24px 68px 46px 1fr auto;align-items:center;padding:8px 12px">
      <span class="st">${t.status==="resolved"?"●":t.status==="wip"?"◐":"○"}</span>
      <code>${e(t.id)}</code>
      <b class="${prio_cls[t.priority]||'m'} mono">${e(t.priority)}</b>
      <div style="min-width:0;overflow:hidden">
        <div style="font-weight:600">${e(t.title)} ${t.task?`<span class="chip">${e(t.task)}</span>`:""}${(t.scope||{}).impact?`<span class="chip">${e(t.scope.impact)}</span>`:""}${(t.comments||[]).length?`<span class="chip">${t.comments.length} comment${t.comments.length===1?"":"s"}</span>`:""}${t.status!=="resolved"&&t.status!=="closed"&&missing?`<span class="chip w">${missing} context gap${missing===1?"":"s"}</span>`:""}</div>
        <div class="m" style="font-size:11px;margin-top:2px">Created ${e(t.created)} by <b>${e(t.by||'agent')}</b> · Target: ${e(t.target)} (${e(t.sla)})${t.resolved?" · Resolved: "+e(t.resolved):""}</div>
        ${t.description?`<div class="m" style="margin-top:3px;font-size:11.5px">${e(t.description)}</div>`:""}
        ${t.evidence?`<div class="n ok" style="margin-top:3px;font-size:11.5px"><b>Resolution:</b> ${cd(t.evidence)}</div>`:""}
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        ${sla_badge(t)}
        <span class="chip ${t.status==="resolved"?"ok":t.status==="wip"?"w":"m"}">${e(t.status)}</span>
        <div class="btns">
          <button class="gh2 sm" data-act="ticket-open" data-id="${e(t.id)}">Details</button>
          ${t.status!=="resolved"&&t.status!=="closed"?`<button class="gh2 sm" data-act="ticket-edit" data-id="${e(t.id)}">Edit</button>`:""}
          ${t.status!=="resolved"&&t.status!=="closed"&&t.status!=="wip"?`<button class="gh2 sm" data-act="ticket-wip" data-id="${e(t.id)}">Start</button>`:""}
          ${t.status!=="resolved"&&t.status!=="closed"?`<button class="cmd sm" data-act="ticket-resolve" data-id="${e(t.id)}" title="Resolve ticket with evidence note">Resolve</button>`:""}
        </div>
      </div>
    </div>`}).join(""):emptyTickets}
</div>`},
plan:()=>{const D=window.DOCS||{},allNames=Object.keys(D);
const excluded=new Set(["BRIEF.md","IMPLEMENTATION_PLAN.md","LEDGER.md","RELEASE_PLAN.md","LOG_ENTRY.md","TICKETS.md","BLOCKERS.md"]);
const names=allNames.filter(k=>!excluded.has(k));
const cur=names.includes(ui.doc)?ui.doc:names[0];
return`<div class="g two"><div class="c hl" style="display:flex;flex-direction:column"><h3>${ic("plan")}Brief</h3><div class="md" style="flex:1">${md(S.brief)||'<p class="m">No brief yet — write one on the right, or fill <code>.tm/docs/BRIEF.md</code> and run <code>ingest</code>.</p>'}</div></div><div class="c" style="display:flex;flex-direction:column"><h3>Edit brief (markdown)</h3><textarea data-brief style="flex:1;min-height:240px;margin-bottom:8px">${e(S.brief)}</textarea><div style="display:flex;gap:8px;align-items:center"><button class="pri" data-act="brief">Save brief</button> <span class="m" id="bsaved" data-hold></span></div></div></div>
<div class="c hl" style="margin-top:10px"><h3>${ic("plan")}Release schedule &amp; Deadlines</h3>${S.schedule.map((r,i)=>`<div class="row sch" data-k="s-${e(r.name)}" style="grid-template-columns:1fr 140px 140px 100px auto;gap:8px"><span><b class="mono a">M${i+1}</b> <b>${e(r.name)}</b></span><span class="mono m">${e(r.due)} · ${r.status==="done"?"complete":Math.ceil((Date.parse(r.due)-now)/864e5)+"d left"}</span>${seg(r.pct,0,0,100)}<span class="chip s-${r.status}">${r.status} ${r.pct}%</span><div style="display:inline-flex;gap:3px;align-items:center"><button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(r.name)}|-7" title="Bring forward 1 week (-7d)">-1w</button><button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(r.name)}|-1" title="Bring forward 1 day (-1d)">-1d</button><button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(r.name)}|+1" title="Push back 1 day (+1d)">+1d</button><button class="gh2" style="padding:1px 5px;font-size:10px" data-adjust-ms="${e(r.name)}|+7" title="Push back 1 week (+7d)">+1w</button><button class="gh2" style="padding:1px 5px;font-size:10px" data-edit-ms="${e(r.name)}|${e(r.due)}" title="Set deadline date">📅</button></div></div>`).join("")||'<p class="m">No milestones yet.</p>'}
<div style="display:flex;gap:10px;margin-top:12px;align-items:flex-end;flex-wrap:wrap"><label style="flex:2;min-width:180px;margin:0">Milestone<input data-ms="name" placeholder="e.g. Beta, v1.0, Launch" style="height:34px;box-sizing:border-box"></label><label style="flex:1.2;min-width:160px;margin:0">Due<div style="display:flex;gap:4px;align-items:center"><input data-ms="due" id="new-ms-due" placeholder="YYYY-MM-DD" style="cursor:pointer;flex:1;height:34px;box-sizing:border-box" readonly data-act="pick-new-ms-due"><button type="button" class="gh2" data-act="pick-new-ms-due" title="Select date from native calendar" style="height:34px;width:34px;padding:0;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;flex-shrink:0">📅</button></div></label><label style="flex:1.5;min-width:160px;margin:0">Phases (comma)<input data-ms="phases" placeholder="P0, P1" style="height:34px;box-sizing:border-box"></label><button class="pri" data-act="ms" style="height:34px;padding:0 20px;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;margin:0;width:auto">Add</button></div><span class="m" id="msaved" data-hold></span></div>
<div class="c" style="margin-top:10px"><div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px"><div><h3 style="margin-bottom:2px">${ic("files")}Architecture &amp; Verification Documents</h3><p class="m" style="margin:0;font-size:11.5px">ADRs, verification evidences, handoff notes, and build plan from <code>.tm/docs/</code></p></div></div>
${names.length?`<div class="seg" role="group" aria-label="architecture documents" style="margin-bottom:12px;flex-wrap:wrap">${names.map(k=>{const docIcons={"ADR.md":ic("book"),"BUILD_PLAN.md":ic("settings"),"EVIDENCES.md":ic("flask"),"HANDOFF.md":ic("shuffle")};const docLabels={"ADR.md":"ADR Register","BUILD_PLAN.md":"Build Plan","EVIDENCES.md":"Evidences Register","HANDOFF.md":"Handoff Notes"};const icon=docIcons[k]||ic("file");const label=docLabels[k]||k.replace(/\.md$/i,"").replace(/_/g," ");const isFilled=D[k]&&D[k].filled;return`<button type="button" class="${k===cur?'on':''}" data-act="doc" data-v="${e(k)}" title="${isFilled?'Active document':'Template placeholder'}">${icon} ${label}${isFilled?' <span style="font-size:10px;opacity:.9;margin-left:4px">✓</span>':''}</button>`}).join("")}</div>`:''}${cur?renderDocView(cur,D[cur]):`<div class="c m" style="padding:28px 16px;text-align:center"><div style="font-size:24px;margin-bottom:6px">${ic("files")}</div><b style="font-size:12.5px;color:var(--t)">No Architecture Documents Found</b><p style="margin:4px auto 0;font-size:11.5px;max-width:400px">Add ADRs, evidences or handoff notes to <code>.tm/docs/</code></p></div>`}</div>`},
dev:()=>{
  const D=window.DEV;
  if(!D)return`<div class="c m" style="padding:24px;text-align:center">${ic("settings")}Analyzing codebase, dependencies, toolchains and architecture…</div>`;
  const cb=D.codebase||{},tc=D.toolchain||{},dep=D.dependencies||{},stats=dep.stats||{};
  const q=(ui.depq||"").toLowerCase(),catF=ui.depCat||"all",typeF=ui.depType||"all";
  const prods=dep.production||[],devs=dep.development||[];
  const allDeps=[...prods.map(x=>({...x,type:"prod"})),...devs.map(x=>({...x,type:"dev"}))];
  const fDeps=allDeps.filter(d=>{
    if(typeF==="prod"&&d.type!=="prod")return false;
    if(typeF==="dev"&&d.type!=="dev")return false;
    if(catF!=="all"&&d.category!==catF)return false;
    if(q&&!(d.name+" "+(d.category||"")+" "+(d.version||"")+" "+(d.source||"")).toLowerCase().includes(q))return false;
    return true;
  });
  const cats=Object.keys(stats.by_category||{}).sort();
  const langs=cb.languages||[];
  const scripts=tc.scripts||{};
  const pf=S.profile||{},pCmds=[["Build",pf.Build],["Test",pf.Test],["Lint",pf.Lint],["Run",pf.Run]].filter(([,v])=>v&&v!=="TODO");
  const runs=Object.values(window.RUNS||{}).sort((a,b2)=>(b2.start||b2.t||0)-(a.start||a.t||0));
  const activeCmd=(ui.devRunSel&&window.RUNS[ui.devRunSel])?ui.devRunSel:(LASTD&&window.RUNS[LASTD]?LASTD:(runs[0]?runs[0].cmd:""));
  const activeRun=activeCmd?window.RUNS[activeCmd]:null;
  return`
  <div class="g k" style="margin-bottom:10px">
    <div class="c kpi-card hl-a">
      <div class="kpi-head"><span class="title">${ic("dev")}Codebase Scale</span><span class="chip ok">${cb.total_files||0} files</span></div>
      <div class="kpi-val-row">
        <div>
          <div class="kpi-num">${cb.total_loc||0}<small>LOC</small></div>
          <div class="m" style="font-size:11px;margin-top:2px">${cb.code_loc||0} code · ${cb.test_loc||0} test</div>
        </div>
        <div style="font-size:24px;color:var(--a);padding:4px">${ic("dev")}</div>
      </div>
      <div class="kpi-foot"><span class="m">${cb.comment_loc||0} comments · ${cb.blank_loc||0} blank</span></div>
    </div>

    <div class="c kpi-card hl-ok">
      <div class="kpi-head"><span class="title">${ic("check")}Test Ratio</span><span class="chip ${cb.test_ratio>=20?'ok':'w'}">${cb.test_ratio||0}% test</span></div>
      <div class="kpi-val-row">
        <div>
          <div class="kpi-num ok">${cb.test_ratio||0}<small>%</small></div>
          <div class="m" style="font-size:11px;margin-top:2px">${cb.test_files||0} test files</div>
        </div>
        ${ring(Math.min(100,Math.round(cb.test_ratio||0)),44)}
      </div>
      <div class="kpi-foot"><span class="m">${cb.code_files||0} implementation files</span></div>
    </div>

    <div class="c kpi-card hl-w">
      <div class="kpi-head"><span class="title">${ic("settings")}Toolchain</span><span class="chip">${(tc.stacks||[]).length} stack${(tc.stacks||[]).length===1?'':'s'}</span></div>
      <div class="kpi-val-row">
        <div>
          <div class="kpi-num" style="font-size:17px">${(tc.stacks||[])[0]?(tc.stacks[0].lang+' '+(tc.stacks[0].version||tc.stacks[0].installed||'')):'Configured'}</div>
          <div class="m" style="font-size:11px;margin-top:2px">PM: <b>${(tc.stacks||[])[0]?.package_manager||((tc.stacks||[])[0]?'native':'standard')}</b></div>
        </div>
        <div style="font-size:24px;color:var(--w);padding:4px">${ic("cpu")}</div>
      </div>
      <div class="kpi-foot"><span class="m mono">${(tc.manifests||[]).join(', ')||'manifest'}</span></div>
    </div>

    <div class="c kpi-card hl-a">
      <div class="kpi-head"><span class="title">${ic("box")}Dependencies</span><span class="chip ok">${stats.total_all||0} total</span></div>
      <div class="kpi-val-row">
        <div>
          <div class="kpi-num">${stats.total_prod||0}<small>prod</small></div>
          <div class="m" style="font-size:11px;margin-top:2px">${stats.total_dev||0} dev dependencies</div>
        </div>
        <div style="font-size:24px;color:var(--a);padding:4px">${ic("box")}</div>
      </div>
      <div class="kpi-foot"><span class="m">${Object.keys(stats.by_category||{}).length} functional categories</span></div>
    </div>
  </div>

  <div class="g two" style="margin-bottom:10px">
    <div class="c hl">
      <h3>${ic("dev")}Languages &amp; Code Composition</h3>
      <div class="bar" style="height:10px;margin:8px 0;border-radius:6px">
        ${langs.map((l,i)=>`<i style="width:${l.pct}%;background:${PAL[i%PAL.length]}" title="${e(l.name)}: ${l.pct}%"></i>`).join("")}
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;margin-top:8px">
        ${langs.map((l,i)=>`<div class="fl" style="justify-content:space-between;padding:4px 6px;border-radius:6px;background:var(--bg)">
          <div style="display:flex;align-items:center;gap:6px">
            <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PAL[i%PAL.length]}"></span>
            <b>${e(l.name)}</b>
            <span class="m" style="font-size:11px">(${l.files} files)</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="mono">${l.loc} LOC</span>
            <span class="chip mono" style="font-size:10px;padding:0 5px">${l.pct}%</span>
          </div>
        </div>`).join("")||'<div class="m">No language distribution computed.</div>'}
      </div>
    </div>

    <div class="c">
      <h3>${ic("cpu")}Toolchains, Runtimes &amp; Command Runners</h3>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px">
        ${(tc.stacks||[]).map(s=>`<div style="background:var(--bg);padding:8px 10px;border-radius:8px;border:1px solid var(--l);display:flex;align-items:center;justify-content:space-between">
          <div><b style="font-size:13px">${e(s.lang)}</b> <span class="mono m">${e(s.version||s.installed||'')}</span></div>
          <span class="chip ok">Package Manager: ${e(s.package_manager||'native')}</span>
        </div>`).join("")||'<div class="m">No toolchain detected.</div>'}
      </div>
      ${Object.keys(scripts).length?`
      <div style="margin-top:12px">
        <h4 style="margin:0 0 6px;font:700 11px var(--mono);text-transform:uppercase;color:var(--a);letter-spacing:.6px">Development Scripts</h4>
        <div style="display:flex;flex-direction:column;gap:4px">
          ${Object.entries(scripts).map(([name,cmd])=>`<div class="fl" style="justify-content:space-between;background:var(--bg);padding:4px 8px;border-radius:6px;border:1px solid var(--l)">
            <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b class="mono" style="font-size:11.5px">${e(name)}</b>: <code class="m">${e(cmd)}</code></div>
            ${EB("run",cmd)}
          </div>`).join("")}
        </div>
      </div>`:''}
    </div>
  </div>

  <div class="c hl" style="margin-bottom:10px" data-k="dev-runner">
    <h3>${ic("terminal")}Headless Command Runner &amp; Output<span class="sp"></span>${pCmds.length?`<button class="gh2 sm" data-act="runall">${ic("play")}run build → test → lint</button>`:""}</h3>
    <div class="btns" style="margin-bottom:8px">
      ${pCmds.map(([L,c])=>EB(L,c)).join("")}
      <button class="cmd" data-exec="${e((C.tm||"trackmark")+" check")}">${ic("check")}tm check</button>
      <button class="cmd" data-exec="git status -sb">${ic("git")}git status</button>
    </div>
    <div class="bar2" style="margin-bottom:8px">
      <input type="text" data-ui="devCmd" data-k="dev-cmd-in" placeholder="Run allowed project, git, or TrackMark command…" value="${e(ui.devCmd||"")}" aria-label="headless command input" style="flex:1;min-width:220px">
      <button type="button" class="pri" data-act="dev-run">${ic("play")}Run</button>
    </div>
    ${runs.length?`<div class="lv" style="margin-bottom:8px">${runs.slice(0,8).map(r=>`<button type="button" class="chip lvb ${r.cmd===activeCmd?"on":""}" data-act="dev-sel" data-cmd="${e(r.cmd)}" title="${e(r.cmd)}"><span class="dot ${r.state==="running"?"on":""}"></span><code>${e(r.cmd)}</code><span class="m">${r.state==="running"?"running":fmt(r.ms||0)}</span></button>`).join("")}</div>`:""}
    ${activeRun?termView(activeRun):'<div class="tw"><div class="tb"><span class="d" style="background:#ff6b6b"></span><span class="d" style="background:#f5cf6b"></span><span class="d" style="background:#6ee7a0"></span><span style="margin-left:6px">TrackMark · headless runner</span><span class="sp"></span><span class="st idle">idle</span></div><pre class="tx"><span class="dm">Click a Build/Test/Script button or enter an allowed command above. Output streams here without opening a terminal tab.</span></pre></div>'}
  </div>

  <div class="c hl">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <h3>${ic("box")}Dependencies Register (${fDeps.length}/${stats.total_all||0})</h3>
      <div class="seg" role="group" aria-label="dependency type">
        <button type="button" class="${typeF==='all'?'on':''}" data-act="dep-type" data-v="all" style="padding:4px 10px;font-size:11px">All (${stats.total_all||0})</button>
        <button type="button" class="${typeF==='prod'?'on':''}" data-act="dep-type" data-v="prod" style="padding:4px 10px;font-size:11px">Production (${stats.total_prod||0})</button>
        <button type="button" class="${typeF==='dev'?'on':''}" data-act="dep-type" data-v="dev" style="padding:4px 10px;font-size:11px">Development (${stats.total_dev||0})</button>
      </div>
    </div>
    <div class="bar2" style="margin-bottom:10px">
      <input type="search" data-ui="depq" placeholder="Filter dependencies by name, category, or version…" value="${e(ui.depq||"")}" aria-label="filter dependencies" style="max-width:320px;flex:1">
      <div class="lv" style="margin:0;flex:1">
        <button class="chip lvb ${catF==='all'?'on':''}" data-act="dep-cat" data-v="all">All categories</button>
        ${cats.map(c=>`<button class="chip lvb ${catF===c?'on':''}" data-act="dep-cat" data-v="${e(c)}">${e(c)} <small>(${stats.by_category[c]})</small></button>`).join("")}
      </div>
    </div>
    <div style="overflow-x:auto">
      <table>
        <thead><tr><th>Package</th><th>Version Constraint</th><th>Type</th><th>Functional Category</th><th>Source Manifest</th></tr></thead>
        <tbody>
          ${fDeps.map(d=>`<tr>
            <td><b>${e(d.name)}</b></td>
            <td><code class="mono">${e(d.version||'latest')}</code></td>
            <td><span class="chip ${d.type==='prod'?'ok':'w'}">${d.type==='prod'?'Production':'Development'}</span></td>
            <td><span class="chip mono" style="font-size:10.5px">${e(d.category||'Library/Utility')}</span></td>
            <td class="m mono" style="font-size:11px">${e(d.source||'')}</td>
          </tr>`).join("")||'<tr><td colspan="5" class="m">No dependencies match the filter criteria.</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>

  ${(cb.modules||[]).length?`
  <div class="c" style="margin-top:10px">
    <h3>${ic("folder")}Codebase Modules &amp; Subdirectories</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:6px">
      ${cb.modules.map(m=>`<div class="fl" style="background:var(--bg);padding:8px 10px;border-radius:8px;border:1px solid var(--l);justify-content:space-between">
        <div style="display:flex;align-items:center;gap:6px">${ic("folder","fo")}<b>${e(m.name)}</b><span class="m" style="font-size:11px">(${m.files} files)</span></div>
        <span class="mono ok">${m.loc} LOC</span>
      </div>`).join("")}
    </div>
  </div>`:''}
  `;
},
log:()=>{const curView=(window.ui&&window.ui.logView)||ui.logView||"logs";const L=S.log,D=window.DOCS||{};const f=L.filter(r=>(!ui.ll||r.lvl===ui.ll)&&(!ui.la||r.a===ui.la)&&(!ui.lq||(r.id+" "+r.a+" "+r.s+" "+r.n).toLowerCase().includes(ui.lq.toLowerCase())));let day="",h="";const LX=window.LX||new Set();
f.forEach(r=>{const dd=r.t.slice(0,10);if(dd!==day){day=dd;h+=`<div class="dayh">${dd} · ${f.filter(x=>x.t.startsWith(dd)).length}</div>`}const m=r.s.match(/(\S+) \[(\w+)\]/)||[],Dk=(window.LOGD||{})[r.id],open=LX.has(r.id);
h+=`<details class="lr s-${r.lvl}" data-k="${e(r.id)}"${open?" open":""}><summary>${lvC(r.lvl)}<code>${e(r.id)}</code><span class="chip">${e(r.a)}</span><span><code>${e(m[1]||r.s)}</code> ${m[2]?`<span class="chip s-${m[2]==="done"?"done":m[2]==="blocked"?"blocked":m[2]==="wip"?"wip":"info"}">${e(m[2])}</span>`:""}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${cd(r.n)}</span><span class="m hm">${r.t.slice(11)||"—"} · <span data-live-ago="${e(r.t)}">${ago(r.t)}</span>${r.det?` · ${ic("file")}detail`:""}</span></summary>${open?`<div class="ld"><div class="kv"><span>${e(r.id)}</span><span>${e(r.t)}</span><span>by <b>${e(r.a)}</b></span><span class="chip s-${r.lvl}">${r.lvl}</span></div><p style="margin:0 0 6px">${cd(r.n)}</p>${Dk?(Dk.detail?`<div class="md">${md(Dk.detail)}</div>`:'<span class="m">No long-form detail was recorded. Agents attach it with <code>--detail @file</code>.</span>')+(Dk.task?`<div style="margin-top:8px"><span class="m">Task</span> <code>${e(Dk.task.id)}</code> ${cd(Dk.task.t)} ${origin(Dk.task.src)}</div>`:"")+(Dk.commits.length?`<div class="m" style="margin-top:8px">Linked commits</div>${Dk.commits.map(c=>`<div class="fl"><code>${e(c.h)}</code><span>${e(c.s)}</span><span class="sp"></span><span class="m">${e(c.d)}</span></div>`).join("")}`:""):'<span class="m">loading…</span>'}</div>`:""}</details>`});
const viewBar=`<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px">
  <div class="seg" role="group" aria-label="log view">
    <button type="button" class="${curView==='logs'?'on':''}" data-act="log-view" data-v="logs">${ic("log")} Activity Log (${L.length})</button>
    <button type="button" class="${curView==='ledger'?'on':''}" data-act="log-view" data-v="ledger">${ic("cpu")} Cost &amp; Token Ledger</button>
  </div>
  ${curView==='ledger'?`<span class="m mono" style="font-size:11.5px">.tm/docs/LEDGER.md</span>`:''}
</div>`;
if(curView==="ledger"){
  if(!window.DOCS){
    return viewBar + `<div class="c m" style="padding:32px 16px;text-align:center"><div style="font-size:24px;margin-bottom:6px">${ic("cpu")}</div><b>Loading ledger data…</b></div>`;
  }
  return viewBar + renderLedger((D["LEDGER.md"]&&D["LEDGER.md"].text)||"");
}
const emptyLog = `<div class="c m" style="padding:36px 16px;text-align:center"><div style="font-size:26px;margin-bottom:8px">${ic("log")}</div><b style="font-size:13px;color:var(--t)">No Activity Log Entries Found</b><p style="margin:6px auto 0;font-size:12px;max-width:440px">${ui.ll||ui.la||ui.lq?"No log entries matched your filter.":"Task state changes, test results, and notes logged via TM set and TM log will appear here."}</p></div>`;
return viewBar+`<div class="lv">${["error","warn","info","ok"].map(k=>`<button class="chip lvb s-${k} ${ui.ll===k?"on":""}" data-act="lvl" data-v="${k}">${ic(lvI[k])}${k} ${lc[k]||0}</button>`).join("")}<button class="chip lvb ${!ui.ll?"on":""}" data-act="lvl" data-v="">all ${L.length}</button></div>
<div class="bar2"><input type="search" data-ui="lq" placeholder="search id, agent, task, note…" value="${e(ui.lq)}" aria-label="search log"><select data-ui="la" aria-label="agent"><option value="">all agents · ${Object.keys(S.agents).length}</option>${Object.entries(S.agents).map(([a,v])=>`<option value="${e(a)}"${a===ui.la?" selected":""}>${e(a)} · ${v}</option>`).join("")}</select><span class="sp"></span><span class="m mono">${f.length} entries · click a row to expand</span></div><div class="c hl">${h||emptyLog}</div>`},
git:()=>{if(!G.ok)return`<div class="c"><h3>${ic("git")}Git</h3><p class="m">This folder is not a git repository — commit tracking, the graph and hotspots are off.</p><div class="btns">${EB("git init","git init","git")}</div>${con("g")}</div>`;
const br=G.branches||[],cur=G.branch,tg=G.tags||[],mxh=Math.max(1,...(G.churn||[]).map(x=>x[1]+x[2])),
ggraph=()=>{const rows=G.graph||[];if(!rows.length)return'<p class="m">no commits yet</p>';const lanes=[],pos=[],idx={},ed=[];rows.forEach((r,i)=>idx[r.h]=i);
rows.forEach((r,i)=>{let li=lanes.indexOf(r.h);if(li<0){li=lanes.indexOf(null);if(li<0)li=lanes.length}lanes[li]=null;pos[i]=li;r.p.forEach((p,k)=>{let pl=lanes.indexOf(p);if(pl<0){pl=k===0?li:(lanes.indexOf(null)<0?lanes.length:lanes.indexOf(null));lanes[pl]=p}ed.push([i,li,p,pl])})});
const LW=16,RH=28,W=Math.min(lanes.length,12),w2=Math.max(W,1)*LW+10,x=l=>6+Math.min(l,11)*LW+LW/2,y=i=>i*RH+RH/2,col=l=>PAL[l%PAL.length];
const paths=ed.map(([i,l1,p,l2])=>{const j=idx[p]!==undefined?idx[p]:rows.length,x1=x(l1),x2=x(l2),y1=y(i),y2=y(j);return`<path d="M${x1} ${y1}${x1===x2?`V${y2}`:`C${x1} ${y1+RH*.6} ${x2} ${y1+RH*.4} ${x2} ${y1+RH}V${y2}`}" stroke="${col(l2)}" fill="none" stroke-width="1.6" opacity=".75"/>`}).join("");
const dots=rows.map((r,i)=>`<circle cx="${x(pos[i])}" cy="${y(i)}" r="${r.p.length>1?4.5:3.5}" fill="${col(pos[i])}" stroke="var(--p)" stroke-width="1.5"><title>${e(r.h+" "+r.s)}</title></circle>`).join("");
const list=rows.map(r=>{const c=ct(r.s);return`<div class="gr" data-k="gr${e(r.h)}"><span class="ct" style="color:${c.c}" title="${c.k}">${ic(c.i)}</span><span class="gm">${r.r.map(z=>`<span class="pill ${/^tag:/.test(z)?"tg":/HEAD/.test(z)?"hd":/\//.test(z)?"rm":"br"}">${e(z.replace("tag: ","⚑ ").replace("HEAD -> ","● "))}</span>`).join("")}${e(r.s)} ${(r.ids||[]).map(i=>`<span class="pill tid">${e(i)}</span>`).join("")}</span><span class="m mono">${e(r.a)}</span><span class="m mono">${e(r.d.slice(5))}</span><code>${e(r.h)}</code></div>`}).join("");
return`<div class="gg"><svg width="${w2}" height="${rows.length*RH}" viewBox="0 0 ${w2} ${rows.length*RH}" class="gsvg" role="img" aria-label="commit graph">${paths}${dots}</svg><div class="glist">${list}</div></div>`};
return`<div class="c hl"><h3>${ic("git")}Repository</h3><p style="margin:2px 0 8px"><code>${e(cur)}</code> · ${G.dirty?`<span class="w">${G.dirty} uncommitted</span>`:'<span class="ok">clean</span>'} · ${cm.length} commits in window · ${tg.length} tags · ${br.length} branches</p>${S.hooks==="on"?'<p style="margin:0 0 8px"><span class="chip ok">commit-message rules on</span> <span class="m" style="font-size:11px">past tense · no process words</span></p>':S.hooks==="off"?`<p style="margin:0 0 8px"><button class="gh2" data-act="hook-on">${ic("ok")}enable commit-message rules</button> <span class="m" style="font-size:11px">past tense · no process words</span></p>`:""}<div class="btns">${[["status","git status -sb"],["add all","git add -A"],["diff","git diff --stat"],["fetch","git fetch --all --prune"],["pull","git pull"],["push","git push"],["stash","git stash"],["stash pop","git stash pop"]].map(([l,c])=>EB(l,c,"git")).join("")}</div>
<div class="row2"><input data-ui="cm" placeholder="commit message — task ID first: P1.02: add parser" value="${e(ui.cm)}" aria-label="commit message"><button class="cmd" data-act="commit">${ic("git")}commit</button></div>
<div class="row2"><input data-ui="nb" placeholder="new branch name" value="${e(ui.nb)}" aria-label="new branch"><button class="cmd" data-act="branch">${ic("plus")}create &amp; switch</button></div>
<div class="row2"><select data-ui="bs" aria-label="branch">${br.map(x=>`<option${x===(ui.bs||cur)?" selected":""}>${e(x)}</option>`).join("")}</select><button class="cmd" data-act="switch">switch</button><button class="cmd" data-act="merge">merge into ${e(cur)}</button></div>
<div class="row2"><input data-ui="ntag" placeholder="tag, e.g. v0.2.0" value="${e(ui.ntag)}" aria-label="tag name"><button class="cmd" data-act="tag">${ic("plus")}tag HEAD</button></div></div>
<div class="c" style="margin-top:10px"><h3>${ic("git")}Activity</h3>${heat()}</div>${con("g")}
<div class="c" style="margin-top:10px"><h3>${ic("git")}Commit graph · ${(G.graph||[]).length} commits · all branches</h3>${ggraph()}</div>
<div class="g two" style="margin-top:10px"><div class="c"><h3>${ic("plan")}Tags &amp; releases</h3>${G.unreleased&&G.unreleased.n?`<div class="unrel"><b>${G.unreleased.n}</b> unreleased commit${G.unreleased.n===1?"":"s"} since <b>${e(G.unreleased.tag)}</b></div>`:""}${tg.map((t,i)=>`<div class="rel" data-k="rl${e(t.n)}"><span class="v">${ic("plan")}${e(t.n)}${i===0?'<span class="chip ok">latest</span>':""}</span><span class="m mono">${e(t.d)}</span><span class="chip">${t.since} commits</span><div class="s">${e(t.s)} · <code>${e(t.h)}</code></div></div>`).join("")||'<span class="m">no tags yet — tag a release to see it here</span>'}</div>
<div class="c"><h3>${ic("git")}Hotspots · most changed</h3>${(G.churn||[]).slice(0,10).map(([f,a,dl,k])=>{const i=f.lastIndexOf("/");return`<div class="hot" data-k="ch${e(f)}" title="${e(f)}"><span class="f"><b>${e(f.slice(i+1))}</b><i>${e(i>=0?f.slice(0,i):"")}</i></span><span class="pl">+${a}</span><span class="mi">−${dl}</span><span class="chip">${k}×</span><span class="bar" style="height:6px"><i class="bg-ok" style="width:${100*a/mxh}%"></i><i class="bg-b" style="width:${100*dl/mxh}%"></i></span></div>`}).join("")||'<span class="m">no changes in window</span>'}</div>
<div class="c"><h3>${ic("git")}Pull requests<span class="sp"></span><button class="gh2" data-act="forge">${ic("refresh")}${F?"refresh":"load"}</button></h3>${!F?'<span class="m">Uses the GitHub CLI (<code>gh</code>) when installed and logged in. Local CI workflows are read offline.</span>':!F.ok?`<div class="warnb c" style="padding:8px 10px">${e(F.why)}</div>`:(F.prs.map(p=>`<div class="pr" data-k="pr${p.n}"><span><b class="a">#${p.n}</b> ${e(p.t)}</span><span class="chip s-${p.ci==="passing"?"done":p.ci==="failing"?"blocked":p.ci==="pending"?"wip":"info"}">${p.ci==="passing"?"ok":p.ci==="failing"?"x":p.ci==="pending"?"~":"?"} ${p.ci}</span><span class="s"><span class="pill">${e(p.b)}</span>${p.draft?'<span class="pill tg">draft</span>':""}</span></div>`).join("")||'<span class="m">no open pull requests</span>')}</div>
<div class="c"><h3>${ic("terminal")}CI/CD history &amp; failures${F&&F.ci?`<span class="sp"></span><span class="chip">${F.ci.summary.total} runs</span>`:""}</h3>${!F?'<span class="m">Load pull requests and CI runs to see history and failure analysis. Workflow definitions found locally will be listed too.</span>':(()=>{const CIF=F.ci;if(!CIF)return '<span class="m">No CI data available.</span>';const cmap={success:"ok",failure:"blocked",cancelled:"blocked",pending:"wip",skipped:"m",neutral:"m"},wf=CIF.workflows||[],cf=CIF.configured||[],an=CIF.analysis||{},rs=CIF.runs||[];return `<div class="bar2" style="margin-bottom:8px"><span class="chip">${CIF.summary.passed} passed</span><span class="chip">${CIF.summary.failed} failed</span>${CIF.summary.pending?`<span class="chip s-wip">${CIF.summary.pending} pending</span>`:""}<span class="chip">${CIF.summary.success_rate==null?"no runs":CIF.summary.success_rate+"% success"}</span>${an.flaky&&an.flaky.length?`<span class="chip s-blocked">${an.flaky.length} flaky</span>`:""}${an.repeated_failures&&an.repeated_failures.length?`<span class="chip s-blocked">${an.repeated_failures.length} streak</span>`:""}</div>
${(an.hints||[]).length?`<div class="warnb c" style="padding:8px 10px;margin-bottom:8px"><b>Failure analysis</b><ul style="margin:4px 0 0 16px;padding:0">${an.hints.map(h=>`<li>${e(h)}</li>`).join("")}</ul></div>`:""}
${an.failing_checks&&an.failing_checks.length?`<div class="lv" style="margin-bottom:8px"><b>Failing PR checks</b> ${an.failing_checks.map(c=>`<a class="chip s-blocked" href="${e(c.url||"#")}" target="_blank" rel="noopener">#${e(c.pr)} ${e(c.check)}</a>`).join(" ")}</div>`:""}
${wf.length?`<div style="margin-bottom:8px">${wf.map(w=>`<div class="fl" style="align-items:center;gap:8px;padding:5px 0"><span class="chip s-${cmap[w.last_conclusion]||"m"}">${e(w.last_conclusion)}</span><b>${e(w.name)}</b><span class="m">${w.passed}/${w.passed+w.failed} passed${w.pending?" / "+w.pending+" pending":""}${w.avg_duration_s!=null?" / avg "+w.avg_duration_s+"s":""}${w.failure_streak?` / <span class="w">${w.failure_streak} failed in a row</span>`:""}${w.flaky?' / <span class="w">flaky</span>':""}</span>${w.last_url?`<a class="m" href="${e(w.last_url)}" target="_blank" rel="noopener">open</a>`:""}</div>`).join("")}</div>`:'<span class="m">No workflow runs in the current history.</span>'}
${(an.by_branch||[]).some(b=>b.failed)?`<div class="m" style="font-size:11.5px;margin-bottom:8px">Failures by branch: ${an.by_branch.filter(b=>b.failed).map(b=>`<span class="pill">${e(b.branch)} ${b.failed}/${b.total}</span>`).join(" ")}</div>`:""}
${rs.length?`<div class="m" style="font-size:11.5px;margin-bottom:4px"><b>Recent runs</b></div><div style="max-height:210px;overflow:auto">${rs.slice(0,15).map(r=>`<div class="gr" style="grid-template-columns:auto 1fr auto"><span class="chip s-${cmap[r.conclusion]||"m"}">${e(r.conclusion)}</span><span>${r.url?`<a href="${e(r.url)}" target="_blank" rel="noopener">${e(r.workflow)}</a>`:e(r.workflow)} <span class="m">${e(r.branch)}${r.event?" / "+e(r.event):""}${r.title?" / "+e(r.title):""}</span></span><span class="m mono">${e((r.started||"").slice(0,16).replace("T"," "))}</span></div>`).join("")}</div>`:""}
${cf.length?`<details style="margin-top:8px"><summary class="m" style="cursor:pointer;font-size:11.5px">${cf.length} workflow definition${cf.length===1?"":"s"} found locally${(an.unrun_workflows||[]).length?` / not in recent runs: ${e(an.unrun_workflows.join(", "))}`:""}</summary>${cf.map(w=>`<div class="c" style="margin-top:6px;padding:8px 10px"><b>${e(w.name)}</b> <code class="m">${e(w.file)}</code>${w.triggers&&w.triggers.length?`<div class="m" style="font-size:11.5px">Triggers: ${e(w.triggers.join(", "))}</div>`:""}${w.jobs&&w.jobs.length?`<div class="m" style="font-size:11.5px">Jobs: ${w.jobs.map(e).join(", ")}</div>`:""}${w.commands&&w.commands.length?`<div class="m mono" style="font-size:11px;margin-top:3px">${w.commands.slice(0,5).map(c=>`<div>$ ${e(c)}</div>`).join("")}</div>`:""}</div>`).join("")}</details>`:""}`})()}</div></div>`},
files:()=>{const ex=C.exclude||[],fv=ui.filesView==="tree"?"tree":"treemap",parts=(ui.tmroot||"").split("/").filter(Boolean),crumbs=`<button class="gh2" data-act="tmroot" data-p="">${ic("files")}root</button>${parts.map((x,i)=>`<button class="gh2" data-act="tmroot" data-p="${e(parts.slice(0,i+1).join("/"))}">${e(x)}</button>`).join("")}`,
tree=(nd,dp,pa="")=>[...(nd.children||[])].sort((a,b2)=>(!!b2.children-!!a.children)||b2.size-a.size).slice(0,400).map(c=>{const p=(pa+"/"+c.name).replace(/^\//,"");return c.children?`<details data-k="d${e(p)}" class="tr"><summary><span class="cv">▸</span>${ic("folder","fo")}<span>${e(c.name)}</span><span class="sp"></span><span class="m mono">${hs(c.size)}</span><button class="xb" data-act="exclude" data-p="${e(p)}/" title="exclude from TrackMark" aria-label="exclude ${e(p)}">${ic("x")}</button></summary><div class="in">${dp<8?tree(c,dp+1,p):""}</div></details>`:`<div class="fl" data-k="f${e(p)}">${ic("file","","color:"+(ftype(c.name,p,c.size).c))}<span${c.agg?' class="m"':""}>${e(c.name)}</span><span class="sp"></span><span class="m mono">${hs(c.size)}</span>${c.agg?"":`<button class="xb" data-act="exclude" data-p="${e(p)}" title="exclude from TrackMark" aria-label="exclude ${e(p)}">${ic("x")}</button>`}</div>`}).join("");
return !window.FILES?'<div class="c m">Scanning project.</div>':`<div class="fbar"><div class="seg" role="group" aria-label="files view">${[["treemap","Treemap"],["tree","File tree"]].map(([v,l])=>`<button type="button" class="${fv===v?"on":""}" data-act="files-view" data-v="${v}">${l}</button>`).join("")}</div><span class="m" style="font-size:11.5px">${e(ui.tmroot||"project root")} · ${hs(FILES.size)} · ${((FILES.children||[]).length)} top-level items</span></div>
<div class="fpane">
${fv==="treemap"?`<div class="c hl"><h3>${ic("files")}Size treemap · ${hs(FILES.size)}<span class="sp"></span><select data-ui="tmc" aria-label="colour by"><option value="type"${ui.tmc==="type"?" selected":""}>colour by file type</option><option value="lang"${ui.tmc==="lang"?" selected":""}>colour by language</option><option value="dir"${ui.tmc==="dir"?" selected":""}>colour by folder</option></select><button class="gh2" data-act="rescan">${ic("refresh")}rescan</button></h3><div class="bar2">${crumbs}<span class="m" style="font-size:11px">click a folder label to zoom · click a tile to inspect</span></div><div id="tm" data-hold class="tm"></div><div class="leg" id="tmleg" data-hold></div><div class="m mono" id="tminfo" data-hold style="margin-top:6px;min-height:20px">hover a tile</div></div>`
:`<div class="c"><h3>${ic("folder")}File tree<span class="sp"></span><button class="gh2" data-act="rescan">${ic("refresh")}rescan</button></h3>${tree(FILES,0)}</div>`}
</div>
${ex.length?`<div class="c" style="margin-top:10px"><h3>Excluded from TrackMark</h3><div class="lv">${ex.map(x=>`<span class="chip">${e(x)}<button class="xb" style="opacity:1" data-act="unexclude" data-p="${e(x)}" aria-label="remove exclusion ${e(x)}">${ic("x")}</button></span>`).join("")}</div><span class="m">Hidden from the tree, treemap and map. Agents can still read these if you ask them to.</span></div>`:""}`},
map:()=>{const g=window.GRAPH,M=g&&g.meta,A=(g&&g.analysis)||{},SM=A.summary||{},mv=ui.mapView||"graph",sev=ui.mapSev||"all";
const kpis=g?`<div class="g k" style="margin-bottom:10px">
  <div class="c kpi-card hl-a"><div class="kpi-head"><span class="title">${ic("map")}Codebase Graph</span><span class="chip ok">${e(A.engine||"native")}</span></div><div class="kpi-val-row"><div><div class="kpi-num">${g.nodes.length}<small>files</small></div><div class="m" style="font-size:11px">${g.edges.length} dependency links</div></div></div><div class="kpi-foot"><span class="m">${(g.cycles||[]).length} cycles · ${(g.violations||[]).length} violations</span></div></div>
  <div class="c kpi-card hl-w"><div class="kpi-head"><span class="title">${ic("warn")}Attack Surface</span><span class="chip">${SM.entrypoints||0} entry</span></div><div class="kpi-val-row"><div><div class="kpi-num">${SM.sinks||0}<small>sinks</small></div><div class="m" style="font-size:11px">${SM.entrypoints||0} HTTP/CLI entrypoints</div></div></div><div class="kpi-foot"><span class="m">${SM.constraints||0} input constraints</span></div></div>
  <div class="c kpi-card ${(SM.findings_high||0)?"hl-b":"hl-ok"}"><div class="kpi-head"><span class="title">${ic("tickets")}Findings</span><span class="chip ${(SM.findings_high||0)?"s-blocked":"ok"}">${SM.findings_high||0} high</span></div><div class="kpi-val-row"><div><div class="kpi-num">${SM.findings||0}<small>total</small></div><div class="m" style="font-size:11px">${SM.findings_medium||0} med · ${SM.findings_low||0} low</div></div></div><div class="kpi-foot"><span class="m">${SM.broad_exceptions||0} broad/silent exceptions</span></div></div>
  <div class="c kpi-card hl-a"><div class="kpi-head"><span class="title">${ic("box")}Evidence &amp; Artifacts</span><span class="chip">${SM.snapshots||0} snaps</span></div><div class="kpi-val-row"><div><div class="kpi-num">${SM.external_evidence||0}<small>links</small></div><div class="m" style="font-size:11px">${SM.compiled_artifacts||0} compiled artifacts</div></div></div><div class="kpi-foot"><span class="m">${A.trailmark_cli?"trailmark CLI detected":(A.trailofbits_file?"imported "+A.trailofbits_file:"native static + AST")}</span></div></div>
</div>`:"";
const subnav=`<div class="sub" style="margin-bottom:10px">${[["graph","Dependency Graph"],["surface","Attack Surface & Guards"],["findings","Findings & Evidence"],["snapshots","Snapshots & Diff"]].map(([k,l])=>`<button type="button" class="${mv===k?"on":""}" data-act="map-view" data-v="${k}">${l}</button>`).join("")}<span class="sp"></span><button class="gh2 sm" data-act="maprebuild">${ic("refresh")}Rebuild analysis</button></div>`;
let h=kpis+subnav;
if(mv==="graph"){
  h+=`<div class="c hl"><h3>${ic("map")}Codebase Dependency Map${g?" · "+g.nodes.length+" files · "+g.edges.length+" links":" · loading…"}</h3>${M?`<div class="m" style="margin-bottom:8px;font-size:11.5px">Built by <b>${e(M.by)}</b> ${ago(M.generated.replace("T"," "))} in ${M.seconds}s${M.overrides?" · with agent/user overrides":""}${M.trailofbits?" · Trail of Bits enriched":""} ${window.MAPBUSY?'<span class="chip s-wip">rebuilding…</span>':""}</div>`:""}<div class="bar2"><input type="search" data-ui="mq" placeholder="find file…" value="${e(ui.mq)}" aria-label="find file"><select data-ui="mlevel" aria-label="level">${[["auto","auto level"],["dir","folders"],["file","files"]].map(([v,l])=>`<option value="${v}"${v===ui.mlevel?" selected":""}>${l}</option>`).join("")}</select><select data-ui="ml" aria-label="layout">${[["preset","precomputed"],["cose","force (≤200)"],["concentric","concentric"],["breadthfirst","tree"],["grid","grid"]].map(([v,l])=>`<option value="${v}"${v===ui.ml?" selected":""}>${l}</option>`).join("")}</select><label class="m ck"><input type="checkbox" data-ui="miso"${ui.miso?" checked":""}> isolated</label><label class="m ck"><input type="checkbox" data-ui="mlab"${ui.mlab?" checked":""}> labels</label>${ui.mfocus?`<button class="gh2" data-act="unfocus">${ic("x")}${e(ui.mfocus)}</button>`:""}<span class="sp"></span><button class="gh2" data-act="fit">${ic("search")}fit</button></div><div id="cy" data-hold class="cy"></div><div class="m mono" id="cyinfo" data-hold style="margin-top:6px">…</div></div>`;
  if(g){const fi={},fo={};g.edges.forEach(([a,b2])=>{fo[a]=(fo[a]||0)+1;fi[b2]=(fi[b2]||0)+1});const top=o=>Object.entries(o).sort((x,y)=>y[1]-x[1]).slice(0,6).map(([k,v])=>`<div class="fl" data-k="h${e(k)}"><span>${e(k)}</span><span class="sp"></span><b class="mono">${v}</b></div>`).join("")||'<span class="m">none</span>',lst=(a,f)=>a.length?a.slice(0,6).map(f).join(""):'<span class="ok">none ✓</span>';
  h+=`<div class="g two" style="margin-top:10px"><div class="c"><h3>Most imported (fan-in)</h3>${top(fi)}</div><div class="c"><h3>Imports the most (fan-out)</h3>${top(fo)}</div>
  <div class="c ${(g.cycles||[]).length?"warnb":""}"><h3>Import cycles · ${(g.cycles||[]).length}</h3>${lst(g.cycles||[],(c,i)=>`<div class="fl" data-k="cy${i}"><span>${c.length} files: ${c.slice(0,3).map(e).join(" → ")}${c.length>3?" …":""}</span></div>`)}</div>
  <div class="c ${(g.violations||[]).length?"warnb":""}"><h3>Architecture rule violations · ${(g.violations||[]).length}</h3>${lst(g.violations||[],([a,b2,w2],i)=>`<div class="fl" data-k="vi${i}"><span>${e(a)} → ${e(b2)}</span><span class="sp"></span><span class="m">${e(w2)}</span></div>`)}</div>
  <div class="c"><h3>Orphans (dead-code candidates) · ${(g.orphans||[]).length}</h3>${lst(g.orphans||[],(o,i)=>`<div class="fl" data-k="or${i}"><span>${e(o)}</span></div>`)}</div>
  <div class="c"><h3>Languages</h3>${g.langs.map(l=>`<span class="chip" style="border-color:${PAL[g.langs.indexOf(l)%PAL.length]}">${e(l)}</span> `).join("")}</div></div>`}
}else if(mv==="surface"){
  const surf=A.attack_surface||{},ep=surf.entrypoints||[],sk=surf.sinks||[],ic2=A.input_constraints||[],ex=A.exceptions||{};
  h+=`<div class="g two" style="margin-bottom:10px">
    <div class="c hl"><h3>${ic("play")}Entrypoints (${ep.length})</h3><div style="max-height:280px;overflow:auto">${ep.map(x=>`<div class="fl"><span class="chip">${e(x.kind)}</span><code class="mono">${e(x.file)}:${x.line}</code><span class="m" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(x.symbol)}</span></div>`).join("")||'<span class="m">No HTTP or CLI entrypoints detected.</span>'}</div></div>
    <div class="c hl"><h3>${ic("warn")}Execution &amp; I/O Sinks (${sk.length})</h3><div style="max-height:280px;overflow:auto">${sk.map(x=>`<div class="fl"><span class="chip ${x.severity==="high"?"s-blocked":x.severity==="medium"?"s-at-risk":"m"}">${e(x.severity)}</span><span class="chip">${e(x.kind)}</span><code class="mono">${e(x.file)}:${x.line}</code><span class="m" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(x.pattern)}</span></div>`).join("")||'<span class="ok">No sinks detected ✓</span>'}</div></div>
  </div>
  <div class="g two">
    <div class="c"><h3>Input Constraints &amp; Validation (${ic2.length})</h3><div style="max-height:260px;overflow:auto">${ic2.slice(0,60).map(x=>`<div class="fl"><span class="chip ok">${e(x.kind)}</span><code class="mono">${e(x.file)}:${x.line}</code><span class="m" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e(x.detail)}</span></div>`).join("")||'<span class="m">No explicit constraint guards matched.</span>'}</div></div>
    <div class="c"><h3>Exception Flows (${ex.total||0} try blocks · ${(ex.broad_or_silent||[]).length} broad/silent)</h3><div style="max-height:260px;overflow:auto">${(ex.broad_or_silent||[]).map(x=>`<div class="fl"><span class="chip s-at-risk">${e(x.kind)}</span><code class="mono">${e(x.file)}:${x.line}</code><span class="m">${e(x.detail)}</span></div>`).join("")||'<span class="ok">No bare or silent exception handlers ✓</span>'}</div></div>
  </div>`;
}else if(mv==="findings"){
  const fl=(A.findings||[]).filter(f=>sev==="all"||f.severity===sev),ev=A.external_evidence||[],cp=A.compiled||[];
  h+=`<div class="c hl" style="margin-bottom:10px"><h3>${ic("tickets")}Codebase &amp; Security Findings (${fl.length})<span class="sp"></span><div class="seg">${[["all","All"],["high","High"],["medium","Medium"],["low","Low"]].map(([k,l])=>`<button type="button" class="${sev===k?"on":""}" data-act="map-sev" data-v="${k}">${l}</button>`).join("")}</div></h3>
  <div style="max-height:320px;overflow:auto">${fl.map(f=>`<div class="fl" style="align-items:flex-start;padding:6px 4px"><span class="chip ${f.severity==="high"?"s-blocked":f.severity==="medium"?"s-at-risk":"m"}">${e(f.severity)}</span><code class="mono">${e(f.id)}</code><span class="chip">${e(f.category)}</span><div style="flex:1;min-width:180px"><div><b>${e(f.title)}</b></div><div class="m mono" style="font-size:11px">${e(f.detail)}</div></div><span class="chip">${e(f.source)}</span></div>`).join("")||'<span class="ok">No findings in this filter ✓</span>'}</div></div>
  <div class="g two">
    <div class="c"><h3>External Evidence Connections (${ev.length})</h3>${ev.map(x=>`<div class="fl"><span class="chip">${e(x.kind)}</span><b>${e(x.label)}</b><span class="sp"></span><span class="m mono">${e((x.links||[]).slice(0,3).join(", "))}</span></div>`).join("")||'<span class="m">Add external links or notes in <code>.tm/map.overrides.json</code> or import <code>.tm/trailofbits.json</code>.</span>'}</div>
    <div class="c"><h3>Compiled &amp; Binary Artifacts (${cp.length})</h3><div style="max-height:220px;overflow:auto">${cp.map(x=>`<div class="fl"><span class="chip mono">${e(x.ext)}</span><code class="mono" style="flex:1;overflow:hidden;text-overflow:ellipsis">${e(x.path)}</code><span class="m mono">${hs(x.size)} · ${e(x.sha256)}</span></div>`).join("")||'<span class="m">No compiled artifacts found in workspace.</span>'}</div></div>
  </div>`;
}else if(mv==="snapshots"){
  const sn=A.snapshots||[],df=A.diff;
  h+=`${df?`<div class="c hl" style="margin-bottom:10px"><h3>${ic("git")}Diff vs Previous Snapshot (${e(df.prev_at)})</h3><div class="lv"><span class="chip">files ${df.files_delta>=0?"+":""}${df.files_delta}</span><span class="chip">edges ${df.edges_delta>=0?"+":""}${df.edges_delta}</span><span class="chip">findings ${df.findings_delta>=0?"+":""}${df.findings_delta}</span><span class="chip">entrypoints ${df.entrypoints_delta>=0?"+":""}${df.entrypoints_delta}</span><span class="chip">sinks ${df.sinks_delta>=0?"+":""}${df.sinks_delta}</span></div>${(df.added_files||[]).length?`<div class="m" style="margin-top:6px"><b>Added:</b> ${df.added_files.map(x=>`<code>${e(x)}</code>`).join(" ")}</div>`:""}${(df.removed_files||[]).length?`<div class="m" style="margin-top:4px"><b>Removed:</b> ${df.removed_files.map(x=>`<code>${e(x)}</code>`).join(" ")}</div>`:""}</div>`:""}
  <div class="c"><h3>${ic("log")}Analysis Snapshots (${sn.length})</h3>${sn.map((s,i)=>`<div class="fl"><span class="chip ${i===0?"ok":"m"}">${i===0?"latest":"#"+(sn.length-i)}</span><code class="mono">${e(s.at)}</code><span class="m">${s.files} files · ${s.edges} edges · ${s.entrypoints} entrypoints · ${s.sinks} sinks · ${s.findings} findings</span></div>`).join("")||'<span class="m">No snapshots recorded yet. Click Rebuild analysis to capture one.</span>'}</div>`;
}
return h},
terminal:()=>C.terminal_mode==="off"?`<div class="c hl"><h3>${ic("terminal")}Terminal is off</h3><p class="m" style="margin:0 0 8px">Terminal sessions are off for this project. Enable interactive shells or the read-only activity stream in <b>Settings → Dashboard</b>; the change applies immediately.</p></div>`:"",
settings:()=>{const ST=window.STACK,sv=x=>`<table>${x.stacks.map(r=>`<tr data-k="sk${e(r.lang)}"><td><b>${e(r.lang)}</b></td><td class="m">${e(r.wanted||"—")}</td><td>${r.installed?e(r.installed):'<span class="m">not found</span>'}</td><td>${r.installed?(r.ok?'<span class="chip s-done">ok</span>':'<span class="chip s-at-risk">older</span>'):'<span class="chip s-blocked">missing</span>'}</td></tr>`).join("")||'<tr><td class="m">no manifest detected</td></tr>'}</table>${(x.tools&&x.tools.length)?`<div style="margin-top:8px">${x.tools.map(t=>`<span class="chip ${t.installed?"s-done":"s-at-risk"}">${e(t.name)} ${e(t.version||(t.installed?"ok":"missing"))}</span>`).join(" ")}</div>`:''}`,tmc=C.tm,
cheat=(c,dsc)=>`<div class="cheat"><code>${e(c)}</code><button class="gh2" data-copy="${e(c)}" aria-label="copy command">${ic("copy")}</button><div class="d">${dsc}</div></div>`,
th=window.THEMEEFF||ui.theme,
body={profile:()=>`<div class="c hl"><h3>${ic("settings")}Project profile</h3>${pform(false)}</div><div class="c"><h3>Detected stack<span class="sp"></span><button class="gh2" data-act="rescan-stack">${ic("refresh")}re-detect</button></h3>${ST?sv(ST):'<span class="m">detecting…</span>'}</div>`,
appearance:()=>`<div class="c hl"><h3>${ic("settings")}Theme</h3><div class="seg" role="group" aria-label="theme">${["light","dark","auto"].map(x=>`<button data-act="theme" data-v="${x}" class="${x===ui.theme?"on":""}">${x}</button>`).join("")}</div><p class="m" style="margin:8px 0 0">Press <code>t</code> anywhere to cycle. <b>auto</b> follows your system.</p></div>
<div class="c"><h3>Accent colour</h3><div class="sw" role="group" aria-label="accent colour">${ACC.map((a,i)=>`<button data-act="accent" data-v="${i}" class="${i===(+ui.accent||0)?"on":""}" style="background:${a[th==="dark"?2:1]}" title="${a[0]}" aria-label="${a[0]}"></button>`).join("")}</div><p class="m" style="margin:8px 0 0">${ACC[+ui.accent||0][0]} — used for highlights, charts, the heatmap and the map. Sober pastels, tuned for both themes.</p></div>`,
scope:()=>{const ex=C.exclude||[],top=(window.FILES&&FILES.children)||[],tot=(window.FILES&&FILES.size)||1;return`<div class="c hl"><h3>${ic("folder")}What belongs to the project?</h3><p class="m" style="margin:0 0 8px">Exclude your own utilities, scratch folders, prompt libraries or generated output. Excluded paths disappear from the tree, treemap, dependency map, scans and hotspots — which keeps the dashboard light. <b>Agents can still read them whenever you tell them to.</b></p>
<label data-k="lbl-cfg-exclude">Exclusion patterns — one per line (folder, file, or glob like <code>*.log</code>)<textarea data-k="cfg-exclude" data-cfg="exclude" rows="4" placeholder="prompts/&#10;scratch/&#10;*.log">${e(ex.join("\n"))}</textarea></label><div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px"><span class="m" id="saved" data-hold></span><button class="gh2" data-act="discard-scope">Discard</button><button class="pri" data-act="save">Save exclusions</button></div></div>
<div class="c"><h3>Top-level folders &amp; files</h3>${top.length?[...top].sort((a,b2)=>b2.size-a.size).slice(0,40).map(c=>{const p=c.name+(c.children?"/":""),x=ex.some(y=>y.replace(/\/$/,"")===c.name);return`<div class="fl" data-k="sc${e(c.name)}" style="padding:4px 6px">${ic(c.children?"folder":"file","",c.children?"color:var(--w)":"")}<span style="min-width:180px">${e(c.name)}</span><span class="bar" style="flex:1;height:6px"><i class="bg-a" style="width:${100*c.size/tot}%"></i></span><span class="m mono" style="min-width:70px;text-align:right">${hs(c.size)}</span><button class="gh2" data-act="${x?"unexclude":"exclude"}" data-p="${e(x?c.name+(c.children?"/":""):p)}">${x?"include":"exclude"}</button></div>`}).join(""):'<span class="m">scanning…</span>'}</div>`},
dashboard:()=>`<div class="c hl" data-k="cfg-dash-box"><h3>${ic("settings")}Dashboard</h3><div class="g two"><label data-k="lbl-cfg-gd">Commit window (days)<input data-k="cfg-git_days" type="number" data-cfg="git_days" value="${C.git_days}"></label><label data-k="lbl-cfg-pl">Plan file<input data-k="cfg-plan" value="${e(C.plan)}" disabled></label><label data-k="lbl-cfg-tm">Max terminal sessions<input data-k="cfg-term_max" type="number" min="1" max="12" data-cfg="term_max" value="${C.term_max}"></label><label data-k="lbl-cfg-ti">Terminal idle timeout (min)<input data-k="cfg-term_idle_min" type="number" min="1" data-cfg="term_idle_min" value="${C.term_idle_min}"></label>
<label data-k="lbl-cfg-prec">Task precision<select data-k="cfg-precision" data-cfg="precision">${[["concise","concise"],["standard","standard"],["detailed","detailed"]].map(([v,l])=>`<option value="${v}"${(C.precision||"standard")===v?" selected":""}>${l}</option>`).join("")}</select></label>
<label data-k="lbl-cfg-prog">Progress gate<select data-k="cfg-progress" data-cfg="progress">${[["evidence","evidence-backed"],["strict","strict verification"],["lightweight","lightweight"]].map(([v,l])=>`<option value="${v}"${(C.progress||"evidence")===v?" selected":""}>${l}</option>`).join("")}</select></label>
<label data-k="lbl-cfg-wh">Work hours / day<input data-k="cfg-work_hours" type="number" min="1" max="24" data-cfg="work_hours" value="${C.work_hours||6}"></label>
<label data-k="lbl-cfg-sc">Task scopes (comma-separated)<input data-k="cfg-scopes" data-cfg="scopes" value="${e((C.scopes||[]).join(", "))}" placeholder="feature, security, tests, perf, docs"></label>
<label data-k="lbl-cfg-rl" style="grid-column:1/-1">Architecture rules — JSON list, checked by <code>doctor</code> and shown on the map<textarea data-k="cfg-rules" data-cfg="rules" rows="2" placeholder='[{"from":"ui/*","to":"db/*","why":"UI must not touch the DB"}]'>${e(JSON.stringify(C.rules||[]))}</textarea></label><label data-k="lbl-cfg-tmode">Terminal<select data-k="cfg-terminal_mode" data-cfg="terminal_mode"><option value="rw"${(C.terminal_mode||"rw")==="rw"?" selected":""}>interactive shell + activity log</option><option value="ro"${C.terminal_mode==="ro"?" selected":""}>read-only activity log</option><option value="off"${C.terminal_mode==="off"?" selected":""}>off</option></select></label></div><div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px"><span class="m" id="saved" data-hold></span><button class="gh2" data-act="discard-cfg">Discard</button><button class="pri" data-act="save">Save</button></div></div>
<div class="c" style="margin-top:10px"><h3>${ic("play")}Direct Startup Launcher</h3><p class="m" style="margin:0 0 8px;font-size:11.5px">Launch or attach to this project's dashboard directly without searching <code>.tm/</code> files.</p>${cheat(tmc+" open","open or start this project dashboard")}${cheat("tm open "+e(S.name),"launch by registered project name")}</div>
<div class="c" style="border:1px solid color-mix(in srgb,var(--b) 35%,var(--l));border-left:3px solid var(--b);margin-top:14px"><h3 style="color:var(--b);margin:0 0 6px">${ic("warn")}Danger Zone</h3><div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px"><div><div style="font-weight:600;color:var(--t)">Delete Project Dashboard</div><div class="m" style="font-size:11.5px;margin-top:2px">Permanently remove the <code>.tm</code> dashboard directory and unregister <b>${e(S.name)}</b> from the Projects Hub. Your codebase and git history remain intact.</div></div><button type="button" class="gh2" style="color:var(--b);border-color:color-mix(in srgb,var(--b) 45%,var(--l));white-space:nowrap" data-act="delete-dashboard">${ic("x")}Delete Dashboard</button></div></div>`,
commits:()=>{const cr=C.commit_rules||{},en=cr.enabled!==false,mods=cr.modules||["past_tense","no_process","specific","length","surface","body"],hk=(S.hooks||{}).commit_msg||false;
const allMods=[["past_tense","Past-tense subject","Subject starts with a past-tense verb; default merge/revert wording rejected."],["no_process","No process vocabulary","Rejects words like plan, task, phase, agent, ticket and vague filler."],["specific","Specific subject","At least 12 characters and three words."],["length","Subject length limit","Subject must stay within max_subject characters."],["surface","Clean subject surface","Capital first letter, no trailing period, no feat:/fix: prefix, no emoji."],["body","Body formatting","Blank line before body, 72-char wrap, past-tense bullets."]];
return `<div class="c hl"><h3>${ic("git")}Modular Commit Rules</h3><p class="m" style="margin:0 0 10px;font-size:11.5px">Configure commit-message validation shared across <code>tm commit-check</code>, the git hook, and dashboard commits.</p>
<div class="g two"><label class="m ck"><input type="checkbox" id="cr-enabled"${en?" checked":""}> Enable commit message rules</label><label>Max subject length<input type="number" id="cr-max" min="30" max="160" value="${cr.max_subject||72}"></label></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:10px">${allMods.map(([id,lbl,dsc])=>`<label class="c" style="padding:8px 10px;margin:0;cursor:pointer;display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-crmod="${id}"${mods.includes(id)?" checked":""}><div><b>${e(lbl)}</b><div class="m" style="font-size:11px">${e(dsc)}</div></div></label>`).join("")}</div>
<label style="margin-top:10px;display:block">Additional banned words (comma-separated)<input type="text" id="cr-banned" value="${e((cr.banned||[]).join(", "))}" placeholder="internal, secret, wip"></label>
<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:12px"><span class="m" id="cr-saved" data-hold></span><button type="button" class="pri" data-act="save-commits">Save commit rules</button></div></div>
<div class="c"><h3>${ic("check")}Git commit-msg Hook</h3><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span class="chip ${hk?"ok":"m"}">${hk?"installed":"not installed"}</span><span class="m" style="flex:1">Enforces active commit rules automatically on <code>git commit</code>.</span>${hk?`<button type="button" class="gh2" data-act="hook-off">Remove hook</button>`:`<button type="button" class="pri" data-act="hook-on">Install hook</button>`}</div></div>`},
agents:()=>{const CAT=S.agentCatalog||{agents:[],departments:[]},DP=CAT.departments||[],AG=CAT.agents||[],use=S.agents||{},sc={active:"ok",paused:"w",retired:"m"},av=C.agent_voice||{tone:"direct",voice:"concise",personality:"pragmatic"};
return `<div class="c hl"><h3>${ic("settings")}Agent Tone, Voice &amp; Personality</h3><div class="g two" style="grid-template-columns:repeat(3,minmax(0,1fr))"><label>Tone<select id="av-tone">${[["direct","direct"],["analytical","analytical"],["collaborative","collaborative"],["formal","formal"]].map(([v,l])=>`<option value="${v}"${av.tone===v?" selected":""}>${l}</option>`).join("")}</select></label><label>Voice<select id="av-voice">${[["concise","concise"],["detailed","detailed"],["teaching","teaching"]].map(([v,l])=>`<option value="${v}"${av.voice===v?" selected":""}>${l}</option>`).join("")}</select></label><label>Personality<select id="av-personality">${[["pragmatic","pragmatic"],["rigorous","rigorous"],["skeptical","skeptical"],["creative","creative"]].map(([v,l])=>`<option value="${v}"${av.personality===v?" selected":""}>${l}</option>`).join("")}</select></label></div><div style="display:flex;justify-content:flex-end;margin-top:10px"><button type="button" class="pri" data-act="save-voice">Save voice &amp; tone</button></div></div>
<div class="c hl"><h3>${ic("projects")}Agent catalog<span class="sp"></span><button class="gh2" data-act="dept-add">${ic("plus")}Department</button><button class="pri" data-act="agent-add">${ic("plus")}Agent identity</button></h3>
<p class="m" style="margin:0 0 10px;font-size:11.5px">Configurable fictional identities grouped by department. Only work context is stored — name, role, department, status, focus and notes; gender metadata is never collected or inferred. Use an identity id with <code>tm ... --agent &lt;id&gt;</code>.</p>
<div class="bar2" style="margin-bottom:8px"><span class="chip">${AG.length} agents</span><span class="chip">${DP.length} departments</span><span class="sp"></span><button class="gh2 sm" data-act="agents-reset">${ic("refresh")}Reset defaults</button></div>
<div class="g two" style="gap:10px">${DP.map(d=>{const n=AG.filter(a=>a.department===d.id).length;return `<div class="c" style="padding:10px 12px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b>${e(d.name)}</b><code>${e(d.id)}</code><span class="chip">${n} agent${n===1?"":"s"}</span><span class="sp"></span><button class="gh2 sm" data-act="dept-edit" data-id="${e(d.id)}">Edit</button><button class="gh2 sm" data-act="dept-del" data-id="${e(d.id)}" aria-label="remove department ${e(d.name)}">${ic("x")}</button></div><div class="m" style="font-size:11.5px;margin-top:3px">${e(d.description)||"No description yet."}</div></div>`}).join("")||'<span class="m">No departments yet.</span>'}</div></div>
<div class="c"><h3>${ic("cpu")}Identities<span class="sp"></span><span class="m" style="font-size:11px;font-weight:400">${AG.length} configured</span></h3>
${AG.length?AG.map(a=>{const dn=(DP.find(d=>d.id===a.department)||{}).name||a.department||"Unassigned",n=use[a.id]||use[a.name]||a.usage||0;return `<div class="fl" style="align-items:flex-start;gap:10px;padding:8px 4px"><div style="min-width:170px"><b>${e(a.name)}</b> <span class="m mono" style="font-size:11px">${e(a.id)}</span><div class="m" style="font-size:11.5px">${e(a.role)} · ${e(dn)}</div></div><div style="flex:1;min-width:180px"><div style="font-size:12px">${e(a.focus)||'<span class="m">No focus noted.</span>'}</div>${a.notes?`<div class="m" style="font-size:11.5px;margin-top:2px">${e(a.notes)}</div>`:""}</div><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="chip ${sc[a.status]||"m"}">${e(a.status)}</span><span class="chip" title="log entries by this identity">${n} log${n===1?"":"s"}</span><button class="gh2 sm" data-copy="tm set P1.02 '~' --agent ${e(a.id)}" title="copy a command using this identity">${ic("copy")}</button><button class="gh2 sm" data-act="agent-edit" data-id="${e(a.id)}">Edit</button><button class="gh2 sm" data-act="agent-del" data-id="${e(a.id)}" aria-label="remove identity ${e(a.name)}">${ic("x")}</button></div></div>`}).join(""):'<span class="m">No identities configured — add one or reset defaults.</span>'}</div>`},
help:()=>`<div class="c hl"><h3>${ic("settings")}Keyboard</h3>${[["Ctrl K","command palette"],["1 – 9","switch tab"],["/","focus search"],["t","cycle theme"]].map(([k,x])=>`<div class="kb"><code>${k}</code><span class="m">${x}</span></div>`).join("")}</div>
<div class="c"><h3>Agent cheat-sheet</h3>${cheat(tmc+" context --since-handoff --budget","token-lean session primer with measured token budget")}${cheat(tmc+" next 3","ready tasks (dependencies met)")}${cheat(tmc+" claim ID --agent NAME --ttl 2h","claim a task lease so parallel agents don't collide")}${cheat(tmc+" set ID '~' --agent NAME --note \"plan\"","start a task")}${cheat(tmc+" set ID x --run --files a.py --agent NAME","finish: runs tests, writes SHA-256 evidence receipt")}${cheat(tmc+" add P1 \"Verb + artifact + check\" --after P1.01 --est 2h","new task (origin: agent)")}${cheat(tmc+" ticket add \"Issue\" --priority P1 --category security","open a triage ticket (bug/error/security/perf/ops)")}${cheat(tmc+" log --level warn --detail @.tm/docs/LOG_ENTRY.md \"note\"","log with level and expandable detail")}${cheat(tmc+" ingest","turn the filled .tm/docs templates into plan data")}${cheat(tmc+" archive","archive completed phases out of PLAN.md")}${cheat(tmc+" check --strict","CI gate: sync + lint + fresh evidence verification")}${cheat(tmc+" export --json","export full state JSON (api_version 1.0)")}${cheat(tmc+" doctor","verify the whole setup")}</div>
<div class="c"><h3>How TrackMark labels things</h3><div class="kb"><code>P1</code><span class="m">phase ID · <code>P1.02</code> task ID · <code>L-0042</code> log ID — permanent, never reused</span></div><div class="lv" style="margin-top:6px">${OR.map(k=>`<span class="chip o-${k}">${k}</span>`).join("")}<span class="m">origin: <b>initial</b> from the template · <b>user</b> added in the dashboard · <b>agent</b> added by an AI/CLI · <b>import</b> created by ingest/seed from documents</span></div><div class="lv" style="margin-top:8px">${["info","ok","warn","error"].map(k=>`<span class="chip s-${k}">${ic(lvI[k])}${k}</span>`).join("")}<span class="m">log levels</span></div></div>`}[ui.ss]();
return`<div class="sub">${[["profile","Profile & stack"],["appearance","Appearance"],["scope","Scope & exclusions"],["commits","Commit rules"],["dashboard","Dashboard"],["agents","Agents & departments"],["help","Shortcuts & tips"]].map(([k,l])=>`<button data-ss="${k}" class="${k===ui.ss?"on":""}">${l}</button>`).join("")}</div>${body}`}};
const ORDER=["overview","tasks","tickets","plan","dev","git","map","settings"];window.TABS=ORDER;
const isHub=ui.tab==="projects",pjs=window.PROJECTS||[],showPjs=pjs.slice(0,5),remPjs=pjs.length-showPjs.length;
const hdr=isHub?`<header><div class="brand-box"><span class="tm-brand" data-act="hub" title="Projects Hub">${LOGO(22,20)}<span>track<b style="color:var(--a)">mark</b></span></span><span class="brand-sep">/</span><span class="proj-hub-tag">Projects Hub</span></div><button class="chip live-chip" data-act="toggle-clock" title="Click to toggle: Live Clock (HH:MM:SS) ↔ Sync Age" aria-label="clock mode"><span class="dot${ui.live?" on":""}"></span><span id="hdr-clock-txt">${hdrClockTxt()}</span></button><span class="sp"></span><button class="gh2" data-act="pal" aria-label="open command palette">${ic("search")}Ctrl K</button></header>`
:`<header><div class="brand-box"><span class="tm-brand" data-act="hub" title="Projects Hub">${LOGO(22,20)}<span>track<b style="color:var(--a)">mark</b></span></span><span class="brand-sep">/</span><div class="proj-select-wrap"><button class="proj-btn" data-act="toggle-proj" title="Switch project or view all"><b>${e(S.name)}</b> <span class="m">▾</span></button><div class="proj-pop ${ui.projMenu?'':'hide'}"><div class="proj-pop-head">Projects (${pjs.length})</div><div class="proj-pop-list">${showPjs.map(p=>`<div class="proj-pop-item ${p.path===S.path||p.is_current?'cur':''}" data-switch="${e(p.path)}"><div style="display:flex;align-items:center;justify-content:space-between;width:100%"><b>${e(p.name)}</b>${p.running&&p.port?`<span class="chip ok" style="font-size:9.5px;padding:0 5px">:${p.port}</span>`:''}</div><span>${e(p.path)}</span></div>`).join("")}</div><div class="proj-pop-foot" style="display:flex;gap:6px"><button class="gh2 sm" data-act="hub" style="flex:1;justify-content:center">${ic("projects")}All Projects${remPjs>0?` (${pjs.length})`:''}</button><button class="gh2 sm" data-act="delete-dashboard" title="Delete current project dashboard" style="color:var(--b);border-color:color-mix(in srgb,var(--b) 30%,var(--l))">${ic("x")}</button></div></div></div></div>${G.ok?`<span class="chip">${ic("git")}${e(G.branch)}${G.dirty?" *":""}</span>`:""}<button class="chip live-chip" data-act="toggle-clock" title="Click to toggle: Live Clock (HH:MM:SS) ↔ Sync Age" aria-label="clock mode"><span class="dot${ui.live?" on":""}"></span><span id="hdr-clock-txt">${hdrClockTxt()}</span></button><span class="sp"></span><button class="gh2" data-act="hub" title="All Projects Hub">${ic("projects")}Projects</button><button class="gh2" data-act="pal" aria-label="open command palette">${ic("search")}Ctrl K</button></header>`;
const nav=isHub?'':`<nav role="tablist">${ORDER.map((k,i)=>`<button role="tab" aria-selected="${k===ui.tab}" data-tab="${k}" title="key ${i+1}" class="${k===ui.tab?"on":""}">${ic(k)}${k==="map"?"codebase":k}${k==="tasks"&&w?`<small class="w">${w}</small>`:k==="overview"&&b?`<small class="b">${b}</small>`:k==="tickets"&&tk_breached?`<small class="b">${tk_breached} breached</small>`:k==="tickets"&&tk_open?`<small class="w">${tk_open}</small>`:k==="log"&&lc.error?`<small class="b">${lc.error}</small>`:""}</button>`).join("")}</nav>`;
const dock=`<footer class="dock" id="dock" role="status" aria-label="Status dock"><span class="dock-panels">${[["terminal","Terminal"],["logs","Logs"],["files","Files"]].map(([k,l])=>`<button class="dock-b dock-p${ui.panel===k?" on":""}" data-act="panel" data-panel="${k}" aria-pressed="${ui.panel===k}">${ic(k)}${l}</button>`).join("")}</span><span class="dock-i" title="Estimated tokens in the loaded dashboard state">${ic("log")}<b id="dock-tok">~${fmtTok(stateTok())}</b> tok state</span><span class="dock-i" id="dock-res" title="Server process, host and browser resource indicators">${resTxt()}</span><span class="sp"></span><button class="dock-b" data-act="dock-calendar" title="Open calendar">${ic("plan")}<span id="dock-date">${dateStr()}</span></button><button class="dock-b" data-act="toggle-clock" title="Toggle live clock / sync age"><span class="dot${ui.live?" on":""}"></span><span id="dock-clock">${hdrClockTxt()}</span></button></footer>`;
TABS_VIEW=tabs;
return`${hdr}${S.snap?`<div class="c warn" role="status">${ic("log")}Viewing the plan as of <b>${e(S.snap.h)}</b> · ${e(S.snap.d.slice(0,10))} — ${e(S.snap.s)} <button class="gh2" data-act="snap-off">back to now</button></div>`:""}${S.warn.length?`<div class="c warn" role="alert">${S.warn.map(e).join("<br>")}</div>`:""}${nav}${(tabs[ui.tab]||tabs.overview)()}${dock}`};

const $=s=>document.querySelector(s),TOKEN=(document.querySelector("meta[name=tm-token]")||{}).content||"",TERMINAL_TOKEN=(document.querySelector("meta[name=tm-terminal-token]")||{}).content||"";
const e=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),cd=s=>e(s).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>");
const hs=n=>n>1e9?(n/1e9).toFixed(1)+" GB":n>1e6?(n/1e6).toFixed(1)+" MB":n>1e3?(n/1e3).toFixed(1)+" KB":n+" B",extOf=n=>(n.includes(".")?n.split(".").pop():n).toLowerCase(),fmt=ms=>ms>=1000?(ms/1000).toFixed(1)+"s":(ms||0)+"ms";
const ts=x=>x?new Date(x.length>10?x.replace(" ","T"):x+"T00:00"):null,
ago=(x,short=false)=>{const d=ts(x);if(!d||isNaN(d))return"";const m=(Date.now()-d)/6e4;if(short){if(m<1)return Math.max(1,Math.round((Date.now()-d)/1000))+"s ago";if(m<60)return Math.round(m)+"m ago";if(m<1440)return Math.round(m/60)+"h ago";return Math.round(m/1440)+"d ago"}return m<1?"just now":m<60?Math.round(m)+"m ago":m<1440?Math.round(m/60)+"h ago":Math.round(m/1440)+"d ago"},
liveElapsed=x=>{const d=ts(x);if(!d||isNaN(d))return"";const s=Math.max(0,Math.floor((Date.now()-d.getTime())/1000));if(s<60)return s+"s";const m=Math.floor(s/60),sec=s%60;if(m<60)return m+"m "+sec+"s";const h=Math.floor(m/60),remM=m%60;if(h<24)return h+"h "+remM+"m";const days=Math.floor(h/24),remH=h%24;return days+"d "+remH+"h"},
dur=(a,b)=>{const x=ts(a),y=ts(b);if(!x||!y)return"";const m=Math.max(0,(y-x)/6e4);return m<60?Math.round(m)+"m":m<1440?(m/60).toFixed(1)+"h":(m/1440).toFixed(1)+"d"},ymd=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
const curTimeStr=()=>{const n=new Date();return String(n.getHours()).padStart(2,"0")+":"+String(n.getMinutes()).padStart(2,"0")+":"+String(n.getSeconds()).padStart(2,"0")};
const hdrClockTxt=()=>{
  const isSync=(ui.clockMode==="sync"),prefix=ui.live?"live":"offline";
  if(isSync){if(!S||!S.updated)return prefix;return prefix+" \u00b7 synced "+ago(S.updated,true)}
  return prefix+" \u00b7 "+curTimeStr();
};
const dateStr=()=>{const n=new Date(),dow=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],mon=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];return dow[n.getDay()]+" "+mon[n.getMonth()]+" "+n.getDate()+" "+n.getFullYear()};
const fmtTok=n=>n>=1e6?(n/1e6).toFixed(1)+"M":n>=1000?(n/1000).toFixed(1)+"k":String(n||0);
const stateTok=()=>{try{return Math.ceil(JSON.stringify(S||{}).length/4)}catch(e){return 0}};
const heapMb=()=>{try{const m=performance.memory;return m&&m.usedJSHeapSize?Math.round(m.usedJSHeapSize/1048576):null}catch(e){return null}};
function resTxt(){const r=window.RES||{},p=[];if(r.memory_mb!=null)p.push("RAM "+r.memory_mb+" MB");if(r.cpu_pct!=null)p.push("CPU "+r.cpu_pct+"%");if(r.threads!=null)p.push(r.threads+" thr");if(r.disk_free_gb!=null)p.push("disk "+r.disk_free_gb+" GB");const h=heapMb();if(h!=null)p.push("JS "+h+" MB");return p.length?e(p.join(" \u00b7 ")):'<span class="m">resources \u2026</span>'}
function tickRealtime(){
  const hTxt=$("#hdr-clock-txt");if(hTxt)hTxt.textContent=hdrClockTxt();
  const dClk=$("#dock-clock");if(dClk)dClk.textContent=hdrClockTxt();
  const dDate=$("#dock-date");if(dDate)dDate.textContent=dateStr();
  document.querySelectorAll("[data-live-elapsed]").forEach(el=>{const t=el.dataset.liveElapsed;if(t)el.textContent=liveElapsed(t)});
  document.querySelectorAll("[data-live-ago]").forEach(el=>{const t=el.dataset.liveAgo;if(t)el.textContent=(el.dataset.livePrefix||"")+ago(t)});
  document.querySelectorAll("[data-live-cmd]").forEach(el=>{const cmd=el.dataset.liveCmd,r=window.RUNS&&window.RUNS[cmd];if(r&&r.state==="running"&&r.start)el.textContent=fmt(Date.now()-r.start)});
}
if(window.__liveTicker)clearInterval(window.__liveTicker);
window.__liveTicker=setInterval(tickRealtime,1000);
const LOGO=(w=20,h=18)=>`<img class="logo-svg" src="/assets/trackmark_logo.svg" width="${w}" height="${h}" alt="" style="object-fit:contain;vertical-align:-3px;margin-right:6px;flex:none;display:inline-block">`;
const PAL=["#6a6fd8","#2f9a8f","#d9715f","#c08a3e","#3f8fc9","#cc6a8e","#8a9a3f","#9c71c4","#5f9a6e","#6b7a99"];
const ACC=[["TrackMark","#183a32","#4db697"],["Periwinkle","#6a6fd8","#a5a8ff"],["Sky","#3f8fc9","#8cc4f0"],["Teal","#2f9a8f","#7fd6cb"],["Sage","#5f9a6e","#a3d4ae"],["Olive","#8a9a3f","#c9d67f"],["Sand","#c08a3e","#e9c58a"],["Coral","#d9715f","#f4aa9c"],["Rose","#cc6a8e","#f0a8c1"],["Mauve","#9c71c4","#c9aaea"],["Slate","#6b7a99","#a9b5cf"]];
const LC={py:"#3572A5",js:"#d6a800",mjs:"#d6a800",ts:"#3178c6",tsx:"#3178c6",go:"#00ADD8",rs:"#c4743c",java:"#b07219",kt:"#A97BFF",swift:"#F05138",ex:"#6e4a7e",exs:"#6e4a7e",erl:"#B83998",lua:"#3b3b98",zig:"#ec915c",odin:"#60AFFE",c:"#6b6b6b",h:"#6b6b6b",cpp:"#f34b7d",hpp:"#f34b7d",sh:"#4eaa25",ps1:"#2671be",sql:"#e38c00",json:"#a1a1a1",toml:"#9c4221",yml:"#cb171e",yaml:"#cb171e",html:"#e34c26",css:"#563d7c",md:"#4a6fa5",asm:"#8a6a2a",dockerfile:"#2496ed"};
const CAT={code:["#6a6fd8","Code"],markup:["#4a8fc7","Docs & markup"],config:["#2f9a8f","Config"],data:["#9c71c4","Data"],media:["#cc6a8e","Media & fonts"],binary:["#a0845a","Binaries & archives"],lock:["#7f8aa3","Lockfiles"],test:["#5f9a6e","Tests"],other:["#9aa0b4","Other"]};
const EXT={code:"py js mjs cjs ts tsx jsx go rs java kt kts swift ex exs erl hrl lua zig odin c h cpp cc hpp cs rb php sh bash ps1 sql asm s nim dart vue svelte".split(" "),markup:"md markdown rst txt html htm css scss adoc tex".split(" "),config:"json toml yaml yml ini cfg conf env xml gradle properties dockerfile".split(" "),data:"csv tsv parquet db sqlite ndjson jsonl log dat".split(" "),media:"png jpg jpeg gif svg webp ico mp3 mp4 wav woff woff2 ttf otf".split(" "),binary:"exe dll so dylib bin zip tar gz tgz 7z jar class wasm pdf rlib".split(" ")};
function ftype(name,path,size){const x=extOf(name),lo=name.toLowerCase();let k="other";if(/(^|[-.])lock(\.|$)|^go\.sum$|^package-lock/.test(lo))k="lock";else if(/(^|[\/_.-])(tests?|spec|__tests__)([\/_.-]|$)|_test\.|\.test\.|\.spec\.|^test_/.test((path||"").toLowerCase()))k="test";else for(const c in EXT)if(EXT[c].includes(x)){k=c;break}
if((k==="config"&&x==="json"&&size>150000)||(k==="markup"&&x==="txt"&&size>400000))k="data";return{k,c:CAT[k][0]}}
const CT={feat:["sparkle","var(--ok)"],fix:["bug","var(--b)"],docs:["book","var(--a)"],refactor:["shuffle","var(--w)"],test:["flask","#2f9a8f"],chore:["gear","var(--m)"],merge:["merge","#9c71c4"],task:["tasks","var(--a)"],other:["dot","var(--m)"]};
function ct(s){let k="other";if(/^Merge\b/.test(s))k="merge";else{const m=s.match(/^(\w+)(\(.+?\))?!?:/);if(m){const t=m[1].toLowerCase();k=/^(feat|feature|add)$/.test(t)?"feat":/^(fix|bugfix|hotfix)$/.test(t)?"fix":/^docs?$/.test(t)?"docs":/^(refactor|perf|style)$/.test(t)?"refactor":/^tests?$/.test(t)?"test":/^(chore|build|ci|deps|revert)$/.test(t)?"chore":/^[A-Z][\w-]*\.\d+$/.test(m[1])?"task":"other"}}return{k,i:CT[k][0],c:CT[k][1]}}
const IC={docs:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',dev:'<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',cpu:'<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',box:'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',tickets:'<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',projects:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',overview:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',tasks:'<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',plan:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',log:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',git:'<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',files:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',map:'<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v4M12 11l-6 6M12 11l6 6"/>',terminal:'<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',settings:'<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
ok:'<path d="M20 6 9 17l-5-5"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',play:'<polygon points="6 3 20 12 6 21 6 3"/>',plus:'<path d="M12 5v14M5 12h14"/>',refresh:'<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M8 16H3v5"/>',copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',warn:'<path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',err:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
sparkle:'<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',bug:'<path d="M8 2l1.9 1.9M16 2l-1.9 1.9M9 7.1V6a3 3 0 0 1 6 0v1.1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6Z"/><path d="M12 20v-9M6.5 13H2M17.5 13H22"/>',book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',shuffle:'<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',flask:'<path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V2M8.5 2h7"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',merge:'<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',dot:'<circle cx="12" cy="12" r="3"/>'};
const ic=(n,c="",st="")=>`<svg class="ic ${c}" viewBox="0 0 24 24"${st?` style="${st}"`:""}>${IC[n]||""}</svg>`;
function md(t){if(!t)return"";const L=String(t).replace(/<!--[\s\S]*?-->/g,"").split("\n");let h="",i=0;
while(i<L.length){const l=L[i];if(/^```/.test(l)){const c=[];i++;while(i<L.length&&!/^```/.test(L[i]))c.push(L[i++]);i++;h+=`<pre class="mdp">${e(c.join("\n"))}</pre>`;continue}
if(/^\s*\|.*\|\s*$/.test(l)&&/^\s*\|[\s:|-]+\|\s*$/.test(L[i+1]||"")){const rows=[];while(i<L.length&&/^\s*\|/.test(L[i]))rows.push(L[i++].trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim()));h+=`<table class="mdt"><tr>${rows[0].map(x=>`<th>${cd(x)}</th>`).join("")}</tr>${rows.slice(2).map(r=>`<tr>${r.map(x=>`<td>${cd(x)}</td>`).join("")}</tr>`).join("")}</table>`;continue}
let m;if(m=l.match(/^(#{1,4})\s+(.*)/)){h+=`<h${m[1].length+2}>${cd(m[2])}</h${m[1].length+2}>`;i++;continue}
if(/^\s*([-*+]|\d+\.)\s+/.test(l)){const ol=/^\s*\d+\./.test(l),it=[];while(i<L.length&&/^\s*([-*+]|\d+\.)\s+/.test(L[i]))it.push(L[i++].replace(/^\s*([-*+]|\d+\.)\s+/,""));h+=`<${ol?"ol":"ul"}>${it.map(x=>{const c=x.match(/^\[([ xX])\]\s+(.*)/);return`<li>${c?`<span class="cb ${c[1]===" "?"":"on"}">${c[1]===" "?"○":"●"}</span> ${cd(c[2])}`:cd(x)}</li>`}).join("")}</${ol?"ol":"ul"}>`;continue}
if(/^>\s?/.test(l)){const q=[];while(i<L.length&&/^>\s?/.test(L[i]))q.push(L[i++].replace(/^>\s?/,""));h+=`<blockquote>${cd(q.join(" "))}</blockquote>`;continue}
if(!l.trim()){i++;continue}const p=[];while(i<L.length&&L[i].trim()&&!/^(#{1,4}\s|```|\s*([-*+]|\d+\.)\s|>|\s*\|)/.test(L[i]))p.push(L[i++]);if(!p.length)p.push(L[i++]);h+=`<p>${cd(p.join(" "))}</p>`}return h}
window.RUNS={};window.LOGD={};window.LX=new Set();window.THEMEEFF="light";let LASTP="",LASTG="",LASTD="",SNAP=null,S=null,TABS_VIEW=null,ui={tab:"overview",logView:"logs",panel:"",panelH:320,filesView:"treemap",ticketView:"tickets",clockMode:"local",pq:"",projMenu:false,q:"",f:"all",hide:false,theme:"light",accent:0,live:false,sort:"id",fo:"",la:"",ll:"",lq:"",mq:"",ml:"preset",miso:false,mlab:true,mlevel:"auto",mfocus:"",mapView:"graph",mapSev:"all",tmc:"type",tmroot:"",ss:"profile",cm:"",nb:"",ntag:"",bs:"",nt:"",ne:"",na:"",pi:"",pt:"",px:"",pe:"",addph:"",addat:"",addphase:false,hr:"52",doc:"",tq:"",tf:"all",tp:"all",triageGroup:"all",ticketSel:"",addticket:false,nt_title:"",nt_prio:"P2",nt_sla:"",nt_task:"",nt_desc:"",nt_scope:"",nt_rationale:"",nt_reporter:"",nt_repro:"",depq:"",depCat:"all",depType:"all",devCmd:"",devRunSel:"",docRaw:false};
try{Object.assign(ui,JSON.parse(localStorage.getItem("tm-ui")||"{}"),{live:false})}catch(x){};if(["log","files","terminal"].includes(ui.tab)){ui.panel=ui.tab==="log"?"logs":ui.tab;ui.tab="overview"}window.ui=ui;
const getProjSlug=()=>{
  try {
    const params = new URLSearchParams(location.search);
    const qp = params.get("p") || params.get("project");
    if (qp) return qp.trim();
  } catch(e) {}
  const seg=(location.pathname.replace(/^\/+|\/+$/g,"").split("/")[0]||"").trim();
  if(!seg||seg==="index.html"||seg==="projects"||seg==="p")return "";
  return decodeURIComponent(seg);
};
const apiProjUrl=u=>{
  const s=getProjSlug();
  if(!s)return u;
  const sep=u.includes("?")?"&":"?";
  return u+sep+"p="+encodeURIComponent(s);
};
function syncTabFromPath(){
  const s=getProjSlug();
  if(!s){ui.tab="projects"}else if(ui.tab==="projects"){ui.tab="overview"}
}
syncTabFromPath();
addEventListener("popstate",()=>{syncTabFromPath();if(window.setupEvents)setupEvents();sync();save();paint()});
window.setDoc=function(v){ui.doc=v;save();paint()};
window.setLogView=function(v){ui.logView=v;ui.panel="logs";save();paint()};
window.setTicketView=function(v){ui.ticketView=v;save();paint()};
const save=()=>{try{localStorage.setItem("tm-ui",JSON.stringify({...ui,live:false}))}catch(x){}};
function kids(a,b){const map={};[...a.childNodes].forEach(n=>{const k=n.dataset&&n.dataset.k;if(k)map[k]=n});const nw=[...b.childNodes];
nw.forEach((n,i)=>{const cur=a.childNodes[i],k=n.dataset&&n.dataset.k,f=k&&map[k];if(f){if(f!==cur)a.insertBefore(f,cur||null);morph(f,n)}else if(!k&&cur&&!(cur.dataset&&cur.dataset.k))morph(cur,n);else a.insertBefore(n,cur||null)});while(a.childNodes.length>nw.length)a.lastChild.remove()}
function morph(a,b){if(a.nodeName==="SCRIPT")return;if(a.hasAttribute&&a.hasAttribute("data-hold")){if(b.id&&b.id===a.id)return;return a.replaceWith(b)}   // held nodes are skipped only when the new tree has the SAME element there
if(a.nodeName!==b.nodeName)return a.replaceWith(b);if(a.nodeType!==1){if(a.data!==b.data)a.data=b.data;return}const keep=/^(open|value|checked|selected)$/;
for(const x of[...a.attributes])if(!b.hasAttribute(x.name)&&!keep.test(x.name))a.removeAttribute(x.name);for(const x of b.attributes)if(!keep.test(x.name)&&a.getAttribute(x.name)!==x.value)a.setAttribute(x.name,x.value);if(!/^(INPUT|SELECT|TEXTAREA)$/.test(a.nodeName))kids(a,b)}
function applyTheme(){const t=document.documentElement,eff=ui.theme==="auto"?(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"):ui.theme;t.dataset.theme=eff;window.THEMEEFF=eff;const a=ACC[+ui.accent]||ACC[0],accColor=a[eff==="dark"?2:1];t.style.setProperty("--a",accColor);t.style.accentColor=accColor;if(document.body)document.body.style.accentColor=accColor}
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",()=>{if(ui.theme==="auto")paint()});
function paint(){if(!S)return;applyTheme();const tmp=document.createElement("div");tmp.innerHTML=VIEW(SNAP?{...S,phases:SNAP.phases,snap:SNAP}:S,ui);kids($("#app"),tmp);after()}
function toast(m){$("#toast").textContent=m;clearTimeout(window.__tt);window.__tt=setTimeout(()=>$("#toast").textContent="",5000)}
function hot(h){const d=new DOMParser().parseFromString(h,"text/html"),css=d.getElementById("css"),v=d.getElementById("view").textContent;if(css.textContent!==$("#css").textContent)$("#css").textContent=css.textContent;
if(false){}if(d.getElementById("core").textContent!==$("#core").textContent){location.reload();return}morph(document.body,d.body);paint()}
/* ---- command runner + terminal-style console */
const rs=c=>(window.RUNS[c]||{}).state||"idle",setLast=c=>{if(c.startsWith("git "))LASTG=c;else LASTP=c;LASTD=c};
const EB=(l,c,i="play")=>{const s=rs(c),r=window.RUNS[c];return`<button class="cmd ${s}" data-exec="${e(c)}" title="${e(c)}  (shift-click: run in a terminal tab)">${s==="running"?'<i class="spin"></i>':s==="passed"?ic("ok"):s==="failed"?ic("x"):ic(i)}${e(l)}${s==="running"&&r&&r.start?` <small class="mono" data-live-cmd="${e(c)}" style="font-size:10px;opacity:.85">${fmt(Date.now()-r.start)}</small>`:""}</button>`};
function termView(r){const L=r.tail||[];let hid=0;const out=[];L.forEach(l=>{if(/will be replaced by (CRLF|LF)/.test(l))hid++;else out.push(l)});
const cls=l=>/^\s*(fatal|error)/i.test(l)?"er":/^\s*warn/i.test(l)?"wn":/^hint:/i.test(l)||/^(\+\+\+|---)/.test(l)?"dm":/^\+/.test(l)?"gn":/^-/.test(l)?"er":/^(@@|##|On branch)/.test(l)?"cy":/^\s*[MADRC?!]{1,2}\s/.test(l)?"wn":"";
const body=out.map(l=>cls(l)?`<span class="${cls(l)}">${e(l)}</span>`:e(l)).join("\n")+(hid?`\n<span class="dm">(+${hid} line-ending warnings hidden — harmless; .tm/.gitattributes keeps TrackMark's own files LF)</span>`:"");
const quip=r.state==="running"?"trailing it…":r.state==="passed"?(L.length===1&&/^## /.test(L[0])?"clean tree ✦":L.length?"all clear ✦":"quiet is good ✦"):"that didn't go to plan — read the red lines above";
const tfSpan=r.state==="running"?`<span data-live-cmd="${e(r.cmd)}">${fmt(Date.now()-(r.start||Date.now()))}</span> running…`:fmt(r.ms)+" · exit "+(r.code||0);
return`<div class="tw" data-k="tw"><div class="tb"><span class="d" style="background:#ff6b6b"></span><span class="d" style="background:#f5cf6b"></span><span class="d" style="background:#6ee7a0"></span><span style="margin-left:6px;display:inline-flex;align-items:center">${LOGO(14,13)}TrackMark · ${r.cmd.startsWith("git ")?"git":"shell"}</span><span class="sp"></span><span class="st ${r.state}">${r.state}</span>${r.state==="running"?`<button class="gh2" style="background:#161826;color:#d7d9e6;border-color:#2a2e48" data-stop="${e(r.cmd)}">stop</button>`:""}</div><pre class="tx"><span class="pm">❯</span> ${e(r.cmd)}\n${body||(r.state==="running"?"":'<span class="dm">(no output)</span>')}</pre><div class="tf"><span>${tfSpan}</span><span class="q">${quip}</span></div></div>`}
const con=k=>{const r=window.RUNS[k==="g"?LASTG:LASTP];return r?termView(r):""};
async function runExec(cmd){window.RUNS[cmd]={...(window.RUNS[cmd]||{}),cmd,state:"running",start:Date.now(),tail:[],ms:0,code:null};ui.devRunSel=cmd;setLast(cmd);paint();const[ok,er]=await api("POST","/api/run",{cmd});if(!ok){delete window.RUNS[cmd];paint();toast(String(er))}}
const waitDone=c=>new Promise(res=>{const t=setInterval(()=>{const s=(window.RUNS[c]||{}).state;if(s&&s!=="running"){clearInterval(t);res(s)}},150)});
async function runAll(cmds){for(const c of cmds){await runExec(c);const s=await waitDone(c);if(s!=="passed"){toast("stopped at "+c+" ("+s+")");break}}}
/* ---- terminal tab: tabbed sessions */
const SES=[];let cur=-1,HOLD=false,ACT=null;
function tabsT(){$("#tabs-t").innerHTML=SES.map((s,i)=>`<button class="tt${i===cur?" on":""}" data-s="${i}">${ic("terminal")}${e(s.name)}<i data-x="${i}">×</i></button>`).join("")+`<button class="tt" data-new title="new terminal" aria-label="new terminal">${ic("plus")}</button>`}
function fitCur(){const s=SES[cur];if(s)try{s.f.fit();if(s.ws&&s.ws.readyState===1&&s.t.cols&&s.t.rows)s.ws.send("\x01"+JSON.stringify([s.t.cols,s.t.rows]))}catch(x){}}
function select(i){cur=i;SES.forEach((s,j)=>s.el.style.display=j===i?"block":"none");tabsT();setTimeout(()=>{fitCur();SES[i]&&SES[i].t.focus()},30)}
function newSes(cmd,name){if(!window.Terminal)return;if(!TERMINAL_TOKEN){toast("Interactive terminal unavailable. Restart the dashboard with `tm serve --terminal`.");return}const el=document.createElement("div");el.className="tp";$("#term-in").appendChild(el);
const t=new Terminal({fontFamily:'ui-monospace, "Cascadia Code", "JetBrains Mono", Consolas, monospace',fontSize:12.5,lineHeight:1.2,cursorBlink:true,scrollback:5000,theme:{background:"#0c0d12",foreground:"#e8e9f1",cursor:"#a594ff",selectionBackground:"#3b3f5c"}}),f=new FitAddon.FitAddon();t.loadAddon(f);t.open(el);
const slug=getProjSlug();const ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws/term?t="+encodeURIComponent(TERMINAL_TOKEN)+(slug?"&p="+encodeURIComponent(slug):"")),s={t,f,ws,el,name:name||"shell "+(SES.length+1),q:cmd};SES.push(s);
ws.onopen=()=>{try{f.fit();if(t.cols&&t.rows)ws.send("\x01"+JSON.stringify([t.cols,t.rows]))}catch(x){}t.focus();if(s.q)setTimeout(()=>ws.send(s.q+"\r"),250)};ws.onmessage=m=>t.write(m.data);
ws.onclose=ev=>t.write("\r\n\x1b[2m["+(ev.code===1008?"refused: terminal disabled or session limit reached (Settings → Dashboard)":"session closed")+"]\x1b[0m\r\n");
t.onData(d=>ws.readyState===1&&ws.send(d));t.onResize(z=>ws.readyState===1&&ws.send("\x01"+JSON.stringify([z.cols,z.rows])));select(SES.length-1)}
function closeSes(i){const s=SES[i];if(!s)return;if(s.ro)ACT=null;try{s.ws&&s.ws.close();s.t.dispose()}catch(x){}s.el.remove();SES.splice(i,1);if(SES.length)select(Math.min(i,SES.length-1));else{cur=-1;tabsT()}}
function newAct(){if(!window.Terminal||ACT)return;const el=document.createElement("div");el.className="tp";$("#term-in").appendChild(el);const t=new Terminal({fontFamily:'ui-monospace, "Cascadia Code", "JetBrains Mono", Consolas, monospace',fontSize:12.5,lineHeight:1.2,cursorBlink:false,disableStdin:true,scrollback:5000,theme:{background:"#0c0d12",foreground:"#e8e9f1",selectionBackground:"#3b3f5c"}}),f=new FitAddon.FitAddon();t.loadAddon(f);t.open(el);
ACT={t,f,el,name:"activity · read-only",ro:true,seen:{}};SES.push(ACT);t.write("\x1b[38;5;141m⟡ TrackMark activity\x1b[0m \x1b[2m(read-only: commands run from the dashboard stream here)\x1b[0m\r\n");Object.values(window.RUNS).forEach(actFeed);select(SES.length-1)}
function actFeed(r){if(!ACT||!r||!r.cmd)return;const sn=ACT.seen[r.cmd]=ACT.seen[r.cmd]&&ACT.seen[r.cmd].t===r.t?ACT.seen[r.cmd]:{t:r.t,n:0,fin:false,head:false},t=ACT.t;if(!sn.head){sn.head=true;t.write("\r\n\x1b[1;35m❯\x1b[0m "+r.cmd+"\r\n")}const L=r.tail||[];L.slice(sn.n).forEach(l=>t.write(l+"\r\n"));sn.n=L.length;if(r.state!=="running"&&!sn.fin){sn.fin=true;t.write((r.state==="passed"?"\x1b[32m✔ passed":"\x1b[31m✖ failed (exit "+r.code+")")+"\x1b[0m \x1b[2m"+fmt(r.ms)+"\x1b[0m\r\n")}}
function runCmd(c,nt){if((S.config||{}).terminal_mode!=="rw"&&(S.config||{}).terminal_mode!==undefined){toast("the interactive terminal is off — change it in Settings → Dashboard");return}ui.panel="terminal";save();if(nt||!SES.length){HOLD=true;paint();newSes(c,c.split(" ")[0]);HOLD=false}else{paint();const s=SES[cur];if(s&&s.ws.readyState===1){s.ws.send(c+"\r");s.t.focus()}}}
new ResizeObserver(()=>fitCur()).observe($("#term-in"));
$("#tabs-t").addEventListener("click",x=>{const c=x.target.closest("[data-x]");if(c)return closeSes(+c.dataset.x);const t=x.target.closest("[data-s]");if(t)select(+t.dataset.s);else if(x.target.closest("[data-new]"))newSes()});
/* ---- files treemap (type-coloured; zoomable; small-tile safe) */
function drawTree(el){if(!window.d3||!window.FILES)return;el.dataset.mode=ui.tmc+"|"+ui.tmroot;let node=FILES;const base=(ui.tmroot||"").split("/").filter(Boolean);for(const p of base){const c=(node.children||[]).find(x=>x.name===p&&x.children);if(!c)break;node=c}
const W=el.clientWidth||900,H=el.closest("#bp-files")?Math.max(210,Math.min(380,((ui.panelH||320)-120))):420;el._w=W;const r=d3.hierarchy(node).sum(d=>d.children?0:d.size).sort((a,b)=>b.value-a.value);d3.treemap().size([W,H]).paddingInner(1).paddingOuter(2).paddingTop(d=>d.depth===1&&d.children?15:2).round(true)(r);
const top=(r.children||[]).map(c=>c.data.name),pth=l=>[...base,...l.ancestors().reverse().slice(1).map(x=>x.data.name)].join("/"),tot={};
const col=l=>l.data.agg?"#9aa0b4":ui.tmc==="type"?ftype(l.data.name,pth(l),l.value).c:ui.tmc==="lang"?(LC[extOf(l.data.name)]||"#8b90a8"):d3.schemeTableau10[Math.max(0,top.indexOf((l.ancestors().reverse()[1]||l).data.name))%10];
const leaves=r.leaves().filter(l=>(l.x1-l.x0)*(l.y1-l.y0)>=5);
el.innerHTML=(r.children||[]).filter(g=>g.children&&g.x1-g.x0>30).map(g=>`<div class="tmg" data-act="tmroot" data-p="${e([...base,g.data.name].join("/"))}" style="left:${g.x0}px;top:${g.y0}px;width:${g.x1-g.x0}px" title="zoom into ${e(g.data.name)}">${e(g.data.name)}</div>`).join("")+
leaves.map(l=>{const p=pth(l),wd=l.x1-l.x0,ht=l.y1-l.y0,t=ftype(l.data.name,p,l.value);tot[t.k]=(tot[t.k]||0)+l.value;return`<div class="tmc${l.data.agg?" agg":""}" data-p="${e(p)}" data-i="${e(p)} · ${hs(l.value)}${l.data.agg?"":" · "+CAT[t.k][1]}" style="left:${l.x0}px;top:${l.y0}px;width:${wd}px;height:${ht}px;padding:${wd>20&&ht>12?"2px 3px":"0"};background:${col(l)}">${wd>56&&ht>13?e(l.data.name):""}</div>`}).join("");
const lg=$("#tmleg");if(lg)lg.innerHTML=ui.tmc==="type"?Object.entries(tot).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span><i style="background:${CAT[k][0]}"></i>${CAT[k][1]} · ${hs(v)}</span>`).join(""):ui.tmc==="dir"?top.slice(0,10).map((n,i)=>`<span><i style="background:${d3.schemeTableau10[i%10]}"></i>${e(n)}</span>`).join(""):"";
el.onmouseover=x=>{const c=x.target.closest(".tmc"),i=$("#tminfo");if(c&&i&&!i.dataset.pin)i.textContent=c.dataset.i};
el.onclick=x=>{const c=x.target.closest(".tmc"),i=$("#tminfo");if(c&&i){i.dataset.pin=1;i.innerHTML=e(c.dataset.i)+` <button class="gh2" data-act="exclude" data-p="${e(c.dataset.p)}">${ic("x")}exclude this</button>`}};
if(!el._ro){el._ro=new ResizeObserver(()=>{if(Math.abs(el.clientWidth-(el._w||0))>10){el.dataset.mode="";paint()}});el._ro.observe(el)}}
/* ---- dependency map: reads the prepared MAP.json (precomputed layout) - no parsing or layout work in the browser */
function mapModel(){const g=GRAPH,fl=ui.mfocus;let lvl=ui.mlevel;if(lvl==="auto")lvl=(g.nodes.length>350&&!fl)?"dir":"file";const pal=l=>l==="external"?"#c0a060":PAL[Math.max(0,g.langs.indexOf(l))%PAL.length];
if(lvl==="dir"&&g.dirs)return{lvl:"dir",nodes:g.dirs.nodes.map(n=>({id:n.id,label:n.id+" ("+n.n+")",c:pal(n.l),d:n.n,x:n.x,y:n.y})),edges:g.dirs.edges.map(x=>({s:x.s,t:x.t,w:x.w}))};
let nodes=g.nodes,edges=g.edges;if(fl){const inside=new Set(nodes.filter(n=>n.id.startsWith(fl)).map(n=>n.id)),nb={};edges.forEach(([a,b])=>{if(inside.has(a)&&!inside.has(b))nb[b]=(nb[b]||0)+1;if(inside.has(b)&&!inside.has(a))nb[a]=(nb[a]||0)+1});const keep=new Set([...inside,...Object.entries(nb).sort((x,y)=>y[1]-x[1]).slice(0,120).map(x=>x[0])]);nodes=nodes.filter(n=>keep.has(n.id));edges=edges.filter(([a,b])=>keep.has(a)&&keep.has(b))}
const comp={};(g.cycles||[]).forEach((c,i)=>c.forEach(f=>comp[f]=i));const grouped=nodes.length<=250;
return{lvl:"file",nodes:nodes.map(n=>({id:n.id,label:n.label||n.id.split("/").pop(),c:pal(n.l),d:(n.fi||0)+(n.fo||0),x:n.x,y:n.y,parent:grouped&&n.g!=="."?"g:"+n.g:undefined})),edges:edges.map(x=>({s:x[0],t:x[1],w:1,cy:comp[x[0]]!==undefined&&comp[x[0]]===comp[x[1]]?1:0,man:x[2]?1:0})),groups:grouped?[...new Set(nodes.map(n=>n.g).filter(x=>x!=="."))]:[]}}
function drawMap(el){if(!window.cytoscape||!window.GRAPH)return;const sig=[ui.mlevel,ui.mfocus,ui.ml,ui.miso].join("|");
if(el._sig!==sig&&!el._busy){el._sig=sig;el._busy=true;const i=$("#cyinfo");if(i)i.textContent="drawing prepared map…";setTimeout(()=>{try{if(el._cy){el._cy.destroy();el._cy=null}el.innerHTML="";buildMap(el)}catch(x){el.innerHTML='<div class="m" style="padding:16px">map failed: '+e(x.message)+'</div>'}finally{el._busy=false;if(el._cy)lite(el)}},30)}else if(el._cy)lite(el)}
function lite(el){const cy=el._cy,q=ui.mq.toLowerCase();cy.batch(()=>{cy.nodes().toggleClass("nolab",!ui.mlab);cy.nodes().not(":parent").forEach(n=>n.toggleClass("dim",!!q&&!(n.data("label")||"").toLowerCase().includes(q)))})}
function buildMap(el){const m=mapModel(),n=m.nodes.length,cs=getComputedStyle(document.documentElement),mu=cs.getPropertyValue("--m").trim(),a=cs.getPropertyValue("--a").trim(),bad=cs.getPropertyValue("--b").trim(),big=n>500,pre=ui.ml==="preset"&&m.nodes.every(x=>x.x!==undefined);
const els=[...(m.groups||[]).map(x=>({data:{id:"g:"+x,label:x}})),...m.nodes.map(x=>({data:{...x},...(pre&&x.x!==undefined?{position:{x:x.x,y:x.y}}:{})})),...m.edges.map(x=>({data:{source:x.s,target:x.t,w:x.w,cy:x.cy||0,man:x.man||0}}))];
const cy=cytoscape({container:el,elements:els,wheelSensitivity:.25,pixelRatio:big?1:"auto",hideEdgesOnViewport:n>300,textureOnViewport:n>300,style:[{selector:"node",style:{"background-color":"data(c)",width:m.lvl==="dir"?"mapData(d,1,200,16,46)":"mapData(d,0,12,8,26)",height:m.lvl==="dir"?"mapData(d,1,200,16,46)":"mapData(d,0,12,8,26)",label:"data(label)","font-size":m.lvl==="dir"?10:8,color:mu,"text-valign":"bottom","text-margin-y":2,"min-zoomed-font-size":7}},
{selector:":parent",style:{"background-opacity":.06,"background-color":a,"border-width":1,"border-color":mu,"border-opacity":.3,"text-valign":"top","font-size":10,color:a,shape:"round-rectangle",padding:12}},
{selector:"edge",style:{width:m.lvl==="dir"?"mapData(w,1,40,1,6)":1,"line-color":mu,"line-opacity":.5,"curve-style":big?"haystack":"bezier","target-arrow-shape":big?"none":"triangle","target-arrow-color":mu,"arrow-scale":.6}},
{selector:"edge[man>0]",style:{"line-style":"dashed","line-color":a}},{selector:"edge[cy>0]",style:{"line-color":bad,"target-arrow-color":bad,"line-opacity":.9,width:2}},{selector:".hi",style:{"line-color":a,"target-arrow-color":a,"background-color":a,width:2.4,"z-index":9,"line-opacity":1}},{selector:".dim",style:{opacity:.15}},{selector:".nolab",style:{label:""}}]});
el._cy=cy;if(!ui.miso&&m.lvl==="file")cy.batch(()=>{cy.nodes().not(":parent").forEach(x=>x.style("display",x.degree()>0?"element":"none"));cy.nodes(":parent").forEach(p=>p.style("display",p.children().some(c=>c.style("display")!=="none")?"element":"none"))});
const vis=cy.elements(":visible"),vn=vis.nodes().not(":parent").length;let name=pre?"preset":ui.ml==="preset"?"concentric":ui.ml,fast=false;if(name==="cose"&&vn>200){name="concentric";fast=true}
const opts={preset:{name:"preset",fit:true,padding:30},cose:{name:"cose",animate:false,fit:true,padding:30,numIter:vn>100?250:700,randomize:true,nodeRepulsion:()=>9000,idealEdgeLength:()=>70},concentric:{name:"concentric",animate:false,fit:true,padding:30,concentric:x=>x.degree(),levelWidth:()=>2,minNodeSpacing:10},breadthfirst:{name:"breadthfirst",directed:true,animate:false,fit:true,padding:30,spacingFactor:.9}}[name]||{name,animate:false,fit:true,padding:30};
vis.layout(opts).run();cy.fit(vis,30);
cy.on("tap","node",ev=>{cy.elements().removeClass("hi");const x=ev.target;if(x.isParent())return;x.closedNeighborhood().addClass("hi");const i=$("#cyinfo"),note=(GRAPH.notes||{})[x.id()];if(i)i.textContent=x.id()+" · imports "+x.outgoers("node").length+" · imported by "+x.incomers("node").length+(note?" · "+note:"")+(m.lvl==="dir"?" · double-click to open this folder":"")});
cy.on("dbltap","node",ev=>{const x=ev.target;if(m.lvl==="dir"){ui.mfocus=x.id()==="."?"":x.id()+"/";ui.mlevel="file";save();paint()}});cy.on("tap",ev=>{if(ev.target===cy)cy.elements().removeClass("hi")});new ResizeObserver(()=>cy.resize()).observe(el);
const i=$("#cyinfo");if(i)i.textContent=(m.lvl==="dir"?"Folder overview · "+n+" folders — double-click a folder to open it":vn+" files shown")+(pre?" · precomputed layout":"")+(fast?" · large graph: fast layout":"")+" · click a node to highlight its links"}
/* ---- charts */
function charts(){if(!window.Chart||!S)return;const st=getComputedStyle(document.documentElement),col=n=>st.getPropertyValue(n).trim(),res=c=>c.startsWith("var(")?col(c.slice(4,-1)):c,T=S.phases.flatMap(p=>p.tasks),n=s=>T.filter(t=>t.s===s).length;
const mk=(id,c)=>{const el=$("#"+id);if(!el)return;const ex=Chart.getChart(el);if(ex){ex.data=c.data;ex.update("none")}else new Chart(el,{...c,options:{animation:false,maintainAspectRatio:false,...c.options}})},leg={position:"right",labels:{color:col("--m"),boxWidth:10,font:{size:11}}};
mk("ch1",{type:"doughnut",data:{labels:["done","in progress","blocked","open"],datasets:[{data:[n("done"),n("wip"),n("blocked"),n("open")],backgroundColor:[col("--ok"),col("--w"),col("--b"),col("--l")],borderWidth:0}]},options:{cutout:"68%",plugins:{legend:leg}}});
const cm=(S.git||{}).commits||[],wk=Array(26).fill(0);cm.forEach(c=>{const i=25-Math.floor((Date.now()-Date.parse(c.d))/6048e5);if(i>=0&&i<26)wk[i]++});
mk("ch2",{type:"bar",data:{labels:wk.map((_,i)=>(25-i)+"w ago"),datasets:[{data:wk,backgroundColor:col("--a"),borderRadius:3}]},options:{plugins:{legend:{display:false}},scales:{x:{display:false},y:{beginAtZero:true,ticks:{precision:0,color:col("--m")},grid:{color:col("--l")}}}}});
const tc={};cm.forEach(c=>{const k=ct(c.s).k;tc[k]=(tc[k]||0)+1});const ks=Object.keys(tc);mk("ch4",{type:"doughnut",data:{labels:ks,datasets:[{data:ks.map(k=>tc[k]),backgroundColor:ks.map(k=>res(CT[k][1])),borderWidth:0}]},options:{cutout:"60%",plugins:{legend:leg}}});
const el=$("#ch3");if(el&&window.HIST){const H=window.HIST,data={labels:H.map(p=>p.d.slice(5,10)),datasets:[{label:"done",data:H.map(p=>p.done),borderColor:col("--ok"),backgroundColor:col("--ok")+"22",fill:true,tension:.25,pointRadius:3},{label:"total",data:H.map(p=>p.total),borderColor:col("--m"),borderDash:[4,4],pointRadius:0}]},ex=Chart.getChart(el);
if(ex){ex.data=data;ex.update("none")}else new Chart(el,{type:"line",data,options:{animation:false,maintainAspectRatio:false,onClick:(ev,els)=>{if(els.length)loadSnap(window.HIST[els[0].index])},plugins:{legend:{labels:{color:col("--m"),boxWidth:10,font:{size:10}}},tooltip:{callbacks:{afterBody:i=>window.HIST[i[0].dataIndex].s}}},scales:{x:{ticks:{color:col("--m"),maxTicksLimit:8},grid:{display:false}},y:{beginAtZero:true,ticks:{precision:0,color:col("--m")},grid:{color:col("--l")}}}}})}}
async function loadSnap(p){try{const j=await(await fetch("/api/plan_at?rev="+p.h)).json();if(j.phases){SNAP={phases:j.phases,h:p.h,d:p.d,s:p.s};paint()}else toast("snapshot not available")}catch(x){toast("could not load that snapshot")}}
async function loadLog(id){if(window.LOGD[id])return;try{window.LOGD[id]=await(await fetch("/api/log?id="+id)).json();paint()}catch(x){}}
/* ---- command palette */
const score=(q,s)=>{q=q.toLowerCase();s=s.toLowerCase();let i=0,sc=0;for(const ch of q){const j=s.indexOf(ch,i);if(j<0)return-1;sc+=j-i;i=j+1}return sc};let palSel=0,palList=[];
function palItems(){const it=[],pr=(S&&S.profile)||{},ST=window.STACK;(window.TABS||[]).forEach(k=>it.push({l:"Go to "+k,i:k,f:()=>{ui.tab=k;save();paint()}}));
[["Build","build"],["Test","test"],["Lint","lint"],["Run","run"]].forEach(([L,k])=>{const c=pr[L]&&pr[L]!=="TODO"?pr[L]:ST&&ST.commands[k];if(c)it.push({l:"Run "+L.toLowerCase()+" — "+c,i:"play",f:()=>{ui.tab="overview";save();runExec(c)}})});
["git status -sb","git add -A","git log --oneline -15","git diff --stat"].forEach(c=>it.push({l:"Run "+c,i:"git",f:()=>{ui.tab="git";save();runExec(c)}}));
if(S&&S.config)["doctor","context","check","map"].forEach(c=>it.push({l:"TrackMark "+c,i:"plan",f:()=>{ui.tab="overview";save();runExec(S.config.tm+" "+c)}}));
((S&&S.phases)||[]).forEach(p=>p.tasks.forEach(t=>it.push({l:"Task "+t.id+" — "+t.t,i:"tasks",f:()=>{ui.tab="tasks";ui.q=t.id;save();paint()}})));
it.push({l:"Open Terminal panel",i:"terminal",f:()=>{ui.panel="terminal";save();paint()}},{l:"Open Logs panel",i:"log",f:()=>{ui.panel="logs";save();paint()}},{l:"Open Files panel",i:"files",f:()=>{ui.panel="files";save();paint()}},{l:"Add a task…",i:"plus",f:()=>{ui.tab="tasks";const p=S.phases[S.phases.length-1];if(p){ui.addph=p.id;ui.addat=""}save();paint()}},{l:"Toggle theme",i:"settings",f:()=>{ui.theme=ui.theme==="dark"?"light":"dark";save();paint()}});return it}
function palRender(){const q=$("#pali").value.trim(),all=palItems();palList=(q?all.map(x=>({x,s:score(q,x.l)})).filter(y=>y.s>=0).sort((a,b)=>a.s-b.s).map(y=>y.x):all).slice(0,14);palSel=Math.min(palSel,Math.max(0,palList.length-1));
$("#pall").innerHTML=palList.map((x,i)=>`<div class="pi${i===palSel?" on":""}" role="option" data-i="${i}">${ic(x.i)}${e(x.l)}</div>`).join("")||'<div class="pi m">no match</div>'}
function openPal(){$("#pal").hidden=false;$("#pali").value="";palSel=0;palRender();setTimeout(()=>$("#pali").focus(),0)}function closePal(){$("#pal").hidden=true}function palGo(i){const x=palList[i];closePal();if(x)x.f()}
$("#pali").addEventListener("input",()=>{palSel=0;palRender()});$("#pall").addEventListener("click",x=>{const p=x.target.closest("[data-i]");if(p)palGo(+p.dataset.i)});$("#pal").addEventListener("click",x=>{if(x.target.id==="pal")closePal()});
$("#pali").addEventListener("keydown",x=>{if(x.key==="Escape")closePal();else if(x.key==="Enter")palGo(palSel);else if(x.key==="ArrowDown"||x.key==="ArrowUp"){x.preventDefault();palSel=(palSel+(x.key==="ArrowDown"?1:-1)+palList.length)%Math.max(1,palList.length);palRender()}});
addEventListener("keydown",x=>{if((x.ctrlKey||x.metaKey)&&x.key.toLowerCase()==="k"){x.preventDefault();$("#pal").hidden?openPal():closePal()}});
/* ---- lazy data + after-paint hooks */
const lazy=(cond,k,flag,url)=>{if(cond&&!window[k]&&!window[flag]){window[flag]=1;fetch(apiProjUrl(url)).then(r=>r.json()).then(j=>{window[k]=j;paint()}).catch(()=>{window[flag]=0})}};
function renderPanel(){
  if(!ui.panel||!TABS_VIEW)return;
  const lw=$("#bp-logs"),fw=$("#bp-files"),ti=$("#term-in"),tt=$("#tabs-t"),tmode=((S.config||{}).terminal_mode||"rw");
  if(ui.panel==="logs"&&lw){lw.innerHTML=TABS_VIEW.log();}
  if(ui.panel==="files"&&fw){
    const sig=JSON.stringify([ui.filesView,ui.tmc,ui.tmroot,(S&&S.config&&S.config.exclude)||[],!!window.FILES,window.FILES&&window.FILES.size]);
    if(fw.dataset.sig!==sig||!fw.childElementCount){fw.innerHTML=TABS_VIEW.files();fw.dataset.sig=sig;}
  }
  if(ui.panel==="terminal"&&tmode==="off"&&ti){
    if(tt)tt.style.display="none";
    ti.style.background="var(--bg)";
    ti.style.padding="12px 14px";
    ti.innerHTML=TABS_VIEW.terminal();
  }else if(ui.panel==="terminal"&&tmode!=="off"&&ti){
    if(tt)tt.style.display="";
    ti.style.background="";
    ti.style.padding="";
  }
}
function after(){
  const bp=$("#bpanel"),open=!!ui.panel,tmode=((S.config||{}).terminal_mode||"rw");
  if(bp){bp.hidden=!open;bp.style.height=open?((ui.panelH||320)+"px"):"";}
  document.body.classList.toggle("panel-open",open);
  if(open)document.body.style.setProperty("--bph",(ui.panelH||320)+"px");else document.body.style.removeProperty("--bph");
  document.querySelectorAll(".bp-tab").forEach(el=>{const on=open&&el.dataset.panel===ui.panel;el.classList.toggle("on",on);el.setAttribute("aria-selected",on?"true":"false")});
  document.querySelectorAll(".bp-pane").forEach(el=>{const show=open&&el.dataset.panel===ui.panel;el.classList.toggle("on",show)});
  const hint=$("#bp-hint");if(hint)hint.textContent=ui.panel==="terminal"&&tmode==="off"?"Interactive terminal is disabled in Settings":ui.panel==="terminal"?"Local shell over loopback only":ui.panel==="logs"?"Activity log, cost ledger and receipts":ui.panel==="files"?"File tree and size treemap":ui.panel?ui.panel:"";
  if(ui.panel==="terminal"&&tmode!=="off"){if(!SES.length){if(!HOLD){if(tmode==="rw"){newSes();newAct();select(0)}else newAct()}}else setTimeout(fitCur,20)}
  lazy(ui.panel==="files"||(ui.tab==="settings"&&ui.ss==="scope"),"FILES","__ff","/api/files");lazy(ui.tab==="map","GRAPH","__gf","/api/graph");lazy(ui.tab==="settings"||ui.tab==="overview","STACK","__sf","/api/stack");lazy(ui.tab==="overview","HIST","__hf","/api/history");lazy(ui.panel==="logs"||ui.tab==="plan"||ui.tab==="tickets","DOCS","__df","/api/docs");lazy(true,"PROJECTS","__pjf","/api/projects");lazy(ui.tab==="dev"||ui.tab==="settings","DEV","__devf","/api/dev");
  renderPanel();
  const tm=$("#tm"),cy=$("#cy");if(tm&&window.FILES&&(tm.dataset.mode!==ui.tmc+"|"+ui.tmroot||!tm.childElementCount))drawTree(tm);if(cy&&window.GRAPH)drawMap(cy);charts();document.querySelectorAll(".tx").forEach(p=>p.scrollTop=p.scrollHeight)}
/* ---- date picker modal */
let DP_MS="",DP_DUE="",DP_SEL="",DP_Y=2026,DP_M=9,DP_CB=null;
function renderCalendar(year,month,selYmd){
  const firstDay=new Date(year,month,1).getDay(),daysInMonth=new Date(year,month+1,0).getDate(),daysInPrevMonth=new Date(year,month,0).getDate(),todayYmd=ymd(new Date());
  const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  let html=`<div class="dp-nav"><button type="button" data-dp-nav="-1">‹</button><b>${monthNames[month]} ${year}</b><button type="button" data-dp-nav="1">›</button></div><div class="dp-grid"><span class="dh">Su</span><span class="dh">Mo</span><span class="dh">Tu</span><span class="dh">We</span><span class="dh">Th</span><span class="dh">Fr</span><span class="dh">Sa</span>`;
  for(let i=firstDay-1;i>=0;i--){
    const d=daysInPrevMonth-i,prevDate=new Date(year,month-1,d),y=ymd(prevDate);
    html+=`<button type="button" class="dp-day other" data-dp-date="${y}">${d}</button>`;
  }
  for(let d=1;d<=daysInMonth;d++){
    const curDate=new Date(year,month,d),y=ymd(curDate),isSel=y===selYmd,isToday=y===todayYmd;
    html+=`<button type="button" class="dp-day ${isSel?'cur':''} ${isToday?'today':''}" data-dp-date="${y}">${d}</button>`;
  }
  const total=firstDay+daysInMonth,nextDays=(total%7===0)?0:7-(total%7);
  for(let d=1;d<=nextDays;d++){
    const nextDate=new Date(year,month+1,d),y=ymd(nextDate);
    html+=`<button type="button" class="dp-day other" data-dp-date="${y}">${d}</button>`;
  }
  return html+'</div>';
}
function renderDpCal(){$("#dp-cal").innerHTML=renderCalendar(DP_Y,DP_M,DP_SEL)}
function openDatePicker(name,curDue,onSelect=null){
  DP_MS=name||"";DP_DUE=curDue||ymd(new Date());DP_SEL=DP_DUE;DP_CB=onSelect;
  const d=new Date(DP_SEL+"T00:00:00");
  if(!isNaN(d)){DP_Y=d.getFullYear();DP_M=d.getMonth()}else{const t=new Date();DP_Y=t.getFullYear();DP_M=t.getMonth()}
  $("#dp-title").textContent=name?('Deadline: '+name):'Select Deadline Date';
  $("#dp-sub").textContent=name?('Milestone: '+name):'Site Calendar Picker';
  $("#dp-input").value=DP_SEL;
  renderDpCal();
  $("#dp-modal").hidden=false;
}
function closeDatePicker(){$("#dp-modal").hidden=true;DP_CB=null}
$("#dp-modal").addEventListener("click",async x=>{
  if(x.target.id==="dp-modal"||x.target.id==="dp-close"||x.target.id==="dp-cancel"){closeDatePicker();return}
  const day=x.target.closest("[data-dp-date]");
  if(day){
    DP_SEL=day.dataset.dpDate;
    $("#dp-input").value=DP_SEL;
    const d=new Date(DP_SEL+"T00:00:00");
    if(!isNaN(d)){DP_Y=d.getFullYear();DP_M=d.getMonth()}
    renderDpCal();
    return;
  }
  const nav=x.target.closest("[data-dp-nav]");
  if(nav){
    DP_M+=(+nav.dataset.dpNav);
    if(DP_M<0){DP_M=11;DP_Y--}else if(DP_M>11){DP_M=0;DP_Y++}
    renderDpCal();
    return;
  }
  const pr=x.target.closest("[data-dp-p]");
  if(pr){
    const d=new Date();
    d.setDate(d.getDate()+(+pr.dataset.dpP));
    DP_SEL=ymd(d);
    DP_Y=d.getFullYear();
    DP_M=d.getMonth();
    $("#dp-input").value=DP_SEL;
    renderDpCal();
    return;
  }
  if(x.target.id==="dp-save"){
    const val=($("#dp-input").value||DP_SEL).trim();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(val))return toast("Please select a valid date (YYYY-MM-DD)");
    if(DP_CB){const cb=DP_CB;closeDatePicker();cb(val);return}
    toast("Setting deadline for "+DP_MS+"…");
    const[ok,er]=await api("POST","/api/schedule/adjust",{name:DP_MS,due:val});
    if(ok){closeDatePicker();toast("Milestone "+DP_MS+" deadline set to "+val)}else toast("✗ "+er)
  }
});
$("#dp-input").addEventListener("change",()=>{
  const v=$("#dp-input").value;
  if(v&&/^\d{4}-\d{2}-\d{2}$/.test(v)){
    DP_SEL=v;
    const d=new Date(v+"T00:00:00");
    if(!isNaN(d)){DP_Y=d.getFullYear();DP_M=d.getMonth()}
    renderDpCal();
  }
});
/* ---- site-native form modal */
let formResolver=null;
function closeFormModal(val=null){
  const m=$("#form-modal");if(m)m.hidden=true;
  if(formResolver){const cb=formResolver;formResolver=null;cb(val)}
}
function openFormModal({title,sub,fields,submitText="Confirm",submitClass="pri"}){
  return new Promise(resolve=>{
    formResolver=resolve;
    $("#form-title").textContent=title||"Action Dialog";
    $("#form-sub").textContent=sub||"";
    const sm=$("#form-submit");sm.textContent=submitText;sm.className=submitClass;
    const body=$("#form-body");
    body.innerHTML=fields.map((f,i)=>{
      const id="ff_"+(f.name||i),req=f.required?' required':'';
      let inp="";
      if(f.type==="textarea"){
        inp=`<textarea id="${id}" name="${f.name||i}" placeholder="${e(f.placeholder||'')}"${req} rows="${f.rows||3}">${e(f.value||'')}</textarea>`;
      }else if(f.type==="select"){
        inp=`<select id="${id}" name="${f.name||i}"${req}>${(f.options||[]).map(o=>`<option value="${e(o.value)}"${o.value===f.value?' selected':''}>${e(o.label||o.value)}</option>`).join("")}</select>`;
      }else{
        inp=`<input type="${f.type||'text'}" id="${id}" name="${f.name||i}" placeholder="${e(f.placeholder||'')}" value="${e(f.value||'')}"${req}>`;
      }
      return`<div class="form-field"><label for="${id}">${e(f.label)}${f.required?' <span class="b">*</span>':''}</label>${inp}${f.hint?`<span class="hint">${e(f.hint)}</span>`:''}</div>`;
    }).join("");
    $("#form-modal").hidden=false;
    setTimeout(()=>{const first=body.querySelector("input, textarea, select");if(first)first.focus()},40);
  });
}
$("#form-inner").addEventListener("submit",ev=>{
  ev.preventDefault();
  const form=$("#form-inner");
  const formData=new FormData(form);
  const data=Object.fromEntries(formData.entries());
  closeFormModal(data);
});
$("#form-cancel").addEventListener("click",()=>closeFormModal(null));
$("#form-close").addEventListener("click",()=>closeFormModal(null));
$("#form-modal").addEventListener("click",x=>{if(x.target.id==="form-modal")closeFormModal(null)});
/* ---- delete project modal */
function openDeleteProjectModal(name,path){
  return new Promise(resolve=>{
    const slug=((name||(path?path.split(/[\\/]/).pop():"")||"")).trim().replace(/\s+/g,"-");
    const m=$("#delete-proj-modal");
    if(!m)return resolve(false);
    const dispEl=$("#del-proj-disp"),slugEl=$("#del-proj-slug"),inputEl=$("#del-proj-input"),btnEl=$("#del-proj-confirm");
    if(dispEl)dispEl.textContent=name||slug;
    if(slugEl)slugEl.textContent=slug;
    if(inputEl){inputEl.value="";}
    if(btnEl){btnEl.disabled=true;btnEl.style.opacity="0.38";btnEl.style.cursor="not-allowed"}
    const onInput=()=>{
      const match=(inputEl.value===slug);
      btnEl.disabled=!match;
      btnEl.style.opacity=match?"1":"0.38";
      btnEl.style.cursor=match?"pointer":"not-allowed";
    };
    inputEl.oninput=onInput;
    inputEl.onkeydown=ev=>{if(ev.key==="Enter"&&!btnEl.disabled){ev.preventDefault();btnEl.click()}};
    const close=()=>{m.hidden=true;inputEl.oninput=null;btnEl.onclick=null};
    btnEl.onclick=()=>{close();resolve({confirmed:true,slug,name,path})};
    const cancels=[$("#del-proj-close"),$("#del-proj-cancel")];
    cancels.forEach(b=>{if(b)b.onclick=()=>{close();resolve(false)}});
    m.onclick=ev=>{if(ev.target===m){close();resolve(false)}};
    m.hidden=false;
    setTimeout(()=>{if(inputEl)inputEl.focus()},40);
  });
}
/* ---- events */
const api=async(m,u,b)=>{const r=await fetch(apiProjUrl(u),{method:m,headers:{"content-type":"application/json","x-tm-token":TOKEN,...(getProjSlug()?{"x-tm-project":getProjSlug()}:{})},body:JSON.stringify(b)});let j={};try{j=await r.json()}catch(x){}return[r.ok,j.error||r.status]},
show=(id,r)=>{const el=$("#"+id);if(el)el.textContent=r[0]?"saved ✓":"✗ "+r[1]},grab=k=>{const o={};document.querySelectorAll("["+k+"]").forEach(i=>o[i.getAttribute(k)]=i.type==="checkbox"?i.checked:i.value);return o};
const putCatalog=async(cat,msg)=>{try{const r=await fetch(apiProjUrl("/api/agents"),{method:"PUT",headers:{"content-type":"application/json","x-tm-token":TOKEN,...(getProjSlug()?{"x-tm-project":getProjSlug()}:{})},body:JSON.stringify({catalog:cat||{}})});let j={};try{j=await r.json()}catch(e){}if(r.ok){if(S&&j.catalog)S.agentCatalog=j.catalog;toast(msg||"agent catalog saved");paint()}else toast("✗ "+(j.error||r.status))}catch(e){toast("✗ "+e.message)}};
const putEx=async list=>{const r=await api("PUT","/api/config",{exclude:list});if(r[0]){window.FILES=window.GRAPH=null;window.__ff=window.__gf=0;const t=$("#tm");if(t)t.innerHTML="";const i=$("#tminfo");if(i)delete i.dataset.pin;toast("exclusions updated — map rebuilding in the background");paint()}else toast("✗ "+r[1])};
const appClick=async x=>{const T=x.target,b=T.closest("[data-act]"),tb=T.closest("[data-tab]"),ss=T.closest("[data-ss]"),cp=T.closest("[data-copy]"),ex=T.closest("[data-exec]"),sp=T.closest("[data-stop]"),ts_=T.closest("[data-ts]"),ins=T.closest("[data-ins]"),sw=T.closest("[data-switch]"),adj=T.closest("[data-adjust-ms]"),edm=T.closest("[data-edit-ms]"),gd=T.closest("[data-goto-doc]");
if(b&&b.closest("summary"))x.preventDefault();
if(gd){const doc=gd.dataset.gotoDoc;if(doc==="BLOCKERS.md"){ui.tab="tickets";ui.ticketView="blockers"}else if(doc==="LEDGER.md"){ui.panel="logs";ui.logView="ledger"}else{ui.tab="plan";ui.doc=doc}save();return paint()}
if(adj){const[name,delta]=adj.dataset.adjustMs.split("|");toast("Adjusting milestone "+name+"…");const[ok,er]=await api("POST","/api/schedule/adjust",{name,delta_days:+delta});if(ok)toast("Milestone "+name+" shifted "+(+delta>0?"+"+delta:delta)+"d");else toast("✗ "+er);return}
if(edm){const[name,curDue]=edm.dataset.editMs.split("|");openDatePicker(name,curDue);return}
if(sw){
  if(x.preventDefault)x.preventDefault();
  const pth=sw.dataset.switch;
  ui.projMenu=false;
  const pObj=(window.PROJECTS||[]).find(p=>p.path===pth);
  if(pObj&&pObj.running&&pObj.port&&String(pObj.port)!==location.port){
    const target=pObj.url||`http://${location.hostname||'127.0.0.1'}:${pObj.port}/`;
    if(x.ctrlKey||x.metaKey||x.shiftKey){
      window.open(target,"_blank");
    }else{
      location.href=target;
    }
    return;
  }
  toast("Switching project…");
  const[ok,er]=await api("POST","/api/project/select",{path:pth});
  if(ok){
    window.FILES=window.GRAPH=window.STACK=window.HIST=window.DOCS=null;
    window.__ff=window.__gf=window.__sf=window.__hf=window.__df=0;
    const slug=((pObj&&pObj.name)||(pth.split(/[\\/]/).pop())||"project").replace(/\s+/g,"-");
    const targetUrl="/"+encodeURIComponent(slug);
    if(location.pathname!==targetUrl)history.pushState(null,"",targetUrl);
    ui.tab="overview";
    if(window.setupEvents)setupEvents();
    try{const r=await fetch(apiProjUrl("/api/state"));if(r.ok)S=await r.json()}catch(e){}
    try{const r=await fetch("/api/projects");if(r.ok)window.PROJECTS=await r.json()}catch(e){}
    save();paint();toast("Switched to "+(S&&S.name||pth));
  }else toast("✗ "+er);
  return;
}
if(sp)return api("POST","/api/run_stop",{cmd:sp.dataset.stop});if(ex)return x.shiftKey?runCmd(ex.dataset.exec,true):runExec(ex.dataset.exec);
if(tb){ui.tab=tb.dataset.tab;if(S&&S.name&&(location.pathname==="/"||location.pathname==="")){const slug=S.name.replace(/\s+/g,"-");history.pushState(null,"","/"+encodeURIComponent(slug))}save();return paint()}if(ss){ui.ss=ss.dataset.ss;save();return paint()}
if(cp){try{await navigator.clipboard.writeText(cp.dataset.copy);toast("copied")}catch(z){toast("copy failed")}return}
if(ts_){
  const[id,st]=ts_.dataset.ts.split("|");
  let note="";
  if(st==="x"||st==="!"){
    const isDone=(st==="x");
    const res=await openFormModal({
      title:isDone?("Record Evidence · "+id):("Mark Blocked · "+id),
      sub:isDone?("Task "+id+" completion requires evidence of what you ran and observed"):("Explain why "+id+" is blocked and what is needed to unblock it"),
      submitText:isDone?"Mark Task as Done":"Mark as Blocked",
      submitClass:isDone?"pri":"cmd failed",
      fields:[{
        name:"note",
        label:isDone?"Execution Evidence":"Blocker details & unblocking requirements",
        type:"textarea",
        required:true,
        placeholder:isDone?"e.g. uv run pytest tests/test_runner.py → 12 passed in 0.4s":"e.g. Blocked on upstream auth API token approval",
        hint:isDone?"Evidence is permanently recorded in the activity log.":"Provide details so other agents or team members can unblock this."
      }]
    });
    if(!res)return;
    note=(res.note||"").trim();
    if(!note)return toast("Evidence note required");
  }
  const r=await api("POST","/api/task_state",{id,state:st,note});
  if(!r[0])toast("✗ "+r[1]);
  return;
}
if(ins){const[id,ph]=ins.dataset.ins.split("|");ui.addph=ph;ui.addat=id;save();return paint()}
if(!b)return;const a=b.dataset.act;
if(a==="pick-new-ms-due"){
  const cur=($("#new-ms-due")?$("#new-ms-due").value:"")||ymd(new Date());
  openDatePicker("New Milestone",cur,val=>{
    const inp=$("#new-ms-due");
    if(inp){inp.value=val;inp.dispatchEvent(new Event("input",{bubbles:true}))}
    toast("Due date selected: "+val);
  });
  return;
}
else if(a==="toggle-proj"){ui.projMenu=!ui.projMenu;return paint()}
else if(a==="toggle-clock"){ui.clockMode=(ui.clockMode==="sync"?"local":"sync");save();const el=$("#hdr-clock-txt");if(el)el.textContent=hdrClockTxt();const dc=$("#dock-clock");if(dc)dc.textContent=hdrClockTxt();toast(ui.clockMode==="sync"?"Clock: Sync age":"Clock: Live local time");return}
else if(a==="hub"){ui.tab="projects";ui.projMenu=false;if(location.pathname!=="/")history.pushState(null,"","/");save();return paint()}
else if(a==="delete-dashboard"){
  const pth=S.path||"",name=S.name||"";
  const res=await openDeleteProjectModal(name,pth);
  if(res&&res.confirmed){
    toast("Deleting dashboard for "+(name||res.slug)+"…");
    const[ok,er]=await api("POST","/api/project/delete",{path:pth,slug:res.slug,name:res.name,confirm:res.slug});
    if(ok){
      toast("Dashboard deleted successfully");
      try{const r=await fetch("/api/projects");if(r.ok)window.PROJECTS=await r.json()}catch(e){}
      history.pushState(null,"","/");
      ui.tab="projects";ui.projMenu=false;
      save();paint();
    }else toast("✗ "+er);
  }
  return;
}
else if(a==="delete-proj-card"){
  const pth=b.dataset.ppath||"",name=b.dataset.pname||"";
  const res=await openDeleteProjectModal(name,pth);
  if(res&&res.confirmed){
    toast("Deleting dashboard for "+(name||res.slug)+"…");
    const[ok,er]=await api("POST","/api/project/delete",{path:pth,slug:res.slug,name:res.name,confirm:res.slug});
    if(ok){
      toast("Dashboard deleted successfully");
      try{const r=await fetch("/api/projects");if(r.ok)window.PROJECTS=await r.json()}catch(e){}
      save();paint();
    }else toast("✗ "+er);
  }
  return;
}
else if(a==="onboard-new"){try{await navigator.clipboard.writeText("uv run trackmark onboard");toast("Copied onboarding command to clipboard")}catch(z){toast("Run: uv run trackmark onboard")}return}
else if(a==="discard-profile"||a==="discard-scope"||a==="discard-cfg"){paint();toast("Changes discarded")}
else if(a==="profile")show("psaved",await api("PUT","/api/profile",grab("data-pf")));else if(a==="brief")show("bsaved",await api("PUT","/api/brief",{text:$("[data-brief]").value}));
else if(a==="ms")show("msaved",await api("POST","/api/milestone",grab("data-ms")));else if(a==="save"){const o=grab("data-cfg");const r=await api("PUT","/api/config",o);show("saved",r);if(r[0]&&"exclude"in o){window.FILES=window.GRAPH=null;window.__ff=window.__gf=0}}
else if(a==="exp"||a==="col")document.querySelectorAll("#app details.ph").forEach(d=>d.open=a==="exp");
else if(a==="rescan"){const c=$("#cy");if(c&&c._cy){c._cy.destroy();c._cy=null;c._sig=null;c.innerHTML=""}const t=$("#tm");if(t)t.innerHTML="";window.FILES=window.GRAPH=null;window.__ff=window.__gf=0;paint()}
else if(a==="rescan-stack"){window.STACK=null;window.__sf=0;fetch("/api/stack?fresh=1").then(r=>r.json()).then(j=>{window.STACK=j;paint()})}
else if(a==="fit"){const c=$("#cy");if(c&&c._cy)c._cy.fit(c._cy.elements(":visible"),30)}
else if(a==="maprebuild"){window.MAPBUSY=true;paint();api("POST","/api/map/rebuild",{})}
else if(a==="commit"){const m=(ui.cm||"").replace(/["`$\\]/g,"").trim();if(!m)return toast("write a commit message first");runExec('git commit -m "'+m+'"')}
else if(a==="branch"||a==="tag"||a==="switch"||a==="merge"){const nm=a==="branch"?ui.nb:a==="tag"?ui.ntag:(ui.bs||(S.git||{}).branch);if(!/^[\w./-]+$/.test(nm||""))return toast("enter a valid name (letters, digits, . _ / -)");runExec(a==="branch"?"git switch -c "+nm:a==="tag"?"git tag "+nm:a==="switch"?"git switch "+nm:"git merge "+nm)}
else if(a==="runall"){const P=S.profile||{},ST=window.STACK||{commands:{}},ok=v=>v&&v!=="TODO";runAll([["Build","build"],["Test","test"],["Lint","lint"]].map(([L,k])=>ok(P[L])?P[L]:ST.commands[k]).filter(Boolean))}
else if(a==="forge"){fetch("/api/forge").then(r=>r.json()).then(j=>{window.FORGE=j;paint()})}
else if(a==="snap-off"){SNAP=null;paint()}else if(a==="unfocus"){ui.mfocus="";ui.mlevel="auto";save();paint()}
else if(a==="theme"){ui.theme=b.dataset.v;save();paint()}else if(a==="accent"){ui.accent=+b.dataset.v;save();paint()}
else if(a==="exclude"){putEx([...((S.config||{}).exclude||[]),b.dataset.p].filter((v,i,A)=>A.indexOf(v)===i))}
else if(a==="unexclude"){putEx(((S.config||{}).exclude||[]).filter(v=>v!==b.dataset.p))}
else if(a==="tmroot"){ui.tmroot=b.dataset.p;const i=$("#tminfo");if(i)delete i.dataset.pin;save();paint()}
else if(a==="hr"){ui.hr=b.dataset.v;save();paint()}else if(a==="origin"){ui.fo=b.dataset.v;save();paint()}else if(a==="lvl"){ui.ll=b.dataset.v;save();paint()}else if(a==="doc"){window.setDoc(b.dataset.v)}
else if(a==="toggle-doc-view"){ui.docRaw=(b.dataset.mode==="raw");paint()}
else if(a==="dep-type"){ui.depType=b.dataset.v;paint()}
else if(a==="dep-cat"){ui.depCat=b.dataset.v;paint()}
else if(a==="log-view"){window.setLogView(b.dataset.v)}
else if(a==="ticket-view"){window.setTicketView(b.dataset.v)}
else if(a==="addphase"){ui.addphase=true;paint()}else if(a==="addcancel"){ui.addphase=false;ui.addph="";ui.addat="";paint()}
else if(a==="addat"){ui.addph=b.dataset.ph;ui.addat="";paint()}
else if(a==="addtask"){if(!ui.nt.trim())return toast("write the task first");const r=await api("POST","/api/task",{phase:b.dataset.ph,text:ui.nt.trim(),est:ui.ne.trim(),after:ui.na,at:b.dataset.at});if(r[0]){ui.nt=ui.ne=ui.na="";ui.addph=ui.addat="";save();toast("task added to the plan file")}else toast("✗ "+r[1])}
else if(a==="addphasego"){const r=await api("POST","/api/phase",{id:(ui.pi||b.dataset.id).trim(),title:ui.pt.trim(),exit:ui.px.trim(),est:ui.pe.trim()});if(r[0]){ui.pi=ui.pt=ui.px=ui.pe="";ui.addphase=false;toast("phase added")}else toast("✗ "+r[1])}
else if(a==="hook-on"){const r=await api("POST","/api/hooks",{action:"install"});toast(r[0]?"commit-message rules enabled":"✗ "+r[1])}
else if(a==="hook-off"){const r=await api("POST","/api/hooks",{action:"remove"});toast(r[0]?"commit-message hook removed":"✗ "+r[1])}
else if(a==="save-commits"){
  const en=$("#cr-enabled")?$("#cr-enabled").checked:true,mx=+($("#cr-max")?$("#cr-max").value:72)||72;
  const mods=[...document.querySelectorAll("[data-crmod]:checked")].map(x=>x.dataset.crmod);
  const banned=($("#cr-banned")?$("#cr-banned").value:"").split(",").map(x=>x.trim()).filter(Boolean);
  const r=await api("PUT","/api/config",{commit_rules:{enabled:en,max_subject:mx,modules:mods,banned}});
  show("cr-saved",r);
}
else if(a==="save-voice"){
  const tone=$("#av-tone")?$("#av-tone").value:"direct",voice=$("#av-voice")?$("#av-voice").value:"concise",personality=$("#av-personality")?$("#av-personality").value:"pragmatic";
  const r=await api("PUT","/api/config",{agent_voice:{tone,voice,personality}});
  toast(r[0]?"Agent voice & tone saved":"✗ "+r[1]);
}
else if(a==="prompt"){try{const j=await(await fetch(apiProjUrl("/api/prompt"))).json();await navigator.clipboard.writeText(j.text);toast("planning prompt copied ("+Math.round(j.text.length/1000)+"k characters)")}catch(z){toast("copy failed")}}
else if(a==="ticket-add"){ui.addticket=true;paint()}
else if(a==="ticket-add-cancel"){ui.addticket=false;paint()}
else if(a==="ticket-open"){ui.ticketSel=b.dataset.id||"";save();paint()}
else if(a==="ticket-close"){ui.ticketSel="";save();paint()}
else if(a==="triage-group"){ui.triageGroup=b.dataset.v||"all";save();paint()}
else if(a==="ticket-add-go"){
  const title=(ui.nt_title||"").trim();
  if(!title)return toast("ticket title required");
  const[ok,er]=await api("POST","/api/ticket",{title,priority:ui.nt_prio||"P2",category:ui.nt_cat||"bug",sla:ui.nt_sla||"",task:ui.nt_task||"",description:ui.nt_desc||"",scope:ui.nt_scope||"",rationale:ui.nt_rationale||"",reporter:ui.nt_reporter||"",repro:ui.nt_repro||""});
  if(ok){ui.addticket=false;ui.nt_title="";ui.nt_cat="bug";ui.nt_sla="";ui.nt_task="";ui.nt_desc="";ui.nt_scope="";ui.nt_rationale="";ui.nt_reporter="";ui.nt_repro="";toast("ticket created with SLA target")}else toast("✗ "+er)
}
else if(a==="ticket-edit"){
  const tid=b.dataset.id,t=(S.tickets||[]).find(x=>x.id===tid)||{};const sc=t.scope||{};
  const res=await openFormModal({
    title:"Edit Ticket "+tid+" Context",sub:"Capture only what is known — leave unknown fields blank, they remain open.",
    submitText:"Save ticket",fields:[
      {name:"description",label:"What happened",type:"textarea",value:t.description||""},
      {name:"scope",label:"Affected scope (what/which)",value:sc.impact||"",placeholder:"component, flow, environment or users"},
      {name:"components",label:"Components (comma separated)",value:(sc.components||[]).join(", ")},
      {name:"files",label:"Affected files (comma separated)",value:(sc.files||[]).join(", "),placeholder:"src/auth.py, tests/test_auth.py"},
      {name:"rationale",label:"Why it matters / impact rationale",type:"textarea",value:t.rationale||""},
      {name:"repro",label:"How to reproduce",type:"textarea",value:t.repro||""},
      {name:"reporter",label:"Reporter (who)",value:t.reporter||""},
      {name:"awaiting",label:"Waiting on user? (blank/yes/user or note)",value:(t.extra||{}).awaiting||""},
      {name:"fields",label:"Custom fields (one key=value per line)",type:"textarea",value:Object.entries(t.extra||{}).filter(([k])=>k!=="awaiting").map(([k,v])=>k+"="+v).join("\n")}
    ]});
  if(!res)return;
  const fieldsObj={};String(res.fields||"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean).forEach(s=>{const i=s.indexOf("=");if(i>0)fieldsObj[s.slice(0,i).trim()]=s.slice(i+1).trim()});
  const awaiting=String(res.awaiting||"").trim();if(awaiting)fieldsObj.awaiting=awaiting;
  const[ok,er]=await api("POST","/api/ticket/update",{id:tid,description:res.description,scope:res.scope,components:res.components,files:res.files,rationale:res.rationale,repro:res.repro,reporter:res.reporter,fields:fieldsObj});
  toast(ok?"Ticket "+tid+" context updated":"✗ "+er)
}
else if(a==="ticket-comment"){
  const tid=b.dataset.id;
  const res=await openFormModal({title:"Comment on "+tid,sub:"Visible in the ticket timeline and audit log",submitText:"Add comment",fields:[{name:"text",label:"Comment",type:"textarea",required:true,placeholder:"Share findings, decisions, or next steps"}]});
  if(!res||!String(res.text||"").trim())return;
  const[ok,er]=await api("POST","/api/ticket/comment",{id:tid,text:res.text});
  toast(ok?"Comment added":"✗ "+er)
}
else if(a==="ticket-wip"){
  const tid=b.dataset.id;
  const[ok,er]=await api("POST","/api/ticket/state",{id:tid,status:"wip"});
  if(!ok)toast("✗ "+er)
}
else if(a==="ticket-resolve"){
  const tid=b.dataset.id;
  const res=await openFormModal({
    title:"Resolve Ticket "+tid,
    sub:"Provide verification evidence; optional root cause, fix and risk become the resolution report",
    submitText:"Resolve Ticket",
    fields:[
      {
        name:"note",
        label:"Resolution Evidence",
        type:"textarea",
        required:true,
        placeholder:"What was tested / verified? (e.g. Ran test suite; verified zero regressions)",
        hint:"Resolution evidence note is required for audit trail."
      },
      {
        name:"root_cause",
        label:"Root cause (optional)",
        type:"text",
        placeholder:"e.g. Cookie path ignored the base URL prefix"
      },
      {
        name:"fix",
        label:"Fix applied (optional)",
        type:"text",
        placeholder:"e.g. Normalize the cookie path before setting it"
      },
      {
        name:"verification",
        label:"Verification run (optional)",
        type:"text",
        placeholder:"e.g. pytest -q -> 35 passed"
      },
      {
        name:"risk",
        label:"Residual risk (optional)",
        type:"text",
        placeholder:"e.g. None, or follow-up needed"
      },
      {
        name:"task",
        label:"Linked Task ID or Commit (optional)",
        type:"text",
        placeholder:"e.g. P1.03 or commit hash",
        hint:"Cross-references this resolution with a plan task or git commit."
      }
    ]
  });
  if(!res)return;
  const note=(res.note||"").trim();
  const task=(res.task||"").trim();
  if(!note)return toast("Resolution evidence note required");
  const[ok,er]=await api("POST","/api/ticket/resolve",{id:tid,note,task,root_cause:res.root_cause||"",fix:res.fix||"",verification:res.verification||"",risk:res.risk||""});
  if(ok)toast("Ticket "+tid+" marked resolved");else toast("✗ "+er)
}
else if(a==="dept-add"){
  const res=await openFormModal({title:"Add department",sub:"A fictional team grouping for agent identities",submitText:"Add department",fields:[{name:"name",label:"Department name",required:true,placeholder:"e.g. Platform"},{name:"description",label:"Description (optional)",type:"textarea",rows:2,placeholder:"What this department owns"}]});
  if(!res||!String(res.name||"").trim())return;const CAT=S.agentCatalog||{agents:[],departments:[]};
  await putCatalog({departments:[...(CAT.departments||[]),{name:res.name,description:res.description||""}],agents:CAT.agents||[]},"Department added")
}
else if(a==="dept-edit"){
  const did=b.dataset.id,CAT=S.agentCatalog||{agents:[],departments:[]},cur=(CAT.departments||[]).find(d=>d.id===did);if(!cur)return;
  const res=await openFormModal({title:"Edit department "+cur.name,sub:"Rename or describe the department",submitText:"Save department",fields:[{name:"name",label:"Department name",required:true,value:cur.name},{name:"description",label:"Description (optional)",type:"textarea",rows:2,value:cur.description||""}]});
  if(!res||!String(res.name||"").trim())return;
  await putCatalog({departments:(CAT.departments||[]).map(d=>d.id===did?{...d,name:res.name,description:res.description||""}:d),agents:CAT.agents||[]},"Department updated")
}
else if(a==="dept-del"){
  const did=b.dataset.id,CAT=S.agentCatalog||{agents:[],departments:[]},cur=(CAT.departments||[]).find(d=>d.id===did);if(!cur)return;
  const res=await openFormModal({title:"Remove department "+cur.name,sub:"Agents in this department move to Unassigned.",submitText:"Remove department",fields:[]});
  if(!res)return;
  await putCatalog({departments:(CAT.departments||[]).filter(d=>d.id!==did),agents:CAT.agents||[]},"Department removed")
}
else if(a==="agent-add"||a==="agent-edit"){
  const CAT=S.agentCatalog||{agents:[],departments:[]},DP=CAT.departments||[],AG=CAT.agents||[];
  const editing=a==="agent-edit",cur=editing?AG.find(x=>x.id===b.dataset.id):null;if(editing&&!cur)return;
  const defDept=cur?cur.department:(DP.find(d=>d.id==="engineering")||DP[0]||{}).id||"";
  const res=await openFormModal({title:editing?"Edit identity "+cur.name:"Add agent identity",sub:"Work-context fields only — no gender metadata is collected or inferred.",submitText:editing?"Save identity":"Add identity",fields:[
    {name:"name",label:"Display name",required:true,value:cur?cur.name:"",placeholder:"e.g. Nova Reed"},
    {name:"role",label:"Role",value:cur?cur.role:"",placeholder:"e.g. Builder"},
    {name:"department",label:"Department",type:"select",value:defDept,options:DP.map(d=>({value:d.id,label:d.name}))},
    {name:"status",label:"Status",type:"select",value:cur?cur.status:"active",options:[{value:"active",label:"active"},{value:"paused",label:"paused"},{value:"retired",label:"retired"}]},
    {name:"focus",label:"Focus",value:cur?cur.focus:"",placeholder:"What this identity works on"},
    {name:"notes",label:"Notes (optional)",type:"textarea",rows:2,value:cur?cur.notes:""}
  ]});
  if(!res||!String(res.name||"").trim())return;
  const item={...((cur)||{}),name:res.name,role:res.role||"",department:res.department||"",status:res.status||"active",focus:res.focus||"",notes:res.notes||""};
  await putCatalog({departments:DP,agents:editing?AG.map(x=>x.id===cur.id?item:x):[...AG,item]},editing?"Agent identity updated":"Agent identity added")
}
else if(a==="agent-del"){
  const id=b.dataset.id,CAT=S.agentCatalog||{agents:[],departments:[]},cur=(CAT.agents||[]).find(x=>x.id===id);if(!cur)return;
  const res=await openFormModal({title:"Remove identity "+cur.name,sub:"Past log rows stay under their recorded agent label.",submitText:"Remove identity",fields:[]});
  if(!res)return;
  await putCatalog({departments:CAT.departments||[],agents:(CAT.agents||[]).filter(x=>x.id!==id)},"Agent identity removed")
}
else if(a==="agents-reset"){
  const res=await openFormModal({title:"Reset agent catalog",sub:"Restore the fictional default departments and identities.",submitText:"Reset catalog",fields:[]});
  if(res)await putCatalog({},"Agent catalog reset to defaults")
}
else if(a==="panel"){const p=b.dataset.panel;ui.panel=ui.panel===p?"":p;if(ui.panel==="logs"&&!ui.logView)ui.logView="logs";save();paint()}
else if(a==="dock-calendar"){openDatePicker("",ymd(new Date()),()=>{})}
else if(a==="files-view"){ui.filesView=b.dataset.v==="tree"?"tree":"treemap";save();paint()}
else if(a==="panel-tall"){ui.panelH=ui.panelH>380?300:Math.min(Math.round(innerHeight*0.62),640);save();paint()}
else if(a==="panel-close"){ui.panel="";save();paint()}
else if(a==="dev-run"){const c=(ui.devCmd||"").trim();if(c)runExec(c)}
else if(a==="dev-sel"){ui.devRunSel=b.dataset.cmd||"";save();paint()}
else if(a==="map-view"){ui.mapView=b.dataset.v||"graph";save();paint()}
else if(a==="map-sev"){ui.mapSev=b.dataset.v||"all";save();paint()}
else if(a==="pal")openPal()};
$("#app").addEventListener("click",appClick);$("#bpanel").addEventListener("click",appClick);
const onUiInput=x=>{const t=x.target,k=t.dataset.ui;if(k){ui[k]=t.type==="checkbox"?t.checked:t.value;save();paint()}};
const onUiToggle=x=>{const d=x.target;if(d.classList&&d.classList.contains("lr")){const id=d.dataset.k;if(d.open){window.LX.add(id);loadLog(id);paint()}else window.LX.delete(id)}};
$("#app").addEventListener("keydown",x=>{if(x.key==="Enter"&&x.target&&x.target.dataset&&x.target.dataset.ui==="devCmd"){x.preventDefault();const c=(ui.devCmd||"").trim();if(c)runExec(c)}});
$("#app").addEventListener("input",onUiInput);$("#bpanel").addEventListener("input",onUiInput);
$("#app").addEventListener("toggle",onUiToggle,true);$("#bpanel").addEventListener("toggle",onUiToggle,true);
$("#app").addEventListener("mouseover",x=>{const c=x.target.closest(".gh i[data-d]"),i=$("#hminfo");if(c&&i)i.textContent=(+c.dataset.n?c.dataset.n+" commit"+(c.dataset.n==="1"?"":"s"):"no commits")+" \u00b7 "+c.dataset.d+(c.dataset.s?" \u00b7 "+c.dataset.s:"")});
const bpTall=$("#bp-tall"),bpClose=$("#bp-close"),bpGrip=$("#bp-grip");
if(bpTall)bpTall.addEventListener("click",()=>{ui.panelH=ui.panelH>380?300:Math.min(Math.round(innerHeight*0.62),640);save();paint()});
if(bpClose)bpClose.addEventListener("click",()=>{ui.panel="";save();paint()});
let bpDrag=null;
if(bpGrip){
  bpGrip.addEventListener("pointerdown",e=>{bpDrag={y:e.clientY,h:ui.panelH||320};document.body.style.userSelect="none";try{bpGrip.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()});
  addEventListener("pointermove",e=>{if(!bpDrag)return;const h=Math.max(170,Math.min(Math.round(innerHeight*0.78),bpDrag.h+bpDrag.y-e.clientY));ui.panelH=Math.round(h);const bp=$("#bpanel");if(bp)bp.style.height=ui.panelH+"px";document.body.style.setProperty("--bph",ui.panelH+"px")});
  addEventListener("pointerup",()=>{if(bpDrag){bpDrag=null;document.body.style.userSelect="";save()}});
}
addEventListener("keydown",x=>{
  if(!$("#dp-modal").hidden&&x.key==="Escape"){closeDatePicker();return}
  if(!$("#form-modal").hidden&&x.key==="Escape"){closeFormModal(null);return}
  if(/INPUT|TEXTAREA|SELECT/.test(x.target.tagName)||x.target.closest(".xterm")||x.ctrlKey||x.metaKey||x.altKey||!window.TABS||!$("#pal").hidden)return;
  if(x.key>="1"&&x.key<="9"&&TABS[x.key-1]){ui.tab=TABS[x.key-1];save();paint()}else if(x.key==="/"){const i=document.querySelector("input[type=search]");if(i){x.preventDefault();i.focus()}}else if(x.key==="t"){ui.theme={light:"dark",dark:"auto",auto:"light"}[ui.theme]||"light";save();paint()}
});
let es=null;
const sync=()=>{
  fetch(apiProjUrl("/api/state")).then(r=>r.json()).then(s=>{
    const cur=getProjSlug();
    if(cur&&s.name&&s.name.toLowerCase().replace(/[\s_-]+/g,"")!==cur.toLowerCase().replace(/[\s_-]+/g,""))return;
    S=s;paint();
  });
};
window.setupEvents=function(){
  if(es){es.close();es=null}
  es=new EventSource(apiProjUrl("/events"));
  es.onopen=()=>{ui.live=true;sync();fetch(apiProjUrl("/api/runs")).then(r=>r.json()).then(j=>{window.RUNS=j;paint()}).catch(()=>{})};
  es.onerror=()=>{ui.live=false;paint()};
  es.addEventListener("state",m=>{
    const s=JSON.parse(m.data);
    const cur=getProjSlug();
    if(cur&&s.name&&s.name.toLowerCase().replace(/[\s_-]+/g,"")!==cur.toLowerCase().replace(/[\s_-]+/g,""))return;
    S=s;paint();
  });
  es.addEventListener("run",m=>{const r=JSON.parse(m.data);const prev=window.RUNS[r.cmd];const start=r.start||(prev&&prev.start)||Date.now();window.RUNS[r.cmd]={...r,start};actFeed(window.RUNS[r.cmd]);setLast(r.cmd);clearTimeout(window.__rt);window.__rt=setTimeout(paint,r.state==="running"?100:0)});
  es.addEventListener("map",()=>{window.MAPBUSY=false;window.GRAPH=null;window.__gf=0;const c=$("#cy");if(c&&c._cy){c._cy.destroy();c._cy=null;c._sig=null;c.innerHTML=""}paint()});
  es.addEventListener("html",m=>hot(JSON.parse(m.data)));
  es.addEventListener("projects",m=>{window.PROJECTS=JSON.parse(m.data);paint()});
};
const loadRes=()=>{fetch(apiProjUrl("/api/resources")).then(r=>r.json()).then(j=>{window.RES=j;const el=$("#dock-res");if(el)el.innerHTML=resTxt()}).catch(()=>{})};
setupEvents();
loadRes();
if(!window.__resTimer)window.__resTimer=setInterval(loadRes,5000);

}
