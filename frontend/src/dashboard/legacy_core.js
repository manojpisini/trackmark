const $=s=>document.querySelector(s),TOKEN=(document.querySelector("meta[name=tm-token]")||{}).content||"";
const e=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),cd=s=>e(s).replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>");
const hs=n=>n>1e9?(n/1e9).toFixed(1)+" GB":n>1e6?(n/1e6).toFixed(1)+" MB":n>1e3?(n/1e3).toFixed(1)+" KB":n+" B",extOf=n=>(n.includes(".")?n.split(".").pop():n).toLowerCase(),fmt=ms=>ms>=1000?(ms/1000).toFixed(1)+"s":(ms||0)+"ms";
const ts=x=>x?new Date(x.length>10?x.replace(" ","T"):x+"T00:00"):null,
ago=(x,short=false)=>{const d=ts(x);if(!d||isNaN(d))return"";const m=(Date.now()-d)/6e4;if(short){if(m<1)return Math.max(1,Math.round((Date.now()-d)/1000))+"s ago";if(m<60)return Math.round(m)+"m ago";if(m<1440)return Math.round(m/60)+"h ago";return Math.round(m/1440)+"d ago"}return m<1?"just now":m<60?Math.round(m)+"m ago":m<1440?Math.round(m/60)+"h ago":Math.round(m/1440)+"d ago"},
liveElapsed=x=>{const d=ts(x);if(!d||isNaN(d))return"";const s=Math.max(0,Math.floor((Date.now()-d.getTime())/1000));if(s<60)return s+"s";const m=Math.floor(s/60),sec=s%60;if(m<60)return m+"m "+sec+"s";const h=Math.floor(m/60),remM=m%60;if(h<24)return h+"h "+remM+"m";const days=Math.floor(h/24),remH=h%24;return days+"d "+remH+"h"},
dur=(a,b)=>{const x=ts(a),y=ts(b);if(!x||!y)return"";const m=Math.max(0,(y-x)/6e4);return m<60?Math.round(m)+"m":m<1440?(m/60).toFixed(1)+"h":(m/1440).toFixed(1)+"d"},ymd=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
const curTimeStr=()=>{const n=new Date();return String(n.getHours()).padStart(2,"0")+":"+String(n.getMinutes()).padStart(2,"0")+":"+String(n.getSeconds()).padStart(2,"0")};
const hdrClockTxt=()=>{
  const isSync=(ui.clockMode==="sync"),prefix=ui.live?"live":"offline";
  if(isSync){if(!S||!S.updated)return prefix;return prefix+" · synced "+ago(S.updated,true)}
  return prefix+" · "+curTimeStr();
};
function tickRealtime(){
  const hTxt=$("#hdr-clock-txt");if(hTxt)hTxt.textContent=hdrClockTxt();
  document.querySelectorAll("[data-live-elapsed]").forEach(el=>{const t=el.dataset.liveElapsed;if(t)el.textContent=liveElapsed(t)});
  document.querySelectorAll("[data-live-ago]").forEach(el=>{const t=el.dataset.liveAgo;if(t)el.textContent=(el.dataset.livePrefix||"")+ago(t)});
  document.querySelectorAll("[data-live-cmd]").forEach(el=>{const cmd=el.dataset.liveCmd,r=window.RUNS&&window.RUNS[cmd];if(r&&r.state==="running"&&r.start)el.textContent=fmt(Date.now()-r.start)});
}
if(window.__liveTicker)clearInterval(window.__liveTicker);
window.__liveTicker=setInterval(tickRealtime,1000);
const LOGO=(w=20,h=18)=>`<svg class="logo-svg" viewBox="0 0 2400 2100" width="${w}" height="${h}" fill="none" style="vertical-align:-3px;margin-right:6px;flex:none;display:inline-block" xmlns="http://www.w3.org/2000/svg"><path d="M990.421,600.679c-25.862,-39.713 -40.894,-87.112 -40.894,-137.995c0,-139.829 113.523,-253.352 253.352,-253.352c139.829,0 253.352,113.523 253.352,253.352c0,50.28 -14.674,97.161 -39.976,136.583l-213.376,335.573l-212.473,-334.161l0.015,-0Zm212.458,-241.627c-57.197,0 -103.633,46.436 -103.633,103.633c0,57.197 46.436,103.633 103.633,103.633c57.197,0 103.633,-46.436 103.633,-103.633c0,-57.197 -46.436,-103.633 -103.633,-103.633Z" fill="#d2a24c"/><path d="M1204.445,1154.167l260.423,-346.003l814.757,1082.504l-996.134,0c207.103,-137.076 279.209,-253.484 239.906,-405.558c-11.911,-46.089 -46.132,-83.19 -91.243,-98.39c-124.741,-42.031 -333.346,-35.241 -296.221,-141.525c4.334,-12.409 12.017,-26.356 23.573,-42.099c10.879,-14.821 26.757,-30.71 44.939,-48.928Z" fill="var(--a)"/><path d="M1909.349,1890.668l-625.858,0c207.103,-137.076 279.209,-253.484 239.906,-405.558c-8.111,-31.385 -26.567,-58.602 -51.763,-77.574l10.165,-6.348l-166.671,-57.833l126.908,-81.269l-88.436,-103.796l38.46,-138.798l70.052,-207.666l2.757,-3.663l16.931,22.495l0,84.735l-3.912,115.665l69.315,34.851l15.208,92.229l79.527,81.117l63.66,81.067l-82.78,80.865l136.584,69.601l-53.803,69.349l99.867,92.482l-119.852,103.846c0,0 85.002,75.964 90.541,80.915c0.188,0.168 0.395,0.314 0.616,0.436c7.308,4.016 132.578,72.853 132.578,72.853Z" fill="var(--a)" fill-opacity="0.5"/><path d="M592.531,1890.668l-472.156,-0l820.515,-1024.924l235.819,294.567c-543.757,124.114 -152.089,261.809 16.706,309.729c11.315,3.179 19.659,12.777 21.235,24.424c1.576,11.647 -3.918,23.117 -13.98,29.189c-163.857,98.914 -608.139,367.016 -608.139,367.016Z" fill="var(--a)"/><path d="M941.995,867.125l23.032,124.487l-34.548,66.874l80.612,76.975l-69.096,17.981l60.146,58.695c-256.075,104.708 24.483,208.955 175.268,253.278l-85.706,38.659l69.106,43.64c-137.29,82.861 -316.864,191.232 -456.756,275.655l-318.194,67.299l383.396,-331.54l-101.609,-88.794l185.976,-57.58l-118.926,-88.491l118.926,-105.361l-72.851,-73.036l80.612,-73.339l80.25,-205.854" fill="var(--a)" fill-opacity="0.5"/></svg>`;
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
window.RUNS={};window.LOGD={};window.LX=new Set();window.THEMEEFF="light";let LASTP="",LASTG="",SNAP=null,S=null,ui={tab:"overview",logView:"logs",ticketView:"tickets",clockMode:"local",pq:"",projMenu:false,q:"",f:"all",hide:false,theme:"light",accent:0,live:false,sort:"id",fo:"",la:"",ll:"",lq:"",mq:"",ml:"preset",miso:false,mlab:true,mlevel:"auto",mfocus:"",tmc:"type",tmroot:"",ss:"profile",cm:"",nb:"",ntag:"",bs:"",nt:"",ne:"",na:"",pi:"",pt:"",px:"",pe:"",addph:"",addat:"",addphase:false,hr:"52",doc:"",tq:"",tf:"all",tp:"all",addticket:false,nt_title:"",nt_prio:"P2",nt_sla:"",nt_task:"",depq:"",depCat:"all",depType:"all",docRaw:false};
try{Object.assign(ui,JSON.parse(localStorage.getItem("tm-ui")||"{}"),{live:false})}catch(x){};window.ui=ui;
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
window.setLogView=function(v){ui.logView=v;save();paint()};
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
if(v!==$("#view").textContent){$("#view").textContent=v;new Function(v)()}if(d.getElementById("core").textContent!==$("#core").textContent){location.reload();return}morph(document.body,d.body);paint()}
/* ---- command runner + terminal-style console */
const rs=c=>(window.RUNS[c]||{}).state||"idle",setLast=c=>{if(c.startsWith("git "))LASTG=c;else LASTP=c};
const EB=(l,c,i="play")=>{const s=rs(c),r=window.RUNS[c];return`<button class="cmd ${s}" data-exec="${e(c)}" title="${e(c)}  (shift-click: run in a terminal tab)">${s==="running"?'<i class="spin"></i>':s==="passed"?ic("ok"):s==="failed"?ic("x"):ic(i)}${e(l)}${s==="running"&&r&&r.start?` <small class="mono" data-live-cmd="${e(c)}" style="font-size:10px;opacity:.85">${fmt(Date.now()-r.start)}</small>`:""}</button>`};
function termView(r){const L=r.tail||[];let hid=0;const out=[];L.forEach(l=>{if(/will be replaced by (CRLF|LF)/.test(l))hid++;else out.push(l)});
const cls=l=>/^\s*(fatal|error)/i.test(l)?"er":/^\s*warn/i.test(l)?"wn":/^hint:/i.test(l)||/^(\+\+\+|---)/.test(l)?"dm":/^\+/.test(l)?"gn":/^-/.test(l)?"er":/^(@@|##|On branch)/.test(l)?"cy":/^\s*[MADRC?!]{1,2}\s/.test(l)?"wn":"";
const body=out.map(l=>cls(l)?`<span class="${cls(l)}">${e(l)}</span>`:e(l)).join("\n")+(hid?`\n<span class="dm">(+${hid} line-ending warnings hidden — harmless; .tm/.gitattributes keeps TrackMark's own files LF)</span>`:"");
const quip=r.state==="running"?"trailing it…":r.state==="passed"?(L.length===1&&/^## /.test(L[0])?"clean tree ✦":L.length?"all clear ✦":"quiet is good ✦"):"that didn't go to plan — read the red lines above";
const tfSpan=r.state==="running"?`<span data-live-cmd="${e(r.cmd)}">${fmt(Date.now()-(r.start||Date.now()))}</span> running…`:fmt(r.ms)+" · exit "+(r.code||0);
return`<div class="tw" data-k="tw"><div class="tb"><span class="d" style="background:#ff6b6b"></span><span class="d" style="background:#f5cf6b"></span><span class="d" style="background:#6ee7a0"></span><span style="margin-left:6px;display:inline-flex;align-items:center">${LOGO(14,13)}trailmark · ${r.cmd.startsWith("git ")?"git":"shell"}</span><span class="sp"></span><span class="st ${r.state}">${r.state}</span>${r.state==="running"?`<button class="gh2" style="background:#161826;color:#d7d9e6;border-color:#2a2e48" data-stop="${e(r.cmd)}">stop</button>`:""}</div><pre class="tx"><span class="pm">❯</span> ${e(r.cmd)}\n${body||(r.state==="running"?"":'<span class="dm">(no output)</span>')}</pre><div class="tf"><span>${tfSpan}</span><span class="q">${quip}</span></div></div>`}
const con=k=>{const r=window.RUNS[k==="g"?LASTG:LASTP];return r?termView(r):""};
async function runExec(cmd){window.RUNS[cmd]={...(window.RUNS[cmd]||{}),cmd,state:"running",start:Date.now(),tail:[],ms:0,code:null};setLast(cmd);paint();const[ok,er]=await api("POST","/api/run",{cmd});if(!ok){delete window.RUNS[cmd];paint();toast(String(er))}}
const waitDone=c=>new Promise(res=>{const t=setInterval(()=>{const s=(window.RUNS[c]||{}).state;if(s&&s!=="running"){clearInterval(t);res(s)}},150)});
async function runAll(cmds){for(const c of cmds){await runExec(c);const s=await waitDone(c);if(s!=="passed"){toast("stopped at "+c+" ("+s+")");break}}}
/* ---- terminal tab: tabbed sessions */
const SES=[];let cur=-1,HOLD=false,ACT=null;
function tabsT(){$("#tabs-t").innerHTML=SES.map((s,i)=>`<button class="tt${i===cur?" on":""}" data-s="${i}">${ic("terminal")}${e(s.name)}<i data-x="${i}">×</i></button>`).join("")+`<button class="tt" data-new title="new terminal" aria-label="new terminal">${ic("plus")}</button>`}
function fitCur(){const s=SES[cur];if(s)try{s.f.fit();if(s.ws&&s.ws.readyState===1&&s.t.cols&&s.t.rows)s.ws.send("\x01"+JSON.stringify([s.t.cols,s.t.rows]))}catch(x){}}
function select(i){cur=i;SES.forEach((s,j)=>s.el.style.display=j===i?"block":"none");tabsT();setTimeout(()=>{fitCur();SES[i]&&SES[i].t.focus()},30)}
function newSes(cmd,name){if(!window.Terminal)return;const el=document.createElement("div");el.className="tp";$("#term-in").appendChild(el);
const t=new Terminal({fontFamily:'ui-monospace, "Cascadia Code", "JetBrains Mono", Consolas, monospace',fontSize:12.5,lineHeight:1.2,cursorBlink:true,scrollback:5000,theme:{background:"#0c0d12",foreground:"#e8e9f1",cursor:"#a594ff",selectionBackground:"#3b3f5c"}}),f=new FitAddon.FitAddon();t.loadAddon(f);t.open(el);
const slug=getProjSlug();const ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws/term?t="+encodeURIComponent(TOKEN)+(slug?"&p="+encodeURIComponent(slug):"")),s={t,f,ws,el,name:name||"shell "+(SES.length+1),q:cmd};SES.push(s);
ws.onopen=()=>{try{f.fit();if(t.cols&&t.rows)ws.send("\x01"+JSON.stringify([t.cols,t.rows]))}catch(x){}t.focus();if(s.q)setTimeout(()=>ws.send(s.q+"\r"),250)};ws.onmessage=m=>t.write(m.data);
ws.onclose=ev=>t.write("\r\n\x1b[2m["+(ev.code===1008?"refused: terminal disabled or session limit reached (Settings → Dashboard)":"session closed")+"]\x1b[0m\r\n");
t.onData(d=>ws.readyState===1&&ws.send(d));t.onResize(z=>ws.readyState===1&&ws.send("\x01"+JSON.stringify([z.cols,z.rows])));select(SES.length-1)}
function closeSes(i){const s=SES[i];if(!s)return;if(s.ro)ACT=null;try{s.ws&&s.ws.close();s.t.dispose()}catch(x){}s.el.remove();SES.splice(i,1);if(SES.length)select(Math.min(i,SES.length-1));else{cur=-1;tabsT()}}
function newAct(){if(!window.Terminal||ACT)return;const el=document.createElement("div");el.className="tp";$("#term-in").appendChild(el);const t=new Terminal({fontFamily:'ui-monospace, "Cascadia Code", "JetBrains Mono", Consolas, monospace',fontSize:12.5,lineHeight:1.2,cursorBlink:false,disableStdin:true,scrollback:5000,theme:{background:"#0c0d12",foreground:"#e8e9f1",selectionBackground:"#3b3f5c"}}),f=new FitAddon.FitAddon();t.loadAddon(f);t.open(el);
ACT={t,f,el,name:"activity · read-only",ro:true,seen:{}};SES.push(ACT);t.write("\x1b[38;5;141m⟡ trailmark activity\x1b[0m \x1b[2m(read-only: commands run from the dashboard stream here)\x1b[0m\r\n");Object.values(window.RUNS).forEach(actFeed);select(SES.length-1)}
function actFeed(r){if(!ACT||!r||!r.cmd)return;const sn=ACT.seen[r.cmd]=ACT.seen[r.cmd]&&ACT.seen[r.cmd].t===r.t?ACT.seen[r.cmd]:{t:r.t,n:0,fin:false,head:false},t=ACT.t;if(!sn.head){sn.head=true;t.write("\r\n\x1b[1;35m❯\x1b[0m "+r.cmd+"\r\n")}const L=r.tail||[];L.slice(sn.n).forEach(l=>t.write(l+"\r\n"));sn.n=L.length;if(r.state!=="running"&&!sn.fin){sn.fin=true;t.write((r.state==="passed"?"\x1b[32m✔ passed":"\x1b[31m✖ failed (exit "+r.code+")")+"\x1b[0m \x1b[2m"+fmt(r.ms)+"\x1b[0m\r\n")}}
function runCmd(c,nt){if((S.config||{}).terminal_mode!=="rw"&&(S.config||{}).terminal_mode!==undefined){toast("the interactive terminal is off — change it in Settings → Dashboard");return}ui.tab="terminal";save();if(nt||!SES.length){HOLD=true;paint();newSes(c,c.split(" ")[0]);HOLD=false}else{paint();const s=SES[cur];if(s&&s.ws.readyState===1){s.ws.send(c+"\r");s.t.focus()}}}
new ResizeObserver(()=>fitCur()).observe($("#term-in"));
$("#tabs-t").addEventListener("click",x=>{const c=x.target.closest("[data-x]");if(c)return closeSes(+c.dataset.x);const t=x.target.closest("[data-s]");if(t)select(+t.dataset.s);else if(x.target.closest("[data-new]"))newSes()});
/* ---- files treemap (type-coloured; zoomable; small-tile safe) */
function drawTree(el){if(!window.d3||!window.FILES)return;el.dataset.mode=ui.tmc+"|"+ui.tmroot;let node=FILES;const base=(ui.tmroot||"").split("/").filter(Boolean);for(const p of base){const c=(node.children||[]).find(x=>x.name===p&&x.children);if(!c)break;node=c}
const W=el.clientWidth||900,H=420;el._w=W;const r=d3.hierarchy(node).sum(d=>d.children?0:d.size).sort((a,b)=>b.value-a.value);d3.treemap().size([W,H]).paddingInner(1).paddingOuter(2).paddingTop(d=>d.depth===1&&d.children?15:2).round(true)(r);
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
it.push({l:"Add a task…",i:"plus",f:()=>{ui.tab="tasks";const p=S.phases[S.phases.length-1];if(p){ui.addph=p.id;ui.addat=""}save();paint()}},{l:"Toggle theme",i:"settings",f:()=>{ui.theme=ui.theme==="dark"?"light":"dark";save();paint()}});return it}
function palRender(){const q=$("#pali").value.trim(),all=palItems();palList=(q?all.map(x=>({x,s:score(q,x.l)})).filter(y=>y.s>=0).sort((a,b)=>a.s-b.s).map(y=>y.x):all).slice(0,14);palSel=Math.min(palSel,Math.max(0,palList.length-1));
$("#pall").innerHTML=palList.map((x,i)=>`<div class="pi${i===palSel?" on":""}" role="option" data-i="${i}">${ic(x.i)}${e(x.l)}</div>`).join("")||'<div class="pi m">no match</div>'}
function openPal(){$("#pal").hidden=false;$("#pali").value="";palSel=0;palRender();setTimeout(()=>$("#pali").focus(),0)}function closePal(){$("#pal").hidden=true}function palGo(i){const x=palList[i];closePal();if(x)x.f()}
$("#pali").addEventListener("input",()=>{palSel=0;palRender()});$("#pall").addEventListener("click",x=>{const p=x.target.closest("[data-i]");if(p)palGo(+p.dataset.i)});$("#pal").addEventListener("click",x=>{if(x.target.id==="pal")closePal()});
$("#pali").addEventListener("keydown",x=>{if(x.key==="Escape")closePal();else if(x.key==="Enter")palGo(palSel);else if(x.key==="ArrowDown"||x.key==="ArrowUp"){x.preventDefault();palSel=(palSel+(x.key==="ArrowDown"?1:-1)+palList.length)%Math.max(1,palList.length);palRender()}});
addEventListener("keydown",x=>{if((x.ctrlKey||x.metaKey)&&x.key.toLowerCase()==="k"){x.preventDefault();$("#pal").hidden?openPal():closePal()}});
/* ---- lazy data + after-paint hooks */
const lazy=(cond,k,flag,url)=>{if(cond&&!window[k]&&!window[flag]){window[flag]=1;fetch(apiProjUrl(url)).then(r=>r.json()).then(j=>{window[k]=j;paint()}).catch(()=>{window[flag]=0})}};
function after(){const t=ui.tab==="terminal";document.body.classList.toggle("onterm",t);const tmode=(S.config||{}).terminal_mode||"rw";$("#term").style.display=t&&tmode!=="off"?"block":"none";if(t&&tmode!=="off"){if(!SES.length){if(!HOLD){if(tmode==="rw"){newSes();newAct();select(0)}else newAct()}}else fitCur()}
lazy(ui.tab==="files"||(ui.tab==="settings"&&ui.ss==="scope"),"FILES","__ff","/api/files");lazy(ui.tab==="map","GRAPH","__gf","/api/graph");lazy(ui.tab==="settings"||ui.tab==="overview","STACK","__sf","/api/stack");lazy(ui.tab==="overview","HIST","__hf","/api/history");lazy(ui.tab==="plan"||ui.tab==="tickets"||ui.tab==="log","DOCS","__df","/api/docs");lazy(true,"PROJECTS","__pjf","/api/projects");lazy(ui.tab==="dev"||ui.tab==="settings","DEV","__devf","/api/dev");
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
const putEx=async list=>{const r=await api("PUT","/api/config",{exclude:list});if(r[0]){window.FILES=window.GRAPH=null;window.__ff=window.__gf=0;const t=$("#tm");if(t)t.innerHTML="";const i=$("#tminfo");if(i)delete i.dataset.pin;toast("exclusions updated — map rebuilding in the background");paint()}else toast("✗ "+r[1])};
$("#app").addEventListener("click",async x=>{const T=x.target,b=T.closest("[data-act]"),tb=T.closest("[data-tab]"),ss=T.closest("[data-ss]"),cp=T.closest("[data-copy]"),ex=T.closest("[data-exec]"),sp=T.closest("[data-stop]"),ts_=T.closest("[data-ts]"),ins=T.closest("[data-ins]"),sw=T.closest("[data-switch]"),adj=T.closest("[data-adjust-ms]"),edm=T.closest("[data-edit-ms]"),gd=T.closest("[data-goto-doc]");
if(b&&b.closest("summary"))x.preventDefault();
if(gd){const doc=gd.dataset.gotoDoc;if(doc==="BLOCKERS.md"){ui.tab="tickets";ui.ticketView="blockers"}else if(doc==="LEDGER.md"){ui.tab="log";ui.logView="ledger"}else{ui.tab="plan";ui.doc=doc}save();return paint()}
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
else if(a==="toggle-clock"){ui.clockMode=(ui.clockMode==="sync"?"local":"sync");save();const el=$("#hdr-clock-txt");if(el)el.textContent=hdrClockTxt();toast(ui.clockMode==="sync"?"Clock: Sync age":"Clock: Live local time");return}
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
else if(a==="onboard-new"){try{await navigator.clipboard.writeText("uv run scripts/trailmark/trailmark.py onboard");toast("Copied onboarding command to clipboard")}catch(z){toast("Run: uv run scripts/trailmark/trailmark.py onboard")}return}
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
else if(a==="prompt"){try{const j=await(await fetch(apiProjUrl("/api/prompt"))).json();await navigator.clipboard.writeText(j.text);toast("planning prompt copied ("+Math.round(j.text.length/1000)+"k characters)")}catch(z){toast("copy failed")}}
else if(a==="ticket-add"){ui.addticket=true;paint()}
else if(a==="ticket-add-cancel"){ui.addticket=false;paint()}
else if(a==="ticket-add-go"){
  const title=(ui.nt_title||"").trim();
  if(!title)return toast("ticket title required");
  const[ok,er]=await api("POST","/api/ticket",{title,priority:ui.nt_prio||"P2",category:ui.nt_cat||"bug",sla:ui.nt_sla||"",task:ui.nt_task||""});
  if(ok){ui.addticket=false;ui.nt_title="";ui.nt_cat="bug";ui.nt_sla="";ui.nt_task="";toast("ticket created with SLA target")}else toast("✗ "+er)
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
    sub:"Provide verification evidence and optional linked task or commit",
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
  const[ok,er]=await api("POST","/api/ticket/resolve",{id:tid,note,task});
  if(ok)toast("Ticket "+tid+" marked resolved");else toast("✗ "+er)
}
else if(a==="pal")openPal()});
$("#app").addEventListener("input",x=>{const t=x.target,k=t.dataset.ui;if(k){ui[k]=t.type==="checkbox"?t.checked:t.value;save();paint()}});
$("#app").addEventListener("toggle",x=>{const d=x.target;if(d.classList&&d.classList.contains("lr")){const id=d.dataset.k;if(d.open){window.LX.add(id);loadLog(id);paint()}else window.LX.delete(id)}},true);
$("#app").addEventListener("mouseover",x=>{const c=x.target.closest(".gh i[data-d]"),i=$("#hminfo");if(c&&i)i.textContent=(+c.dataset.n?c.dataset.n+" commit"+(c.dataset.n==="1"?"":"s"):"no commits")+" · "+c.dataset.d+(c.dataset.s?" · "+c.dataset.s:"")});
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
setupEvents();
