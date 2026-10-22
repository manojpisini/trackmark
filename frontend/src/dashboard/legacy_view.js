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
<div class="c"><h3>${ic("log")}Recent activity<span class="sp"></span><button class="gh2" data-tab="log">all logs</button></h3>${S.log.slice(0,7).map(r=>`<div class="fl" data-k="ra${e(r.id)}">${lvC(r.lvl)}<code>${e(r.s)}</code><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${cd(r.n)}</span><span class="m" data-live-ago="${e(r.t)}">${ago(r.t)}</span></div>`).join("")||'<div class="m" style="padding:24px 0;text-align:center">No log rows yet.</div>'}</div>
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
tickets:()=>{const curView=(window.ui&&window.ui.ticketView)||ui.ticketView||"tickets";const D=window.DOCS||{};const q=(ui.tq||"").toLowerCase(),f=ui.tf||"all",p_filt=ui.tp||"all";
const list=(S.tickets||[]).filter(t=>{
  if(f==="active"&&t.status!=="open"&&t.status!=="wip")return false;
  if(f!=="all"&&f!=="active"&&t.status!==f)return false;
  if(p_filt!=="all"&&t.priority!==p_filt)return false;
  if(q&&!(t.id+" "+t.title+" "+t.evidence+" "+(t.task||"")).toLowerCase().includes(q))return false;
  return true;
});
const prio_cls={P0:"b",P1:"w",P2:"a",P3:"m"};
const viewBar=`<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px">
  <div class="seg" role="group" aria-label="ticket view">
    <button type="button" class="${curView==='tickets'?'on':''}" data-act="ticket-view" data-v="tickets">${ic("tickets")} SLA Tickets (${(S.tickets||[]).length})</button>
    <button type="button" class="${curView==='blockers'?'on':''}" data-act="ticket-view" data-v="blockers">${ic("bug")} Blockers Register</button>
  </div>
  ${curView==='tickets'?`<button class="pri" data-act="ticket-add">${ic("plus")}New Ticket</button>`:`<span class="m mono" style="font-size:11.5px">.tm/docs/BLOCKERS.md</span>`}
</div>`;
if(curView==="blockers"){
  if(!window.DOCS){
    return viewBar + `<div class="c m" style="padding:32px 16px;text-align:center"><div style="font-size:24px;margin-bottom:6px">${ic("bug")}</div><b>Loading blockers data…</b></div>`;
  }
  return viewBar + renderBlockers((D["BLOCKERS.md"]&&D["BLOCKERS.md"].text)||"");
}
const emptyTickets = `<div style="padding:36px 16px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font-size:26px;margin-bottom:8px">${ic("tickets")}</div><b style="font-size:13px;color:var(--t)">No Tickets Found</b><p class="m" style="margin:6px auto 14px;font-size:12px;max-width:440px">${q||f!=="all"||p_filt!=="all"?"No tickets matched your filter criteria.":"No tickets have been recorded yet. Track bugs, tasks, or SLA timers with automated breach warnings."}</p>${!ui.addticket?`<button class="pri sm" data-act="ticket-add" style="align-self:center;display:inline-flex;width:fit-content;margin:0 auto;padding:6px 16px">${ic("plus")}Create Ticket</button>`:""}</div>`;
return viewBar+`<div class="g k">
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
  </div>
  <div style="display:flex;gap:8px;margin-top:8px">
    <button class="pri" data-act="ticket-add-go">Create Ticket</button>
    <button class="gh2" data-act="ticket-add-cancel">Cancel</button>
  </div>
</div>`:""}
<div class="c hl" style="margin-top:10px">
  <h3>${ic("tickets")}Tickets Register &amp; SLA Status</h3>
  ${list.length?list.map(t=>{
    const sla_badge = t.sla_status==="breached"?`<span class="chip b s-late" title="SLA Breached">⚠️ ${e(t.rem)}</span>`:
                      t.sla_status==="at-risk"?`<span class="chip w s-at-risk" title="SLA At Risk (<20% left)">⏳ ${e(t.rem)}</span>`:
                      t.sla_status==="met"?`<span class="chip ok s-done" title="SLA Met">✓ SLA met</span>`:
                      `<span class="chip ok s-on-track" title="SLA On Track">✓ ${e(t.rem)}</span>`;
    return`<div class="tk ${t.status==="resolved"?"done":t.status==="wip"?"wip":""}" style="grid-template-columns:24px 68px 46px 1fr auto;align-items:center;padding:8px 12px">
      <span class="st">${t.status==="resolved"?"●":t.status==="wip"?"◐":"○"}</span>
      <code>${e(t.id)}</code>
      <b class="${prio_cls[t.priority]||'m'} mono">${e(t.priority)}</b>
      <div style="min-width:0;overflow:hidden">
        <div style="font-weight:600">${e(t.title)} ${t.task?`<span class="chip">${e(t.task)}</span>`:""}</div>
        <div class="m" style="font-size:11px;margin-top:2px">Created ${e(t.created)} by <b>${e(t.by||'agent')}</b> · Target: ${e(t.target)} (${e(t.sla)})${t.resolved?" · Resolved: "+e(t.resolved):""}</div>
        ${t.evidence?`<div class="n ok" style="margin-top:3px;font-size:11.5px"><b>Resolution:</b> ${cd(t.evidence)}</div>`:""}
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        ${sla_badge}
        <span class="chip ${t.status==="resolved"?"ok":t.status==="wip"?"w":"m"}">${e(t.status)}</span>
        ${t.status!=="resolved"?`
          <div class="btns">
            ${t.status!=="wip"?`<button class="gh2 sm" data-act="ticket-wip" data-id="${e(t.id)}">Start</button>`:""}
            <button class="cmd sm" data-act="ticket-resolve" data-id="${e(t.id)}" title="Resolve ticket with evidence note">Resolve</button>
          </div>`:""}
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
            <div><b class="mono" style="font-size:11.5px">${e(name)}</b>: <code class="m">${e(cmd)}</code></div>
            <button class="cmd sm" data-exec="${e(cmd)}" style="padding:2px 8px">${ic("play")}run</button>
          </div>`).join("")}
        </div>
      </div>`:''}
    </div>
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
<div class="c"><h3>${ic("git")}Pull requests &amp; CI<span class="sp"></span><button class="gh2" data-act="forge">${ic("refresh")}${F?"refresh":"load"}</button></h3>${!F?'<span class="m">Uses the GitHub CLI (<code>gh</code>) when installed and logged in.</span>':!F.ok?`<div class="warnb c" style="padding:8px 10px">${e(F.why)}</div>`:(F.prs.map(p=>`<div class="pr" data-k="pr${p.n}"><span><b class="a">#${p.n}</b> ${e(p.t)}</span><span class="chip s-${p.ci==="passing"?"done":p.ci==="failing"?"blocked":p.ci==="pending"?"wip":"info"}">${p.ci==="passing"?"✓":p.ci==="failing"?"✕":"●"} ${p.ci}</span><span class="s"><span class="pill">${e(p.b)}</span>${p.draft?'<span class="pill tg">draft</span>':""}</span></div>`).join("")||'<span class="m">no open pull requests</span>')}</div></div>`},
files:()=>{const ex=C.exclude||[],parts=(ui.tmroot||"").split("/").filter(Boolean),crumbs=`<button class="gh2" data-act="tmroot" data-p="">${ic("files")}root</button>${parts.map((x,i)=>`<button class="gh2" data-act="tmroot" data-p="${e(parts.slice(0,i+1).join("/"))}">${e(x)}</button>`).join("")}`,
tree=(nd,dp,pa="")=>[...(nd.children||[])].sort((a,b2)=>(!!b2.children-!!a.children)||b2.size-a.size).slice(0,400).map(c=>{const p=(pa+"/"+c.name).replace(/^\//,"");return c.children?`<details data-k="d${e(p)}" class="tr"><summary><span class="cv">▸</span>${ic("folder","fo")}<span>${e(c.name)}</span><span class="sp"></span><span class="m mono">${hs(c.size)}</span><button class="xb" data-act="exclude" data-p="${e(p)}/" title="exclude from TrackMark" aria-label="exclude ${e(p)}">${ic("x")}</button></summary><div class="in">${dp<8?tree(c,dp+1,p):""}</div></details>`:`<div class="fl" data-k="f${e(p)}">${ic("file","","color:"+(ftype(c.name,p,c.size).c))}<span${c.agg?' class="m"':""}>${e(c.name)}</span><span class="sp"></span><span class="m mono">${hs(c.size)}</span>${c.agg?"":`<button class="xb" data-act="exclude" data-p="${e(p)}" title="exclude from TrackMark" aria-label="exclude ${e(p)}">${ic("x")}</button>`}</div>`}).join("");
return!window.FILES?'<div class="c m">Scanning project…</div>':`<div class="c hl"><h3>${ic("files")}Size treemap · ${hs(FILES.size)}<span class="sp"></span><select data-ui="tmc" aria-label="colour by"><option value="type"${ui.tmc==="type"?" selected":""}>colour by file type</option><option value="lang"${ui.tmc==="lang"?" selected":""}>colour by language</option><option value="dir"${ui.tmc==="dir"?" selected":""}>colour by folder</option></select><button class="gh2" data-act="rescan">${ic("refresh")}rescan</button></h3><div class="bar2">${crumbs}<span class="m" style="font-size:11px">click a folder label to zoom · click a tile to inspect</span></div><div id="tm" data-hold class="tm"></div><div class="leg" id="tmleg" data-hold></div><div class="m mono" id="tminfo" data-hold style="margin-top:6px;min-height:20px">hover a tile</div></div>
${ex.length?`<div class="c"><h3>Excluded from TrackMark</h3><div class="lv">${ex.map(x=>`<span class="chip">${e(x)}<button class="xb" style="opacity:1" data-act="unexclude" data-p="${e(x)}" aria-label="remove exclusion ${e(x)}">${ic("x")}</button></span>`).join("")}</div><span class="m">Hidden from the tree, treemap and map. Agents can still read these if you ask them to.</span></div>`:""}
<div class="c"><h3>${ic("folder")}File tree</h3>${tree(FILES,0)}</div>`},
map:()=>{const g=window.GRAPH,M=g&&g.meta;let h=`<div class="c hl"><h3>${ic("map")}Dependency map${g?" · "+g.nodes.length+" files · "+g.edges.length+" links":" · loading…"}</h3>${M?`<div class="m" style="margin-bottom:8px;font-size:11.5px">Built by <b>${e(M.by)}</b> ${ago(M.generated.replace("T"," "))} in ${M.seconds}s${M.overrides?" · with agent/user overrides":""} · the browser only draws this prepared file ${window.MAPBUSY?'<span class="chip s-wip">rebuilding…</span>':""}</div>`:""}<div class="bar2"><input type="search" data-ui="mq" placeholder="find file…" value="${e(ui.mq)}" aria-label="find file"><select data-ui="mlevel" aria-label="level">${[["auto","auto level"],["dir","folders"],["file","files"]].map(([v,l])=>`<option value="${v}"${v===ui.mlevel?" selected":""}>${l}</option>`).join("")}</select><select data-ui="ml" aria-label="layout">${[["preset","precomputed"],["cose","force (≤200)"],["concentric","concentric"],["breadthfirst","tree"],["grid","grid"]].map(([v,l])=>`<option value="${v}"${v===ui.ml?" selected":""}>${l}</option>`).join("")}</select><label class="m ck"><input type="checkbox" data-ui="miso"${ui.miso?" checked":""}> isolated</label><label class="m ck"><input type="checkbox" data-ui="mlab"${ui.mlab?" checked":""}> labels</label>${ui.mfocus?`<button class="gh2" data-act="unfocus">${ic("x")}${e(ui.mfocus)}</button>`:""}<span class="sp"></span><button class="gh2" data-act="fit">${ic("search")}fit</button><button class="gh2" data-act="maprebuild">${ic("refresh")}rebuild</button></div><div id="cy" data-hold class="cy"></div><div class="m mono" id="cyinfo" data-hold style="margin-top:6px">…</div></div>`;
if(g){const fi={},fo={};g.edges.forEach(([a,b2])=>{fo[a]=(fo[a]||0)+1;fi[b2]=(fi[b2]||0)+1});const top=o=>Object.entries(o).sort((x,y)=>y[1]-x[1]).slice(0,6).map(([k,v])=>`<div class="fl" data-k="h${e(k)}"><span>${e(k)}</span><span class="sp"></span><b class="mono">${v}</b></div>`).join("")||'<span class="m">none</span>',lst=(a,f)=>a.length?a.slice(0,6).map(f).join(""):'<span class="ok">none ✓</span>';
h+=`<div class="g two" style="margin-top:10px"><div class="c"><h3>Most imported (fan-in)</h3>${top(fi)}</div><div class="c"><h3>Imports the most (fan-out)</h3>${top(fo)}</div>
<div class="c ${(g.cycles||[]).length?"warnb":""}"><h3>Import cycles · ${(g.cycles||[]).length}</h3>${lst(g.cycles||[],(c,i)=>`<div class="fl" data-k="cy${i}"><span>${c.length} files: ${c.slice(0,3).map(e).join(" → ")}${c.length>3?" …":""}</span></div>`)}</div>
<div class="c ${(g.violations||[]).length?"warnb":""}"><h3>Architecture rule violations · ${(g.violations||[]).length}</h3>${lst(g.violations||[],([a,b2,w2],i)=>`<div class="fl" data-k="vi${i}"><span>${e(a)} → ${e(b2)}</span><span class="sp"></span><span class="m">${e(w2)}</span></div>`)}</div>
<div class="c"><h3>Orphans (dead-code candidates) · ${(g.orphans||[]).length}</h3>${lst(g.orphans||[],(o,i)=>`<div class="fl" data-k="or${i}"><span>${e(o)}</span></div>`)}</div>
<div class="c"><h3>Languages</h3>${g.langs.map(l=>`<span class="chip" style="border-color:${PAL[g.langs.indexOf(l)%PAL.length]}">${e(l)}</span> `).join("")}</div></div>`}return h},
terminal:()=>C.terminal_mode==="off"?`<div class="c hl"><h3>${ic("terminal")}Terminal is off</h3><p class="m" style="margin:0 0 8px">Interactive web shells are disabled by default for localhost security. Start TrackMark with <code>tm serve --terminal</code> for a session shell, or enable the read-only activity stream in <b>Settings → Dashboard</b>.</p></div>`:"",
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
<label data-k="lbl-cfg-rl" style="grid-column:1/-1">Architecture rules — JSON list, checked by <code>doctor</code> and shown on the map<textarea data-k="cfg-rules" data-cfg="rules" rows="2" placeholder='[{"from":"ui/*","to":"db/*","why":"UI must not touch the DB"}]'>${e(JSON.stringify(C.rules||[]))}</textarea></label><label data-k="lbl-cfg-tmode">Terminal<select data-k="cfg-terminal_mode" data-cfg="terminal_mode"><option value="rw"${(C.terminal_mode||"rw")==="rw"?" selected":""}>interactive shell + activity log</option><option value="ro"${C.terminal_mode==="ro"?" selected":""}>read-only activity log</option><option value="off"${C.terminal_mode==="off"?" selected":""}>off</option></select></label></div><div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px"><span class="m" id="saved" data-hold></span><button class="gh2" data-act="discard-cfg">Discard</button><button class="pri" data-act="save">Save</button></div></div>
<div class="c" style="border:1px solid color-mix(in srgb,var(--b) 35%,var(--l));border-left:3px solid var(--b);margin-top:14px"><h3 style="color:var(--b);margin:0 0 6px">${ic("warn")}Danger Zone</h3><div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px"><div><div style="font-weight:600;color:var(--t)">Delete Project Dashboard</div><div class="m" style="font-size:11.5px;margin-top:2px">Permanently remove the <code>.tm</code> dashboard directory and unregister <b>${e(S.name)}</b> from the Projects Hub. Your codebase and git history remain intact.</div></div><button type="button" class="gh2" style="color:var(--b);border-color:color-mix(in srgb,var(--b) 45%,var(--l));white-space:nowrap" data-act="delete-dashboard">${ic("x")}Delete Dashboard</button></div></div>`,
help:()=>`<div class="c hl"><h3>${ic("settings")}Keyboard</h3>${[["Ctrl K","command palette"],["1 – 9","switch tab"],["/","focus search"],["t","cycle theme"]].map(([k,x])=>`<div class="kb"><code>${k}</code><span class="m">${x}</span></div>`).join("")}</div>
<div class="c"><h3>Agent cheat-sheet</h3>${cheat(tmc+" context --since-handoff --budget","token-lean session primer with measured token budget")}${cheat(tmc+" next 3","ready tasks (dependencies met)")}${cheat(tmc+" claim ID --agent NAME --ttl 2h","claim a task lease so parallel agents don't collide")}${cheat(tmc+" set ID '~' --agent NAME --note \"plan\"","start a task")}${cheat(tmc+" set ID x --run --files a.py --agent NAME","finish: runs tests, writes SHA-256 evidence receipt")}${cheat(tmc+" add P1 \"Verb + artifact + check\" --after P1.01 --est 2h","new task (origin: agent)")}${cheat(tmc+" ticket add \"Issue\" --priority P1 --category security","open a triage ticket (bug/error/security/perf/ops)")}${cheat(tmc+" log --level warn --detail @.tm/docs/LOG_ENTRY.md \"note\"","log with level and expandable detail")}${cheat(tmc+" ingest","turn the filled .tm/docs templates into plan data")}${cheat(tmc+" archive","archive completed phases out of PLAN.md")}${cheat(tmc+" check --strict","CI gate: sync + lint + fresh evidence verification")}${cheat(tmc+" export --json","export full state JSON (api_version 1.0)")}${cheat(tmc+" doctor","verify the whole setup")}</div>
<div class="c"><h3>How TrackMark labels things</h3><div class="kb"><code>P1</code><span class="m">phase ID · <code>P1.02</code> task ID · <code>L-0042</code> log ID — permanent, never reused</span></div><div class="lv" style="margin-top:6px">${OR.map(k=>`<span class="chip o-${k}">${k}</span>`).join("")}<span class="m">origin: <b>initial</b> from the template · <b>user</b> added in the dashboard · <b>agent</b> added by an AI/CLI · <b>import</b> created by ingest/seed from documents</span></div><div class="lv" style="margin-top:8px">${["info","ok","warn","error"].map(k=>`<span class="chip s-${k}">${ic(lvI[k])}${k}</span>`).join("")}<span class="m">log levels</span></div></div>`}[ui.ss]();
return`<div class="sub">${[["profile","Profile & stack"],["appearance","Appearance"],["scope","Scope & exclusions"],["dashboard","Dashboard"],["help","Shortcuts & tips"]].map(([k,l])=>`<button data-ss="${k}" class="${k===ui.ss?"on":""}">${l}</button>`).join("")}</div>${body}`}};
const ORDER=["overview","tasks","tickets","plan","dev","log","git","files","map","terminal","settings"];window.TABS=ORDER;
const isHub=ui.tab==="projects",pjs=window.PROJECTS||[],showPjs=pjs.slice(0,5),remPjs=pjs.length-showPjs.length;
const hdr=isHub?`<header><div class="brand-box"><span class="tm-brand" data-act="hub" title="Projects Hub">${LOGO(22,20)}<span>track<b style="color:var(--a)">mark</b></span></span><span class="brand-sep">/</span><span class="proj-hub-tag">Projects Hub</span></div><button class="chip live-chip" data-act="toggle-clock" title="Click to toggle: Live Clock (HH:MM:SS) ↔ Sync Age" aria-label="clock mode"><span class="dot${ui.live?" on":""}"></span><span id="hdr-clock-txt">${hdrClockTxt()}</span></button><span class="sp"></span><button class="gh2" data-act="pal" aria-label="open command palette">${ic("search")}Ctrl K</button></header>`
:`<header><div class="brand-box"><span class="tm-brand" data-act="hub" title="Projects Hub">${LOGO(22,20)}<span>track<b style="color:var(--a)">mark</b></span></span><span class="brand-sep">/</span><div class="proj-select-wrap"><button class="proj-btn" data-act="toggle-proj" title="Switch project or view all"><b>${e(S.name)}</b> <span class="m">▾</span></button><div class="proj-pop ${ui.projMenu?'':'hide'}"><div class="proj-pop-head">Projects (${pjs.length})</div><div class="proj-pop-list">${showPjs.map(p=>`<div class="proj-pop-item ${p.path===S.path||p.is_current?'cur':''}" data-switch="${e(p.path)}"><div style="display:flex;align-items:center;justify-content:space-between;width:100%"><b>${e(p.name)}</b>${p.running&&p.port?`<span class="chip ok" style="font-size:9.5px;padding:0 5px">:${p.port}</span>`:''}</div><span>${e(p.path)}</span></div>`).join("")}</div><div class="proj-pop-foot" style="display:flex;gap:6px"><button class="gh2 sm" data-act="hub" style="flex:1;justify-content:center">${ic("projects")}All Projects${remPjs>0?` (${pjs.length})`:''}</button><button class="gh2 sm" data-act="delete-dashboard" title="Delete current project dashboard" style="color:var(--b);border-color:color-mix(in srgb,var(--b) 30%,var(--l))">${ic("x")}</button></div></div></div></div>${G.ok?`<span class="chip">${ic("git")}${e(G.branch)}${G.dirty?" *":""}</span>`:""}<button class="chip live-chip" data-act="toggle-clock" title="Click to toggle: Live Clock (HH:MM:SS) ↔ Sync Age" aria-label="clock mode"><span class="dot${ui.live?" on":""}"></span><span id="hdr-clock-txt">${hdrClockTxt()}</span></button><span class="sp"></span><button class="gh2" data-act="hub" title="All Projects Hub">${ic("projects")}Projects</button><button class="gh2" data-act="pal" aria-label="open command palette">${ic("search")}Ctrl K</button></header>`;
const nav=isHub?'':`<nav role="tablist">${ORDER.map((k,i)=>`<button role="tab" aria-selected="${k===ui.tab}" data-tab="${k}" title="key ${i+1}" class="${k===ui.tab?"on":""}">${ic(k)}${k}${k==="tasks"&&w?`<small class="w">${w}</small>`:k==="overview"&&b?`<small class="b">${b}</small>`:k==="tickets"&&tk_breached?`<small class="b">${tk_breached} breached</small>`:k==="tickets"&&tk_open?`<small class="w">${tk_open}</small>`:k==="log"&&lc.error?`<small class="b">${lc.error}</small>`:""}</button>`).join("")}</nav>`;
return`${hdr}${S.snap?`<div class="c warn" role="status">${ic("log")}Viewing the plan as of <b>${e(S.snap.h)}</b> · ${e(S.snap.d.slice(0,10))} — ${e(S.snap.s)} <button class="gh2" data-act="snap-off">back to now</button></div>`:""}${S.warn.length?`<div class="c warn" role="alert">${S.warn.map(e).join("<br>")}</div>`:""}${nav}${(tabs[ui.tab]||tabs.overview)()}`};
