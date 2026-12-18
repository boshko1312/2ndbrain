"use strict";
/* Second Brain OS — clickable mockup. One record of items (chats, notes, files), several views over it.
   Sections: 1 demo data · 2 layouts · 3 renderer · 4 camera, picking, filters · 5 pages · 6 drawer, search, routing */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI*2, fmt = n => n.toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function hash(n){ n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; }
function rngF(seed){ let s = seed>>>0; return () => { s = (s + 0x6D2B79F5)>>>0; let t = s; t = Math.imul(t ^ (t>>>15), t|1); t ^= t + Math.imul(t ^ (t>>>7), t|61); return ((t ^ (t>>>14))>>>0)/4294967296; }; }
const R = rngF(20261117), gauss = () => { let u = 0; while(u < 1e-7) u = R(); return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*R()); };
const hex = h => [parseInt(h.slice(1,3),16)/255, parseInt(h.slice(3,5),16)/255, parseInt(h.slice(5,7),16)/255];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------ 1. DEMO DATA */
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const REAL = window.__RECORD__ || null;                   // the person's own record, when the local app serves this page; otherwise the example data below
const NOW_D = new Date(), DPM = REAL ? 31 : 28;
const NOW_TM = REAL ? (NOW_D.getFullYear()-2021)*12+NOW_D.getMonth()+(NOW_D.getDate()-1+NOW_D.getHours()/24)/DPM : 70+16/30, NM = REAL ? Math.floor(NOW_TM)+1 : 71;      // months since Jan 2021; in the example, "today" is 17 Nov 2026
const AREAS = [["Work","#3987e5"],["Passion projects","#d95926"],["Learning","#199e70"],["Money","#c98500"],["Personal life","#d55181"],["Homelab & tech","#0ca30c"],["Health","#9085e9"],["Unsorted","#8d8c85"]];
const SOURCES = [["Claude Code","#d95926"],["Claude","#c98500"],["ChatGPT","#199e70"],["Grok","#9085e9"],["Notes","#d55181"],["Files","#3987e5"]];
const TYPES = [["Conversation","#3987e5"],["Decision","#0ca30c"],["Question","#c98500"],["Idea","#9085e9"],["Task","#d95926"],["Note","#199e70"],["File","#8d8c85"],["Thought","#35b6d9"]];
const STATUS = [["Waiting on you","#ffd60a"],["Running","#30d158"],["Stalled","#ff9f0a"],["Done","#0a84ff"],["No project","#8d8c85"]];
const YEARS = [["2021","#1d4f91"],["2022","#2563b0"],["2023","#2f78cf"],["2024","#4a90e2"],["2025","#74abee"],["2026","#a5c8f5"]];
if(REAL) for(let y=2021+YEARS.length;y<=NOW_D.getFullYear();y++) YEARS.push([String(y), "#c9dffa"]);
const ym = s => (+s.slice(0,4)-2021)*12 + (+s.slice(5,7)-1);
// name, area, status, start, end, weight, source mix [Claude Code, Claude, ChatGPT, Grok, Notes, Files], topics, what it is, next step
const PROJ = REAL ? [] : [
 ["Client portal redesign",0,0,"2026-06","2026-11",9,[5,3,1,0,1,2],["navigation model","login flow","design tokens","accessibility pass","handoff notes"],"A redesign of the customer portal: new navigation, a cleaner login, and a shared set of design tokens.","Pick one of the three navigation options the assistant drafted on Friday."],
 ["Invoice automation",0,1,"2026-09","2026-11",5,[6,2,1,0,0,2],["PDF parsing","matching rules","error queue","export format","test invoices"],"Scripts that read supplier invoices and match them to purchase orders.","Session is running the matching tests against October's invoices."],
 ["Quarterly reporting",0,3,"2024-01","2026-10",8,[0,2,5,0,1,4],["revenue summary","chart templates","variance notes","board deck","data pull"],"The recurring quarterly report: data pulls, charts and the written summary.","Nothing open. Next cycle starts in January."],
 ["Hiring: frontend role",0,2,"2026-03","2026-07",3,[0,3,2,0,2,1],["job description","interview questions","take-home task","candidate notes","offer terms"],"Notes and drafts from hiring a frontend developer.","Decide whether to reopen the role or close it."],
 ["Legacy API migration",0,3,"2023-02","2024-08",10,[4,1,5,0,1,2],["endpoint inventory","auth changes","rollback plan","load tests","deprecation notice"],"Moving the old REST API to the new service, endpoint by endpoint.","Finished in August 2024."],
 ["Second brain particle field",1,1,"2026-10","2026-11",7,[6,3,0,3,0,1],["nervous system layout","particle shader","colour by area","reference videos","grouping modes"],"The particle view of everything you have written, shaped as a brain and spinal cord.","Review the new mockup and say which layouts to keep."],
 ["Dashboard OS",1,0,"2026-11","2026-11",3,[2,4,0,1,1,0],["open loops board","import sources","project pages","privacy rules","homelab setup"],"One screen that tracks every chat and project across tools.","Answer four setup questions: hardware, privacy, sources, first personal data."],
 ["Indie game prototype",1,2,"2025-01","2026-02",7,[5,2,2,0,1,1],["movement feel","level editor","save system","art direction","playtest notes"],"A small top-down game built in the evenings.","Last touched in February. Decide: revive or archive."],
 ["Video essays",1,3,"2022-05","2024-03",5,[0,1,4,0,3,1],["script outline","b-roll list","thumbnail ideas","edit notes","upload checklist"],"Scripts and edit notes for a run of video essays.","Series ended March 2024."],
 ["Grok bot experiments",1,1,"2026-08","2026-11",4,[1,0,0,7,1,0],["prompt variants","overnight runs","build comparisons","tool limits","result logs"],"Side-by-side builds and overnight runs with the Grok bot.","Compare last night's build against the Claude Code one."],
 ["Machine learning course",2,3,"2023-09","2024-12",9,[1,2,5,0,3,1],["gradient descent","backpropagation","attention","evaluation","course project"],"Notes, questions and exercises from a year-long ML course.","Completed December 2024."],
 ["Spanish B1",2,2,"2024-04","2026-05",5,[0,2,4,0,3,0],["past tenses","listening practice","vocabulary lists","speaking drills","exam format"],"Study notes and practice conversations for the B1 exam.","No activity since May. Rebook the exam or pause it."],
 ["Shader programming",2,1,"2026-07","2026-11",5,[3,4,0,1,2,0],["point sprites","bloom passes","tone mapping","vertex animation","picking"],"Learning GPU shaders by building small particle demos.","Finish the picking exercise."],
 ["Book notes",2,1,"2021-01","2026-11",8,[0,1,1,0,8,1],["chapter summary","quotes","argument map","reading list","review"],"Running notes on every book since 2021.","Write up the last two chapters of the current book."],
 ["Journal",4,1,"2021-01","2026-11",10,[0,0,0,0,10,0],["morning pages","week review","gratitude","hard day","plans"],"Daily and weekly journal entries.","Weekly review is due on Sunday."],
 ["Apartment move",4,3,"2025-03","2025-08",4,[0,2,3,0,2,2],["flat shortlist","lease terms","moving quotes","utilities","furniture list"],"Everything from the 2025 move: shortlist, lease, movers.","Done August 2025."],
 ["Trip planning",4,0,"2026-10","2026-11",3,[0,3,2,1,1,0],["flight options","places to stay","day plans","packing list","budget"],"Planning the winter trip.","Choose between the two flight options before prices change."],
 ["Family & friends",4,1,"2021-06","2026-11",5,[0,1,1,0,6,1],["birthday ideas","gift list","call notes","visit plans","shared photos"],"Notes about people: birthdays, gifts, things to remember.","Order the birthday gift this week."],
 ["Half-marathon plan",6,0,"2026-05","2026-11",4,[0,2,2,1,3,0],["training plan","long run log","pace targets","injury notes","race day"],"A training plan and run log for a spring half-marathon.","Confirm next week's plan after the missed long run."],
 ["Sleep & nutrition",6,2,"2024-01","2026-04",4,[0,2,3,0,3,0],["sleep log","meal prep","supplements","caffeine","check-up notes"],"Experiments with sleep and diet, with logs.","Quiet since April."],
 ["Budget 2026",3,1,"2026-01","2026-11",4,[0,2,2,0,2,3],["monthly review","savings rate","subscriptions","big purchases","year plan"],"Monthly budget reviews for 2026.","November review."],
 ["Tax filing",3,0,"2026-09","2026-11",2,[0,2,1,0,1,3],["documents needed","deductions","deadlines","accountant questions","receipts"],"This year's tax filing.","Upload the two missing documents the checklist flagged."],
 ["Investing notes",3,3,"2022-01","2026-06",4,[0,1,3,1,3,1],["allocation","fund comparison","rebalancing","risk notes","reading"],"Notes on allocation and funds.","No open items."],
 ["Homelab build",5,1,"2026-08","2026-11",6,[6,3,0,1,1,1],["hardware choice","storage layout","container setup","remote access","power draw"],"Building the home server that this dashboard will run on.","Session is setting up the container stack."],
 ["Media server",5,0,"2026-10","2026-11",3,[3,2,0,1,1,0],["library layout","transcoding","drive dock","user accounts","backups"],"Local streaming from the homelab.","Decide the drive layout for the new dock."],
 ["Backup strategy",5,2,"2026-09","2026-10",2,[1,3,0,0,1,0],["3-2-1 rule","off-site copy","encryption","restore test","schedule"],"A backup plan for the homelab.","Stalled on choosing an off-site destination."],
 ["Home network",5,3,"2023-05","2025-11",4,[2,1,3,0,1,1],["router config","VLANs","DNS","VPN","Wi-Fi coverage"],"Network setup and fixes over two years.","Stable."]
].map(p => ({name:p[0], area:p[1], status:p[2], s:ym(p[3]), e:ym(p[4]), w:p[5], mix:p[6], topics:p[7], blurb:p[8], next:p[9]}));
const orderTm = [];                                       // item dates in order, oldest first
const UNS_TOPICS = ["untitled chat","quick question","pasted screenshot","random idea","link to read","voice memo","scratch note","draft"];
const RE = [];                                            // the real entries in the order the engine uses: grouped by project, unfiled ones last
if(REAL){ const tmOf = ts => { const d = new Date(ts); return clamp((d.getFullYear()-2021)*12+d.getMonth()+(d.getDate()-1+(d.getHours()*60+d.getMinutes())/1440)/DPM, 0, NOW_TM); }, by = new Map();
  for(const e of REAL.entries){ e.tm = tmOf(e.ts); e.pi = -1; const first = (e.text || "").split("\n").map(x => x.trim()).find(Boolean) || e.summary || (e.files[0] ? e.files[0].name : "Untitled"); e.title = first.length > 72 ? first.slice(0, 71)+"…" : first;
    const k = (e.project || "").trim(); if(!by.has(k)) by.set(k, []); by.get(k).push(e); }
  for(const nm of [...by.keys()].filter(Boolean).sort((a, b) => by.get(b).length-by.get(a).length)){ const es = by.get(nm), cnt = new Map(); let s0 = 1e9, last = 0, open = 0;
    for(const e of es){ cnt.set(e.area, (cnt.get(e.area) || 0)+1); s0 = Math.min(s0, e.tm); last = Math.max(last, e.tm); if((e.type === "todo" || e.type === "question") && !e.done && NOW_TM-e.tm < 1) open++; e.pi = PROJ.length; }
    const area = AREAS.findIndex(a => a[0] === [...cnt].sort((a, b) => b[1]-a[1])[0][0]);      // a project is waiting on you while it holds a recent to-do or question, running if touched in the last two weeks, otherwise stalled
    PROJ.push({name:nm, area:area < 0 ? 7 : area, status:open ? 0 : NOW_TM-last < 0.5 ? 1 : 2, s:Math.floor(s0), e:Math.floor(last), w:1, mix:[0,0,0,0,1,0], topics:[nm], blurb:es.length+(es.length === 1 ? " entry." : " entries."), next:"", n:es.length, start:RE.length}); RE.push(...es); }
  RE.push(...(by.get("") || [])); }
const NP = PROJ.length;
const TYPE_BY_SRC = [[45,15,8,0,20,0,12],[40,15,20,15,10,0,0],[40,15,20,15,10,0,0],[40,15,20,15,10,0,0],[0,10,10,25,0,55,0],[0,0,0,0,0,15,85]];
const pickW = w => { let s = 0; for(const x of w) s += x; let u = R()*s; for(let i=0;i<w.length;i++){ u -= w[i]; if(u <= 0) return i; } return w.length-1; };
let NI = 0; if(REAL) NI = PROJ.reduce((a, p) => a+p.n, 0); else for(const p of PROJ){ p.n = Math.round(p.w*436*clamp(Math.sqrt((p.e-p.s+1)/9), 0.42, 1.9)*(0.9+0.2*R())); p.start = NI; NI += p.n; }
const TOTAL = 80000, N_UNS = REAL ? RE.length-NI : Math.max(1500, TOTAL-NI), UNS_START = NI; NI += N_UNS;      // 80,000 items in the example record
const iProj = new Int16Array(NI), iArea = new Uint8Array(NI), iSrc = new Uint8Array(NI), iType = new Uint8Array(NI), iStat = new Uint8Array(NI), iTm = new Float32Array(NI);
if(!REAL) PROJ.forEach((p, pi) => { const live = p.status < 2;
  for(let k=0;k<p.n;k++){ const i = p.start+k; let tm;
    if(live && R() < 0.07) tm = NOW_TM - R()*0.35;                        // a few items from the last ten days
    else tm = p.s + (Math.min(p.e+0.97, NOW_TM)-p.s)*Math.pow(R(), live ? 0.62 : 0.9);
    iProj[i] = pi; iArea[i] = p.area; iStat[i] = p.status; iTm[i] = clamp(tm, 0, NOW_TM); iSrc[i] = pickW(p.mix); iType[i] = pickW(TYPE_BY_SRC[iSrc[i]]); } });
const TMAP = {note:5, idea:3, thought:7, todo:4, question:2, decision:1};
if(REAL) RE.forEach((e, i) => { const a = AREAS.findIndex(x => x[0] === e.area); iProj[i] = e.pi; iArea[i] = a < 0 ? 7 : a; iStat[i] = e.pi < 0 ? 4 : PROJ[e.pi].status; iTm[i] = e.tm; iSrc[i] = e.text ? 4 : 5; iType[i] = e.text ? TMAP[e.type] || 5 : 6; });
for(let i=UNS_START;i<(REAL ? 0 : NI);i++){ iProj[i] = -1; iArea[i] = 7; iStat[i] = 4; iTm[i] = clamp(NOW_TM - Math.pow(R(), 2.2)*14, 0, NOW_TM); iSrc[i] = pickW([2,4,3,2,3,2]); iType[i] = pickW(TYPE_BY_SRC[iSrc[i]]); }
const RANK = (() => { const o = Array.from({length:NI}, (_, i) => i).sort((a, b) => iTm[a]-iTm[b]), r = new Float32Array(NI); o.forEach((i, j) => { r[i] = j; orderTm.push(iTm[i]); }); return r; })();
const MODS = ["first pass","follow-up","revisit","second attempt","notes","fix","plan","review","comparison","summary"];
function title(i){ if(REAL) return RE[i].title; const h = hash(i*7919+13), p = iProj[i], topics = p < 0 ? UNS_TOPICS : PROJ[p].topics, t = topics[h % topics.length], T = t[0].toUpperCase()+t.slice(1);
  switch(iType[i]){ case 0: return T+" — "+MODS[(h>>>8) % MODS.length]; case 1: return "Decided: "+t; case 2: return "Open question: "+t; case 3: return "Idea: "+t; case 4: return "To do: "+t; case 5: return "Note: "+t;
    default: return t.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"."+["md","pdf","py","png","csv"][(h>>>12) % 5]; } }
const dateOf = tm => { const m = Math.floor(tm), d = 1+Math.floor((tm-m)*DPM); return d+" "+MON[m % 12]+" "+(2021+Math.floor(m/12)); };
const ago = tm => { const d = Math.max(0, (NOW_TM-tm)*30.4); return d < 1 ? "today" : d < 2 ? "yesterday" : d < 14 ? Math.round(d)+" days ago" : d < 60 ? Math.round(d/7)+" weeks ago" : d < 700 ? Math.round(d/30.4)+" months ago" : (d/365).toFixed(1)+" years ago"; };
let tagIdx = null; const linkCache = new Map();
function realLinks(i){ let out = linkCache.get(i); if(out) return out;      // in your own record, two entries are linked when they share a tag
  if(!tagIdx){ tagIdx = new Map(); RE.forEach((e, k) => { for(const g of e.tags){ if(!tagIdx.has(g)) tagIdx.set(g, []); tagIdx.get(g).push(k); } }); }
  const set = new Set(); for(const g of RE[i].tags) for(const k of tagIdx.get(g)) if(k !== i) set.add(k);
  out = [...set].sort((a, b) => Math.abs(iTm[a]-iTm[i])-Math.abs(iTm[b]-iTm[i])).slice(0, 5); linkCache.set(i, out); return out; }
function linksOf(i){ if(REAL) return realLinks(i); const out = [], p = iProj[i], k = 2+hash(i+5) % 3;
  for(let j=0;j<k;j++){ const h = hash(i*31+j*977); let q = p;
    if(p >= 0 && (h & 7) === 0){ const same = []; PROJ.forEach((x, xi) => { if(x.area === PROJ[p].area && xi !== p) same.push(xi); }); if(same.length) q = same[(h>>>5) % same.length]; }
    const u = q < 0 ? UNS_START+(h>>>3) % N_UNS : PROJ[q].start+(h>>>3) % PROJ[q].n; if(u !== i && !out.includes(u)) out.push(u); }
  return out; }
const sugCache = new Map();
function suggestOf(i){ let out = sugCache.get(i); if(out) return out; out = [];      // items that are not linked yet but probably belong together. A simple rule stands in for a model here: same area, another project, written within a few weeks.
  if(REAL){ const ls = linksOf(i), c = []; for(let k=0;k<NI;k++) if(k !== i && RANK[k] < S.count && !ls.includes(k) && (iProj[i] >= 0 ? iProj[k] === iProj[i] : iArea[k] === iArea[i] && iProj[k] < 0) && Math.abs(iTm[k]-iTm[i]) < 1) c.push(k);      // same project (or, for unfiled entries, same area), written within a month
    out = c.sort((a, b) => Math.abs(iTm[a]-iTm[i])-Math.abs(iTm[b]-iTm[i])).slice(0, 2); sugCache.set(i, out); return out; }
  const p = iProj[i], ls = linksOf(i), cand = []; if(p >= 0) PROJ.forEach((x, xi) => { if(x.area === PROJ[p].area && xi !== p && x.n) cand.push(xi); });
  for(let c=0;c<cand.length && out.length<2;c++){ const q = cand[(hash(i*13+c*101) >>> 2) % cand.length], Q = PROJ[q]; let best = -1, bd = 1e9;
    for(let k=0;k<14;k++){ const u = Q.start+(hash(i*17+k*59+q) >>> 1) % Q.n, d = Math.abs(iTm[u]-iTm[i]); if(d < bd && RANK[u] < S.count){ bd = d; best = u; } }
    if(best >= 0 && bd < 2.5 && best !== i && !ls.includes(best) && !out.includes(best)) out.push(best); }
  if(sugCache.size > 600) sugCache.clear(); sugCache.set(i, out); return out; }
function excerpt(i){ if(REAL){ const e = RE[i], x = e.text.length > 600 ? e.text.slice(0, 600)+"…" : e.text; return [x, e.summary].filter(Boolean).join(" ") || e.files.map(f => f.name).join(", "); } const p = iProj[i], t = (p < 0 ? UNS_TOPICS : PROJ[p].topics)[hash(i*7919+13) % (p < 0 ? UNS_TOPICS : PROJ[p].topics).length], n = 6+hash(i) % 40;
  return ["You asked about "+t+". The assistant proposed an approach, you pushed back on one part, and the thread ended with a plan. "+n+" messages.",
    "You settled "+t+" after comparing the options. The reasoning stays attached to the conversation it came from.",
    "Still open: "+t+". Nothing later in the record answers it yet.",
    "A thought about "+t+" you wrote down and have not acted on.",
    "A next step for "+t+". Not marked done.",
    "Your own note on "+t+".",
    "A file saved alongside the work on "+t+"."][iType[i]]; }
PROJ.forEach(p => { let last = 0; for(let k=0;k<p.n;k++) last = Math.max(last, iTm[p.start+k]); p.last = last;
  const of = tp => { const a = []; for(let k=0;k<p.n && a.length<40;k++) if(iType[p.start+k] === tp) a.push(p.start+k); return a.sort((x, y) => iTm[y]-iTm[x]).slice(0, 3); };
  p.openQ = REAL ? of(2).length : p.status === 3 ? 0 : 1+hash(p.start+7) % 5; p.questions = of(2).slice(0, Math.min(3, p.openQ)); p.decisions = of(1); });

/* grouping: what a cluster is, and its colour */
const GROUPS = {
  area:   {name:"Area of life",   meta:AREAS,   of:i => iArea[i]},
  project:{name:"Project",        meta:[["Unsorted","#8d8c85"]].concat(PROJ.map((p, k) => { const c = hex(AREAS[p.area][1]), f = 0.72+0.5*((k*5) % 7)/7; return [p.name, "#"+c.map(v => Math.round(clamp(v*f+0.05*(k % 3), 0, 1)*255).toString(16).padStart(2,"0")).join("")]; })), of:i => iProj[i]+1},
  source: {name:"Source",         meta:SOURCES, of:i => iSrc[i]},
  type:   {name:"What it is",     meta:TYPES,   of:i => iType[i]},
  status: {name:"Project status", meta:STATUS,  of:i => iStat[i]},
  year:   {name:"Year",           meta:YEARS,   of:i => Math.min(YEARS.length-1, Math.floor(iTm[i]/12))}
};
const ACROSS = { year:GROUPS.year, moy:{name:"Month of year", meta:MON.map(m => [m, "#8d8c85"]), of:i => Math.floor(iTm[i]) % 12}, source:GROUPS.source, type:GROUPS.type, status:GROUPS.status, area:GROUPS.area };
/* Thermal view: every item gets a temperature from 0 (cold) to 1 (hot). */
const heat = new Float32Array(NI), BANDS = ["Hot","Warm","Cool","Cold"], band = h => h >= 0.72 ? 0 : h >= 0.45 ? 1 : h >= 0.2 ? 2 : 3;
const HEATS = { activity:"Hot = its project is busy right now", age:"Hot = written recently", needs:"Hot = waiting on you" };
const RAMP = ["#2a1c96","#6a1fa8","#b0257f","#e8452f","#ff8c1a","#ffd23a","#fff6c8"].map(hex);      // thermal-camera ramp, cold to hot
const rampAt = h => { const x = clamp(h, 0, 1)*(RAMP.length-1), i = Math.min(RAMP.length-2, Math.floor(x)), f = x-i; return [0,1,2].map(k => RAMP[i][k]+(RAMP[i+1][k]-RAMP[i][k])*f); };
const css = c => "rgb("+c.map(v => Math.round(clamp(v, 0, 1)*255)).join(",")+")";
function computeHeat(){ const age = i => NOW_TM-iTm[i];
  if(S.heat === "age") for(let i=0;i<NI;i++) heat[i] = Math.exp(-age(i)/14);
  else if(S.heat === "needs"){ const base = [1, 0.62, 0.4, 0.07, 0.5]; for(let i=0;i<NI;i++) heat[i] = clamp(base[iStat[i]]*(0.72+0.28*Math.exp(-age(i)/10)), 0, 1); }
  else { const ph = new Float32Array(NP+1); let mx = 0; for(let i=0;i<NI;i++) ph[iProj[i]+1] += Math.exp(-age(i)/1.5); const ord = [...ph.keys()].sort((a, b) => ph[a]-ph[b]), rank = new Float32Array(NP+1); ord.forEach((p, j) => rank[p] = j/Math.max(1, NP)); void mx;      // rank the projects so they spread over the whole ramp
    for(let i=0;i<NI;i++) heat[i] = clamp(0.62*rank[iProj[i]+1]+0.38*Math.exp(-age(i)/9), 0, 1); } }
const LOOK = { pal:"aurora", custom:["#19ff8c","#35c8ff"], size:1, vary:1, expo:1, glow:0.6, haze:1, dust:1, tw:1, threads:1, depth:1, drift:1, pulse:1, swirl:0.35, turb:0.3, breathe:0.3, spread:1 };
const S = Object.assign({ shape:"neuron", lay:"whole", by:"area", labels:true, links:true, scaf:true, turn:!reduced, across:"year", sugg:true, colBy:"group", colProp:"same", heat:"activity", scan:false, scanPos:0.25, scanT:1, sweep:true, count:NI }, JSON.parse(JSON.stringify(LOOK)));
const F = { group:null, project:null, range:null, heat:null };       // filters: {by,val} | project index | [m0,m1]
const match = i => (!F.group || GROUPS[F.group.by].of(i) === F.group.val) && (F.project === null || iProj[i] === F.project) && (!F.range || (iTm[i] >= F.range[0] && iTm[i] < F.range[1])) && (F.heat === null || band(heat[i]) === F.heat);
const anyF = () => !!(F.group || F.project !== null || F.range || F.heat !== null);

/* ------------------------------------------------------------ 2. SHAPES AND LAYOUTS */
/* Two independent choices. Shape: what one body of items looks like. Layout: one body for everything (whole),
   one body per group (groups), or a grid of bodies with groups down and a second property across (table).
   Every shape works in every layout. */
function vnoise(x, y, z){ const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x-xi, yf = y-yi, zf = z-zi, u = xf*xf*(3-2*xf), v = yf*yf*(3-2*yf), w = zf*zf*(3-2*zf);
  const h = (a, b, c) => (hash(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & 0xffff)/65535, l = (a, b, f) => a+(b-a)*f;
  return l(l(l(h(xi,yi,zi), h(xi+1,yi,zi), u), l(h(xi,yi+1,zi), h(xi+1,yi+1,zi), u), v), l(l(h(xi,yi,zi+1), h(xi+1,yi,zi+1), u), l(h(xi,yi+1,zi+1), h(xi+1,yi+1,zi+1), u), v), w); }
// fine dust: two faint grains around every item. Texture only; they follow their item and cannot be picked.
const SCN = REAL ? clamp(NI, 1500, 80000) : NI;            // a young record is drawn as if it already held a few thousand items, so single entries stay visible
const CRN = REAL ? clamp(Math.round(NI*1.5), 5, 640) : 640;      // core dots in use: the decoration must never outweigh the entries themselves
const HZN = REAL ? clamp(Math.ceil(NI/4), 4, 420) : 420;      // haze sprites in use: a young record gets a few, or it turns to fog
const LOWP = matchMedia("(pointer:coarse)").matches || innerWidth < 820;      // phones skip the dust layer
const NS = 640, ND = LOWP ? 0 : NI, DB = NI+NS, NH = 420, HB = DB+ND, N = HB+NH, dOff = new Float32Array(ND*3), hPar = new Int32Array(NH);
for(let h=0;h<NH;h++) hPar[h] = Math.floor(R()*NI);      // haze: a few very large, very faint sprites riding on items, for volume
for(let d=0;d<ND;d++){ const r = (0.35+Math.abs(gauss())*0.8)*(R() < 0.15 ? 2.2 : 1), z = R()*2-1, a = R()*TAU, q = Math.sqrt(1-z*z); dOff[d*3] = q*Math.cos(a)*r; dOff[d*3+1] = z*r; dOff[d*3+2] = q*Math.sin(a)*r; }
const pFrom = new Float32Array(N*3), pTo = new Float32Array(N*3), pCol = new Float32Array(N*3), pMisc = new Float32Array(N*4);   // misc: lit, magnitude, phase, kind (0 item, 1 scaffold, 2 dust)
for(let i=0;i<N;i++){ const kind = i < NI ? 0 : i < DB ? 1 : i < HB ? 2 : 3; pMisc[i*4] = 1; pMisc[i*4+2] = R(); pMisc[i*4+3] = kind; pCol[i*3] = pCol[i*3+1] = pCol[i*3+2] = 0.9;
  pMisc[i*4+1] = kind === 0 ? (R() < 0.03 ? 1 : REAL && NI < 400 ? 0.5+0.4*R() : Math.pow(R(), 3)*0.8) : kind === 1 ? 0.45+0.5*R() : kind === 2 ? 0.1+0.3*R()*R() : 0.4+0.6*R(); }
const pCen = new Float32Array(N*4);                       // the body each sprite belongs to: centre and radius. Forces act relative to it.
const pBirth = new Float32Array(N);                       // when each sprite appears during growth playback, 0 to 1
let labels = [], extent = {w:74, h:72, cy:0}, insts = [];
let flBuf = [];                                           // thread and frame lines for the current view
const Z4 = [0, 0, 0, 0], fl = (x1, y1, z1, x2, y2, z2, c, a, C = Z4) => flBuf.push(x1, y1, z1, c[0], c[1], c[2], a, C[0], C[1], C[2], C[3], x2, y2, z2, c[0], c[1], c[2], a, C[0], C[1], C[2], C[3]);
const WHITE = [1, 1, 1], NEUTRAL = [0.62, 0.72, 0.78], hr = n => (hash(n) & 0xffff)/65535;
const linked = i => linksOf(i).filter(j => RANK[j] < S.count);      // an item's links, leaving out items that are not in the record at its current size
const shown = i => RANK[i] < S.count;                     // is this item part of the record at its current size?
const colKey = () => S.colProp !== "same" && GROUPS[S.colProp] ? S.colProp : S.shape === "body" && S.lay === "table" && GROUPS[S.across] ? S.across : S.by;      // what colour stands for: the grouping, unless another property is chosen
function groupStats(key){ const g = GROUPS[key || S.by], n = g.meta.length, cnt = new Int32Array(n); for(let i=0;i<NI;i++) if(RANK[i] < S.count) cnt[g.of(i)]++; return cnt; }
const unit3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; };
const cross3 = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const fib = (j, n) => { const y = n > 1 ? 1-2*(j+0.5)/n : 0, r = Math.sqrt(1-y*y), a = j*2.39996+0.6; return [r*Math.cos(a), y, r*Math.sin(a)]; };
const W = (it, x, y, z) => [it.cx+x*it.r, it.cy+(y*it.ct-z*it.st)*it.r, it.cz+(y*it.st+z*it.ct)*it.r];      // a body's local point in the world
const put = (i, it, x, y, z) => { const k = i*3, q = i*4; pTo[k] = it.cx+x*it.r; pTo[k+1] = it.cy+(y*it.ct-z*it.st)*it.r; pTo[k+2] = it.cz+(y*it.st+z*it.ct)*it.r; pCen[q] = it.cx; pCen[q+1] = it.cy; pCen[q+2] = it.cz; pCen[q+3] = it.r; };
const seg = (it, a, b, al) => { const p = W(it, a[0], a[1], a[2]), q = W(it, b[0], b[1], b[2]); fl(p[0], p[1], p[2], q[0], q[1], q[2], WHITE, al, [it.cx, it.cy, it.cz, it.r]); };
function parts(it){                                       // split one body's items into its inner parts
  const key = it.whole ? GROUPS[S.by].of : (S.by === "project" ? i => iType[i] : i => iProj[i]+1), m = new Map(); let t0 = 1e9, t1 = -1e9;
  for(const i of it.items){ const k = key(i); let a = m.get(k); if(!a) m.set(k, a = []); a.push(i); const t = iTm[i]; if(t < t0) t0 = t; if(t > t1) t1 = t; }
  const ord = [...m.keys()].sort((a, b) => m.get(b).length-m.get(a).length), n = it.items.length; if(t1-t0 < 3) t0 = Math.max(0, t1-3);
  return {ord, items:ord.map(k => m.get(k)), share:ord.map(k => m.get(k).length/n), n:ord.length, u:i => clamp((iTm[i]-t0)/(t1-t0), 0, 1)}; }
let BT = null;
function bodyTree(){ if(BT) return BT;                     // the nerve tree, grown once for the midline and the right side and then mirrored. Units here are centimetre-like; the result is scaled to the body's local space.
  const rnd = rngF(4242), gs = () => { let u = 0; while(u < 1e-7) u = rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*rnd()); }, V = []; let gen = 0;
  const add = (x, y, z, p) => { V.push([x, y, z, p, gen]); return V.length-1; };
  const chain = (p, pts, wob) => { let last = p; wob = wob === undefined ? 0.7 : wob;
    for(const q of pts){ const a = V[last], d = Math.hypot(q[0]-a[0], q[1]-a[1], q[2]-a[2]), n = Math.max(1, Math.round(d/3.5));
      for(let i=1;i<=n;i++){ const f = i/n, j = i < n ? wob : 0; last = add(a[0]+(q[0]-a[0])*f+(rnd()-0.5)*j, a[1]+(q[1]-a[1])*f+(rnd()-0.5)*j, a[2]+(q[2]-a[2])*f+(rnd()-0.5)*j, last); } }
    return last; };
  const root = add(0, 84, -2, -1); chain(root, [[0, 89, -2.6], [0, 95.5, -1.5]], 0.3);                             // brainstem
  const cordA = V.length, cpts = []; for(let y=78;y>=-24;y-=6) cpts.push([0, y, -2-3*Math.sin((84-y)/108*Math.PI*1.5)]); chain(root, cpts, 0.25); const cordB = V.length;      // spinal cord
  const cordAt = y => { let b = cordA, bd = 1e9; for(let v=cordA;v<cordB;v++){ const d = Math.abs(V[v][1]-y); if(d < bd){ bd = d; b = v; } } return b; };
  const sideA = V.length; gen = 1;
  for(let L=0;L<12;L++){ const y0 = 62-L*4.4, Rx = 25*(0.8+0.2*Math.sin(Math.PI*(L+1)/13)), pts = [], kmax = 5+((rnd()*2) | 0), dr = 9+5*rnd()+(L > 8 ? 9 : 0);      // nerves between the ribs wrap the chest
    for(let k=1;k<=kmax;k++){ const ph = 0.45+k*0.375; pts.push([Rx*Math.sin(ph), y0-dr*ph/2.7+gs()*0.7, 8-14*Math.cos(ph)]); } chain(cordAt(y0), pts, 1.2); }
  chain(cordAt(80), [[5, 82, -3], [8.5, 88, -6], [8, 95, -10]], 0.8); chain(cordAt(78), [[6, 79, 1], [10, 82, 4], [11, 88, 3]], 0.8); chain(cordAt(78), [[7, 77, -3], [13, 76, -4], [19, 73, -3]], 0.8);      // neck
  const SHO = chain(cordAt(74), [[14, 73, -3], [27, 68, -1]], 1.0);                                                 // shoulder
  for(const [y, yy] of [[78, 70], [70, 66.5], [66, 65]]) chain(cordAt(y), [[13, (y+yy)/2+1, -2], [25+rnd(), yy, rnd()*2]], 1.0);
  const wr = []; for(let j=0;j<4;j++){ const ox = (j-1.5)*2.6, oz = j % 2 ? 3 : -3, e = chain(SHO, [[33+ox*0.6, 50+gs(), oz*0.7], [39+ox, 29+gs()*2, -2+oz]], 1.2); wr.push(chain(e, [[44+ox, 10+gs()*2, 2+oz*0.8], [47.5+ox*0.9, -7, 5+oz*0.5]], 1.2)); }      // arm
  for(let f=0;f<5;f++){ const tx = 47.5+(f-2)*3.6, ty = -28+[7, 1.5, 0, 1.5, 4][f], tz = 9+(f === 0 ? 4.5 : 0), kn = chain(wr[[0, 1, 1, 2, 3][f]], [[47+(f-2)*2.3, -15, 7]], 0.5); chain(kn, [[tx-0.55, ty, tz]], 0.3); chain(kn, [[tx+0.55, ty+0.7, tz]], 0.3); }      // fingers
  const HP = chain(cordAt(-20), [[7, -26, -2], [12, -31, 0]], 1.0);                                                 // hip
  for(const y of [4, -4, -12]) chain(cordAt(y), [[6, y-10, -1], [11+rnd(), -29+rnd()*2, rnd()*2-1]], 1.0);
  chain(cordAt(8), [[9, -8, 4], [13, -44, 8], [15, -72, 7]], 1.3);
  let af = 0; for(let j=0;j<4;j++){ const ox = (j-1.5)*2.4, oz = j % 2 ? 4 : -4, k = chain(HP, [[14+ox*0.7, -55+gs()*2, oz*0.8], [15+ox, -80, oz]], 1.2), a = chain(k, [[16+ox, -104+gs()*2, oz*0.7-1], [16+ox*0.8, -126, oz*0.5-2]], 1.2); if(j === 1) af = a; }      // leg
  for(let f=0;f<5;f++) chain(af, [[13.5+f*1.7, -133, 7], [10.5+f*3, -138.5, 15+(f === 0 ? 1 : 0)]], 0.5);          // toes
  const sy = chain(cordAt(72), [[4.2, 66, 1.5], [4.6, 40, 3]], 0.5); chain(sy, [[4.4, 16, 2.5], [3.6, -12, 1]], 0.5);      // the chain beside the spine
  const vg = chain(root, [[4.5, 80, 3], [6, 70, 7], [6.5, 56, 10]], 0.9); for(let k=0;k<9;k++) chain(vg, [[Math.abs(6.5+gs()*4.5), 56+gs()*4.5, 10+gs()*3]], 0.8);      // heart and gut
  const vg2 = chain(vg, [[5, 42, 12], [3, 30, 12.5]], 0.9); for(let k=0;k<15;k++) chain(vg2, [[Math.abs(3+gs()*6), 30+gs()*6, 12.5+gs()*3.5]], 0.8);
  const cx = x => Math.max(0.5, x);
  for(let q=0;q<4;q++){ const base = V.length, cnt = [170, 280, 340, 460][q];                                        // four rounds of finer branches, each staying on its side of the midline
    for(let k=0;k<cnt;k++){ const v = sideA+((rnd()*(base-sideA)) | 0), a = V[v], l = [7, 4.5, 3, 1.8][q]+[11, 6, 4, 2.4][q]*rnd(), dx = gs()+0.5, dy = gs()-0.6, dz = gs(), nn = l/Math.hypot(dx, dy, dz); gen = 2+q;
      chain(v, [[cx(a[0]+dx*nn*0.5+gs()*l*0.12), a[1]+dy*nn*0.5+gs()*l*0.12, a[2]+dz*nn*0.5+gs()*l*0.12], [cx(a[0]+dx*nn), a[1]+dy*nn, a[2]+dz*nn]], 0.6); } }
  const n0 = V.length, map = new Int32Array(n0); for(let v=0;v<n0;v++){ if(v < sideA){ map[v] = v; continue; } map[v] = V.length; const a = V[v]; V.push([-a[0], a[1], a[2], a[3] < sideA ? a[3] : map[a[3]], a[4]]); }      // mirror
  const L = v => [V[v][0]/135, (V[v][1]+8)/135, V[v][2]/135], WT = [5, 2.2, 1.5, 1.1, 0.9, 0.8], AL = [0.9, 0.55, 0.34, 0.24, 0.17, 0.12], edges = [], raw = [];
  for(let v=0;v<V.length;v++){ const p = V[v][3]; if(p < 0) continue; const a = L(p), b = L(v), g2 = V[v][4], len = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]), m = Math.max(1, Math.ceil(len/0.012)); edges.push([a, b, AL[g2]]);
    for(let q=0;q<m;q++){ const f0 = q/m, f1 = (q+1)/m; raw.push([a[0]+(b[0]-a[0])*f0, a[1]+(b[1]-a[1])*f0, a[2]+(b[2]-a[2])*f0, a[0]+(b[0]-a[0])*f1, a[1]+(b[1]-a[1])*f1, a[2]+(b[2]-a[2])*f1, g2, len/m*WT[g2]]); } }
  raw.sort((x, y) => (y[1]+y[4])-(x[1]+x[4]));              // top of the body first
  const n = raw.length, pc = new Float32Array(n*7), wt = new Float32Array(n), cum = new Float32Array(n+1); raw.forEach((r, k) => { pc.set(r.slice(0, 7), k*7); wt[k] = r[7]; cum[k+1] = cum[k]+r[7]; }); for(let k=0;k<=n;k++) cum[k] /= cum[n] || 1;
  return BT = {edges, pc, wt, cum, n}; }
const partLabel = (it, P, j, x, y, z, opt) => { if(it.whole && P.n <= 12) labels.push(Object.assign({t:GROUPS[S.by].meta[P.ord[j]][0], p:W(it, x, y, z), c:"", cen:[it.cx, it.cy, it.cz, it.r]}, opt)); };
function wander(start, dir, len, seed, bend){ const n = Math.max(5, Math.round(len*26)), pts = [start.slice()]; let d = dir.slice(), p = start.slice();
  for(let k=1;k<=n;k++){ const t = k*0.33; d = unit3([d[0]+bend*(vnoise(seed, t, 1.7)-0.5), d[1]+bend*(vnoise(seed, t, 5.3)-0.5), d[2]+bend*(vnoise(seed, t, 9.9)-0.5)]);
    const l = Math.hypot(p[0], p[1], p[2]) || 1; if((d[0]*p[0]+d[1]*p[1]+d[2]*p[2])/l < 0.3) d = unit3([d[0]+p[0]/l*0.35, d[1]+p[1]/l*0.35, d[2]+p[2]/l*0.35]);      // keep growing away from the centre
    p = [p[0]+d[0]*len/n, p[1]+d[1]*len/n, p[2]+d[2]*len/n]; pts.push(p); }
  return pts; }
const along = (pts, f, o) => { const x = clamp(f, 0, 1)*(pts.length-1), i = Math.min(pts.length-2, Math.floor(x)), g = x-i; for(let k=0;k<3;k++) o[k] = pts[i][k]+(pts[i+1][k]-pts[i][k])*g; return i; };
let brId = 0;
function strand(it, items, pts, w, a0, a1){ const o = [0,0,0], id = brId++; let t0 = 1e9, t1 = -1e9;      // draw one fibre and seat its items along it by date: old at the root, new at the tip
  for(const i of items){ t0 = Math.min(t0, iTm[i]); t1 = Math.max(t1, iTm[i]); }
  for(let k=0;k<pts.length-1;k++) seg(it, pts[k], pts[k+1], a0+(a1-a0)*k/(pts.length-1));
  for(const i of items){ const f = t1-t0 > 0.5 ? (iTm[i]-t0)/(t1-t0) : R(), f2 = 0.06+0.94*Math.pow(clamp(f, 0, 1), 0.85); along(pts, f2, o); let wj = w*(1.5-0.9*f2);
    if(hash(i*13+5) % 100 < 34){ const key = id*64+Math.floor(f2*10), z = hr(key*3+1)*2-1, az = hr(key*3+2)*TAU, sq = Math.sqrt(1-z*z), L = (0.025+0.065*hr(key*3+3))*R(); o[0] += sq*Math.cos(az)*L; o[1] += z*L; o[2] += sq*Math.sin(az)*L; wj *= 0.45; }
    put(i, it, o[0]+gauss()*wj, o[1]+gauss()*wj, o[2]+gauss()*wj); } }
const SH = {
  neuron(it){ const P = parts(it), n = P.n, mx = P.share[0] || 1, two = it.whole && S.by !== "project", o = [0,0,0];      // one fibre per part, growing out of a glowing core
    for(let j=0;j<n;j++){ const y = n > 1 ? 0.9-1.25*j/(n-1) : 0.85, q = Math.sqrt(Math.max(0, 1-y*y)), az = j*2.39996+it.id*1.3+0.5, d = [q*Math.cos(az), y, q*Math.sin(az)], sd = it.id*37.1+j*5.3, rel = Math.sqrt(P.share[j]/mx), items = P.items[j]; let tip;
      if(!two){ const pts = wander([d[0]*0.04, d[1]*0.04, d[2]*0.04], d, 0.42+0.5*rel, sd, 0.55); strand(it, items, pts, it.whole ? 0.034 : 0.05, 0.8, 0.15); tip = pts[pts.length-1]; }
      else { const trunk = wander([d[0]*0.04, d[1]*0.04, d[2]*0.04], d, 0.24+0.24*rel, sd, 0.4); for(let k=0;k<trunk.length-1;k++) seg(it, trunk[k], trunk[k+1], 0.9-0.4*k/trunk.length); tip = trunk[trunk.length-1];
        const subs = new Map(); for(const i of items){ const p = iProj[i]; let a = subs.get(p); if(!a) subs.set(p, a = {items:[], t0:1e9}); a.items.push(i); a.t0 = Math.min(a.t0, iTm[i]); }
        const list = [...subs.values()].sort((a, b) => a.t0-b.t0), m = list.length, smx = Math.max(...list.map(a => a.items.length));      // within a part, each project is a branch; older projects leave the trunk first
        list.forEach((a, k) => { const f = m > 1 ? 0.3+0.7*k/(m-1) : 1, bi = along(trunk, f, o), base = o.slice(), dt = unit3([trunk[bi+1][0]-trunk[bi][0], trunk[bi+1][1]-trunk[bi][1], trunk[bi+1][2]-trunk[bi][2]]);
          const p1 = unit3(cross3(dt, fib(hash(k*7+j*13+3) % 89, 89))), p2 = cross3(dt, p1), th = k*2.4+j, pp = [0,1,2].map(c => p1[c]*Math.cos(th)+p2[c]*Math.sin(th)), an = 0.55+0.5*hr(k*31+j*7), bd = unit3([0,1,2].map(c => dt[c]*Math.cos(an)+pp[c]*Math.sin(an)));
          strand(it, a.items, wander(base, bd, (0.2+0.42*Math.sqrt(a.items.length/smx))*(0.55+0.45*rel), sd+k*3.7+1, 0.6), 0.026, 0.6, 0.1); }); }
      partLabel(it, P, j, tip[0], tip[1], tip[2], {lead:[it.cx, it.cy, it.cz]}); } },
  galaxy(it){ const P = parts(it), n = P.n, arm = (j, r) => j/n*TAU+2.5*Math.log(1+r*8);       // one spiral arm per part; old at the core, new at the rim
    for(let j=0;j<n;j++){ for(const i of P.items[j]){ const r = 0.05+0.93*Math.pow(P.u(i), 0.8), core = R() < 0.07, th = arm(j, r)+gauss()*(core ? 0.9 : 0.05+0.5/n), sp = 0.005+r*0.022;
        put(i, it, Math.cos(th)*r+gauss()*sp, gauss()*(0.034*Math.exp(-r/0.26)+0.006+(core ? 0.02 : 0)), Math.sin(th)*r+gauss()*sp); }
      const a = arm(j, 0.98); partLabel(it, P, j, Math.cos(a)*1.07, 0, Math.sin(a)*1.07); } },
  orbit(it){ const P = parts(it), n = P.n, gap = n > 12 ? 0.012 : 0.035; let sum = 0, r = 0.14; const w = P.share.map(v => { const q = Math.max(0.12, Math.sqrt(v)); sum += q; return q; });
    for(let j=0;j<n;j++){ const wd = w[j]/sum*(0.86-gap*n);                                    // one ring per part; one turn runs from the oldest item to the newest
      for(const i of P.items[j]){ const a = (0.035+0.93*P.u(i))*TAU, q = r+wd*(0.04+0.92*R()); put(i, it, Math.cos(a)*q, gauss()*0.006, Math.sin(a)*q); }
      partLabel(it, P, j, r+wd/2, 0, 0); r += wd+gap; } },
  globe(it){ const P = parts(it);                                                                // one ball; each part is a patch of it
    for(let j=0;j<P.n;j++){ const d = fib(j, P.n), sp = P.n === 1 ? 9 : 0.3+0.95*Math.sqrt(P.share[j]);
      for(const i of P.items[j]){ const x = d[0]+gauss()*sp, y = d[1]+gauss()*sp, z = d[2]+gauss()*sp, l = Math.hypot(x, y, z) || 1, r = R() < 0.3 ? 0.93+0.07*R() : Math.cbrt(R())*0.95; put(i, it, x/l*r, y/l*r, z/l*r); }
      partLabel(it, P, j, d[0]*1.02, d[1]*1.02, d[2]*1.02, {lead:[it.cx, it.cy, it.cz]}); } },
  shell(it){ const P = parts(it), n = P.n, th = 0.8/n, CUT = 0.85;                               // nested shells with a slice cut out; the smallest part is innermost; old at the bottom, new at the top
    for(let j=0;j<n;j++){ const r0 = 0.2+0.8*(n-1-j)/n;
      for(const i of P.items[j]){ const lat = (P.u(i)-0.5)*2.7+gauss()*0.03, az = CUT+R()*(TAU-2*CUT), q = r0+R()*th*0.55, cl = Math.cos(lat); put(i, it, cl*Math.sin(az)*q, Math.sin(lat)*q, cl*Math.cos(az)*q); }
      const lat = -0.95+1.9*j/Math.max(1, n-1), q = r0+th*0.27; partLabel(it, P, j, Math.cos(lat)*Math.sin(CUT)*q, Math.sin(lat)*q, Math.cos(lat)*Math.cos(CUT)*q, {left:true}); } },
  body(it){ const B = bodyTree(), P = parts(it), n = P.n, BY = 0.875, BS = 0.56, mode = it.mode || "whole", all = it.items.slice().sort((x, y) => iTm[y]-iTm[x]), N0 = all.length; if(!N0) return;      // a human nervous system: brain, cord, and the nerves out to fingers and toes
    const inBrain = (i, d0, sp, lo, hi) => { const w = lo === undefined ? R() : 1; let px = 0, py = 0, pz = 0;
      if(w < 0.09){ const sd = R() < 0.5 ? -1 : 1, u = unit3([gauss(), gauss(), gauss()]), rr = 0.82+0.18*R(); px = sd*0.07+u[0]*0.085*rr; py = -0.115+Math.round(u[1]*0.05*rr*90)/90+gauss()*0.0015; pz = -0.14+u[2]*0.075*rr; if(px*sd < 0.004) px = sd*0.004; }      // cerebellum: two small leaves, finely layered
      else if(w < 0.13){ const f = R(), a = R()*TAU, rr = 0.034*(1-0.4*f)*(0.85+0.15*R()); px = Math.cos(a)*rr; py = -0.1-0.246*f; pz = -0.05+0.023*f+Math.sin(a)*rr; }                                                // brainstem
      else for(let tr=0;tr<8;tr++){ let x, y, z; if(lo !== undefined){ x = lo+R()*(hi-lo); const rr = Math.sqrt(Math.max(0, 1-x*x)), ph = R()*TAU; y = rr*Math.cos(ph); z = rr*Math.sin(ph); } else { x = d0[0]+gauss()*sp; y = d0[1]*0.8+gauss()*sp; z = d0[2]+gauss()*sp; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; }      // cortex: a folded shell with two unequal halves
        const sd = x < 0 ? -1 : 1, lump = 1+0.2*(vnoise(x*1.7+sd*13.7+3, y*1.7+5, z*1.7+8)-0.5), dip = 1-0.3*Math.exp(-(x*x)/0.02)*(y > 0 ? 1 : 0.3), nar = y < 0 ? 1-0.3*y*y : 1;
        const sx = x*0.2*(sd < 0 ? 1.05 : 0.97)*lump*nar, sy = y*0.17*(y < 0 ? 0.72+0.2*x*x : 1)*lump*dip, sz = z*0.25*lump*(1+0.06*sd*z);
        const nz = 0.6*vnoise(sx*22+sd*31.7, sy*22+5.2, sz*18+9.4)+0.4*vnoise(sx*47+3, sy*47+1, sz*40+7), rd = Math.min(Math.abs(nz-0.36), Math.abs(nz-0.5), Math.abs(nz-0.64)), deep = R() < 0.3, sh = deep ? 0.35+0.55*Math.sqrt(R()) : 0.95+0.05*R();
        px = sx*sh; if(Math.abs(px) < 0.015) px = sd*(0.015+Math.abs(gauss())*0.004); py = sy*sh; pz = sz*sh+0.01; if(deep || rd >= 0.016 || R() > 0.95) break; }
      put(i, it, px*BS, BY+py*BS, pz*BS); };
    const TH = [0.011, 0.0055, 0.004, 0.003, 0.0025, 0.002], onPiece = (i, k) => { const o = k*7, f = R(), th = TH[B.pc[o+6]]; put(i, it, B.pc[o]+(B.pc[o+3]-B.pc[o])*f+gauss()*th, B.pc[o+1]+(B.pc[o+4]-B.pc[o+1])*f+gauss()*th, B.pc[o+2]+(B.pc[o+5]-B.pc[o+2])*f+gauss()*th); };
    const pieceAt = q => { let lo = 0, hi = B.n; q = clamp(q, 0, 0.999999); while(hi-lo > 1){ const m = (lo+hi) >> 1; if(B.cum[m] <= q) lo = m; else hi = m; } return lo; }, yAt = q => { const o = pieceAt(q)*7; return (B.pc[o+1]+B.pc[o+4])/2; };
    for(const e of B.edges) seg(it, e[0], e[1], e[2]);
    const cenL = [it.cx, it.cy, it.cz, it.r];
    if(mode === "whole" || n < 2){ const nb = Math.round(N0*0.18), m = N0-nb, tCut = iTm[all[Math.max(0, nb-1)]], seed = new Map(), spd = new Map();      // time runs down the body: the newest fifth is the brain, the rest fills the nerves evenly, oldest at the toes
      for(let j=0;j<n;j++){ const d0 = fib(j, n); seed.set(P.ord[j], d0); spd.set(P.ord[j], n === 1 ? 9 : 0.3+0.95*Math.sqrt(P.share[j])); partLabel(it, P, j, d0[0]*0.2*BS, BY+d0[1]*0.136*BS, d0[2]*0.25*BS, {lead:W(it, 0, BY, 0)}); }
      const key = GROUPS[S.by].of; for(let k=0;k<nb;k++){ const i = all[k], g = it.whole ? key(i) : P.ord[0]; inBrain(i, seed.get(g) || [0, 1, 0], spd.get(g) || 9); }
      for(let k=nb;k<N0;k++) onPiece(all[k], pieceAt((k-nb+R()*(1+m*0.004))/(m*1.004)));
      if(it.whole){ const my = tm => MON[Math.floor(tm) % 12]+" "+(2021+Math.floor(tm/12)); labels.push({t:"Brain · since "+my(tCut), p:W(it, 0.3, BY+0.13, 0), c:"yr", left:true});
        for(let yv=0, k=nb;yv<YEARS.length;yv++){ const y = YEARS.length-1-yv; let k1 = k; while(k1 < N0 && iTm[all[k1]] >= y*12) k1++; if(k1 > k && k1-k > m*0.012) labels.push({t:String(2021+y), p:W(it, -0.5, yAt(((k+k1)/2-nb)/m), 0), c:"yr", right:true}); k = k1; } }
      return; }
    const g = GROUPS[S.by], cnt = groupStats(), rows = [...Array(cnt.length).keys()].filter(k => cnt[k]); if(S.by === "year") rows.reverse(); else if(S.by !== "status") rows.sort((x, y) => cnt[y]-cnt[x]);      // still one body: the first group is the brain, each other group owns a stretch of the nerves
    const byRow = new Map(); for(const i of all){ const k = g.of(i); let a = byRow.get(k); if(!a) byRow.set(k, a = []); a.push(i); }
    const ac = mode === "table" ? ACROSS[S.across] : null, rest = N0-byRow.get(rows[0]).length; let qa = 0;
    rows.forEach((k, r) => { const items = byRow.get(k); let cols = null, cq = null;
      if(ac){ const cc = new Map(); for(const i of items){ const c = ac.of(i); cc.set(c, (cc.get(c) || 0)+1); } cols = [...cc.keys()].sort((x, y) => x-y); cq = new Map(); let acc = 0; for(const c of cols){ cq.set(c, [acc/items.length, (acc+cc.get(c))/items.length]); acc += cc.get(c); } }      // table: a row's stretch is split left to right by the second property
      if(r === 0){ for(const i of items){ if(ac){ const q = cq.get(ac.of(i)); inBrain(i, null, 0, -1+2*q[0], -1+2*q[1]); } else inBrain(i, [0, 1, 0], 9); }
        labels.push({t:g.meta[k][0], p:W(it, -0.115*BS*1.9, BY+0.02, 0.05), c:"", lead:W(it, 0, BY, 0), solid:true, cen:cenL}); return; }
      const qb = qa+items.length/Math.max(1, rest), ia = pieceAt(qa), ib = Math.max(ia+1, Math.min(B.n, pieceAt(qb)+1));
      if(ac){ const idx = []; for(let p=ia;p<ib;p++) idx.push(p); idx.sort((x, y) => (B.pc[x*7]+B.pc[x*7+3])-(B.pc[y*7]+B.pc[y*7+3])); const cw = new Float32Array(idx.length+1); idx.forEach((p, j) => { cw[j+1] = cw[j]+B.wt[p]; });
        for(const i of items){ const q = cq.get(ac.of(i)), u = (q[0]+R()*(q[1]-q[0]))*cw[idx.length]; let lo = 0, hi = idx.length; while(hi-lo > 1){ const mm = (lo+hi) >> 1; if(cw[mm] <= u) lo = mm; else hi = mm; } onPiece(i, idx[lo]); } }
      else items.forEach((i, x) => onPiece(i, pieceAt(qa+(x+R())/items.length*(qb-qa))));      // groups: newest at the top of the stretch
      const ym = yAt((qa+qb)/2); let xm = 0.05; for(let p=ia;p<ib;p++) xm = Math.max(xm, Math.abs(B.pc[p*7]), Math.abs(B.pc[p*7+3])); const sd = ac ? -1 : r % 2 ? -1 : 1;
      if(rows.length <= 30 && (rows.length <= 12 || yAt(qa)-yAt(qb) > 0.035)) labels.push({t:g.meta[k][0], p:W(it, sd*xm, ym, 0.02), c:rows.length > 12 ? "yr" : "", lead:W(it, 0, ym+0.01, 0), solid:true, cen:cenL});
      qa = qb; }); },
  sunflower(it){ const items = it.items.slice().sort((a, b) => iTm[a]-iTm[b]), n = items.length, GA = 2.399963229728653, RR = 0.97, C = [it.cx, it.cy, it.cz, it.r];      // a seed head: the k-th item by date sits k golden-angle turns round and √k out, so every item gets the same room and time reads outward like tree rings
    const dome = r => 0.07*(1-r*r/(RR*RR)), at = k => { const r = RR*Math.sqrt((k+0.5)/n), a = k*GA; return [Math.cos(a)*r, dome(r), Math.sin(a)*r]; };
    for(let k=0;k<n;k++){ const p = at(k); put(items[k], it, p[0], p[1], p[2]); }
    for(let F0=2, F=3; F<n; ){ const k0 = F*F/5.62, lo = Math.floor(k0/1.45), hi = Math.min(n-F, Math.ceil(k0*1.45)), m = Math.max(1, Math.round(F/(it.whole ? 34 : 8)));      // the spirals the eye picks out: seed k joins seed k + F, F a Fibonacci number, drawn where that pair sits closest
      for(let k=lo;k<hi;k++) if((k % F) % m === 0) seg(it, at(k), at(k+F), 0.34);
      const nx = F0+F; F0 = F; F = nx; }
    if(it.whole) for(let y=0, k=0;y<YEARS.length && k<n;y++){ let k1 = k; while(k1 < n && iTm[items[k1]] < (y+1)*12) k1++; if(k1 === k) continue;      // one ring per year: its width is how much that year added
      const r1 = RR*Math.sqrt(k1/n), rm = RR*Math.sqrt((k+k1)/2/n); if(k1 < n) for(let q=0;q<144;q++){ const a = q/144*TAU, b = (q+1)/144*TAU; seg(it, [Math.cos(a)*r1, dome(r1), Math.sin(a)*r1], [Math.cos(b)*r1, dome(r1), Math.sin(b)*r1], 0.7); }
      labels.push({t:String(2021+y), p:W(it, rm, dome(rm)+0.01, 0), c:"", cen:C}); k = k1; } },
  nebula(it){ const P = parts(it), n = P.n;                                                      // a loose cloud; each part is a clump tied to the centre
    for(let j=0;j<n;j++){ const sd = it.id*131+j*17, d = fib(j, n), dist = n === 1 ? 0 : 0.22+0.52*hr(sd+1), c = [d[0]*dist, d[1]*dist, d[2]*dist], rad = n === 1 ? 0.5 : 0.14+0.4*Math.sqrt(P.share[j]), ax = fib(hash(sd) % 97, 97);
      if(n > 1) seg(it, [0,0,0], c, 0.24);
      for(const i of P.items[j]){ const far = R() < 0.1 ? 2.4 : 1, st = gauss()*rad*0.9*far; put(i, it, c[0]+gauss()*rad*0.45*far+ax[0]*st, c[1]+gauss()*rad*0.45*far+ax[1]*st, c[2]+gauss()*rad*0.45*far+ax[2]*st); }
      partLabel(it, P, j, c[0], c[1]+rad*0.9+0.04, c[2]); } }
};
const DISC = {galaxy:1, orbit:1, sunflower:1}, CORE = {sunflower:0, neuron:0.034, galaxy:0.05, nebula:0.03, globe:0.03, shell:0.06, orbit:0.035, block:0, body:0};
const mk = (items, cx, cy, cz, r, whole, tilt) => ({items, cx, cy, cz, r, whole, ct:Math.cos(tilt), st:Math.sin(tilt), id:insts.length});
function buildView(){ const g = GROUPS[S.by], sh = S.shape, lay = S.lay; insts = []; labels = []; brId = 0;
  if(sh === "block") return ({whole:layoutTracks, groups:layoutMosaic, table:layoutMatrix})[lay]();
  if(sh === "body" && lay !== "whole"){ const all = []; for(let i=0;i<NI;i++) if(RANK[i] < S.count) all.push(i); const sc = clamp(Math.pow(S.count/SCN, 0.3), 0.2, 1), it = mk(all, 0, 0, 0, 62*sc, true, 0);      // a second brain is one body, however it is arranged
    it.mode = lay; insts.push(it); viewAxis = [0, 1, 0]; SH.body(it); extent = {w:46*sc, h:66*sc, cy:0}; return; }
  const disc = !!DISC[sh], tilt = disc && lay !== "whole" ? 1.0 : 0; viewAxis = [0, Math.cos(tilt), Math.sin(tilt)];                             // discs lie flat when alone and lean toward you in a grid
  if(lay === "whole"){ const all = []; for(let i=0;i<NI;i++) if(RANK[i] < S.count) all.push(i); const sc = clamp(Math.pow(S.count/SCN, 0.3), 0.2, 1);      // a small record makes a small body
    const it = mk(all, 0, 0, 0, 62*sc, true, 0); insts.push(it); SH[sh](it); extent = disc ? {w:78*sc, h:62*sc, cy:0} : sh === "body" ? {w:42*sc, h:66*sc, cy:0} : {w:76*sc, h:74*sc, cy:0}; return; }
  if(lay === "groups"){ const b = new Map(); for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const k = g.of(i); let a = b.get(k); if(!a) b.set(k, a = []); a.push(i); }
    const ord = [...b.keys()].sort((x, y) => b.get(y).length-b.get(x).length), n = ord.length, rad = [], cx = [], cy = []; let acc = 0;
    ord.forEach((k, j) => { const c = b.get(k).length; rad[j] = sh === "neuron" || sh === "body" || disc ? 0.62*Math.sqrt(c)+5 : sh === "nebula" ? 3.3*Math.cbrt(c)+4 : 2.4*Math.cbrt(c)+3; const r = 1.3*Math.sqrt(acc), a = j*2.39996; cx[j] = Math.cos(a)*r; cy[j] = Math.sin(a)*r*0.72; acc += rad[j]*rad[j]; });
    const hy = disc ? 0.8 : 1;                                                                  // a leaning disc takes less height
    for(let q=0;q<200;q++) for(let i=0;i<n;i++) for(let j=i+1;j<n;j++){ let dx = cx[j]-cx[i], dy = (cy[j]-cy[i])/hy; const d = Math.hypot(dx, dy) || 0.01, need = (rad[i]+rad[j])*1.1;
      if(d < need){ const p = (need-d)/d*0.5; dx *= p; dy *= p*hy; cx[i] -= dx; cy[i] -= dy; cx[j] += dx; cy[j] += dy; } }
    let mx = 0, my = 0;
    ord.forEach((k, j) => { const it = mk(b.get(k), cx[j], cy[j], disc || sh === "neuron" ? 0 : (hr(k*77+3)-0.5)*20, rad[j], false, tilt); insts.push(it); SH[sh](it);
      labels.push({t:g.meta[k][0], p:[cx[j], cy[j]+rad[j]*hy+2.5, it.cz], c:""}); mx = Math.max(mx, Math.abs(cx[j])+rad[j]); my = Math.max(my, Math.abs(cy[j])+rad[j]*hy); });
    extent = {w:mx+6, h:my+9, cy:0}; return; }
  const ac = ACROSS[S.across], cnt = groupStats(), rows = [...Array(cnt.length).keys()].filter(k => cnt[k]); if(S.by !== "year" && S.by !== "status") rows.sort((x, y) => cnt[y]-cnt[x]);
  const cc = new Int32Array(ac.meta.length); for(let i=0;i<NI;i++) if(RANK[i] < S.count) cc[ac.of(i)]++; const cols = [...Array(cc.length).keys()].filter(k => cc[k]);
  const nr = rows.length, nc = cols.length, ri = new Int32Array(cnt.length), ci = new Int32Array(cc.length); rows.forEach((k, j) => ri[k] = j); cols.forEach((k, j) => ci[k] = j);
  const cells = new Map(); let mxc = 1; for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const q = ri[g.of(i)]*nc+ci[ac.of(i)]; let a = cells.get(q); if(!a) cells.set(q, a = []); a.push(i); if(a.length > mxc) mxc = a.length; }
  const cw = Math.min(150/nc, 104/nr, 34), ch = cw, Wd = cw*nc, Hd = ch*nr, x0 = -Wd/2, y0 = Hd/2;
  for(const [q, items] of cells){ const r = Math.floor(q/nc), c = q % nc, it = mk(items, x0+(c+0.5)*cw, y0-(r+0.5)*ch, 0, 0.46*Math.min(cw, ch)*(0.42+0.58*Math.sqrt(items.length/mxc)), false, tilt); insts.push(it); SH[sh](it); }
  for(let r=0;r<=nr;r++) fl(x0, y0-r*ch, 0, x0+Wd, y0-r*ch, 0, WHITE, 0.14); for(let c=0;c<=nc;c++) fl(x0+c*cw, y0, 0, x0+c*cw, y0-Hd, 0, WHITE, 0.14);
  labels = cols.map((k, j) => ({t:ac.meta[k][0], p:[x0+(j+0.5)*cw, y0+3, 0], c:"yr"}));
  if(nr <= 30) rows.forEach((k, j) => labels.push({t:g.meta[k][0], p:[x0-2, y0-(j+0.5)*ch, 0], c:nr > 12 ? "yr" : "", right:true}));
  extent = {w:Wd/2+(nr <= 30 ? 30 : 5), h:Hd/2+8, cy:1};
}
let webPairs = new Int32Array(0), webData = new Float32Array(0);
function buildWeb(){ if(S.shape !== "neuron" && S.shape !== "nebula"){ webPairs = new Int32Array(0); webData = new Float32Array(0); return; }      // links between neighbouring items of the same project
  const cell = S.lay === "whole" ? 2.2 : 1.5, grid = new Map(), key = (x, y, z) => ((Math.floor(x/cell)+512) << 20) | ((Math.floor(y/cell)+512) << 10) | (Math.floor(z/cell)+512), out = [];
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const k = key(pTo[i*3], pTo[i*3+1], pTo[i*3+2]); let a = grid.get(k); if(!a) grid.set(k, a = []); a.push(i); }
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const x = pTo[i*3], y = pTo[i*3+1], z = pTo[i*3+2]; let b1 = -1, d1 = cell*cell, b2 = -1, d2 = cell*cell;
    for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) for(let dz=-1;dz<=1;dz++){ const a = grid.get(key(x+dx*cell, y+dy*cell, z+dz*cell)); if(!a) continue;
      for(const j of a){ if(j === i || iProj[j] !== iProj[i]) continue; const d = (pTo[j*3]-x)**2+(pTo[j*3+1]-y)**2+(pTo[j*3+2]-z)**2; if(d < d1){ b2 = b1; d2 = d1; b1 = j; d1 = d; } else if(d < d2){ b2 = j; d2 = d; } } }
    if(b1 >= 0) out.push(i, b1); if(b2 >= 0 && (hash(i) & 1)) out.push(i, b2); }
  webPairs = Int32Array.from(out); webData = new Float32Array(webPairs.length*11); }
function fillWeb(){ for(let v=0;v<webPairs.length;v++){ const i = webPairs[v], o = v*11, pr = webPairs[v ^ 1]; webData[o+7] = pCen[i*4]; webData[o+8] = pCen[i*4+1]; webData[o+9] = pCen[i*4+2]; webData[o+10] = pCen[i*4+3]; webData[o] = pTo[i*3]; webData[o+1] = pTo[i*3+1]; webData[o+2] = pTo[i*3+2];
    webData[o+3] = pCol[i*3]; webData[o+4] = pCol[i*3+1]; webData[o+5] = pCol[i*3+2]; webData[o+6] = 0.13*Math.min(pMisc[i*4], pMisc[pr*4]); }
  if(gl && bWeb){ gl.bindBuffer(gl.ARRAY_BUFFER, bWeb); gl.bufferData(gl.ARRAY_BUFFER, webData.length ? webData : new Float32Array(11), gl.DYNAMIC_DRAW); } }
function layoutTracks(){ const g = GROUPS[S.by], cnt = groupStats(), n = cnt.length, ord = [...Array(n).keys()].filter(k => cnt[k]).sort((a, b) => cnt[b]-cnt[a]);
  const y0 = new Float32Array(n), h = new Float32Array(n); let sum = 0; for(const k of ord){ h[k] = Math.max(1.4, Math.sqrt(cnt[k])); sum += h[k]; } const H = Math.min(78, 22+ord.length*3.4); let acc = H/2; for(const k of ord){ h[k] = h[k]/sum*H; acc -= h[k]; y0[k] = acc; }
  const W = 156, xOf = tm => (tm/(NM+1)-0.5)*W;
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const k = g.of(i), m = Math.floor(iTm[i]); pTo[i*3] = xOf(m+0.1+R()*0.8); pTo[i*3+1] = y0[k]+h[k]*(0.1+0.8*R()); pTo[i*3+2] = gauss()*0.4; }
  labels = []; for(let y=0;y<YEARS.length;y++) labels.push({t:String(2021+y), p:[xOf(y*12+6), -H/2-4, 0], c:"yr"});
  if(ord.length <= 12) ord.forEach(k => labels.push({t:g.meta[k][0], p:[-W/2-2, y0[k]+h[k]/2, 0], c:"", right:true})); extent = {w:W/2+(ord.length <= 12 ? 26 : 6), h:H/2+8, cy:-1};
}
function squarify(items, x, y, w, h){ const total = items.reduce((q, a) => q+a.v, 0), scale = w*h/total; let i = 0;
  while(i < items.length){ const side = Math.min(w, h); let row = [], sum = 0, best = Infinity, j = i, lo = Infinity, hi = 0;
    while(j < items.length){ const a = items[j].v*scale, s2 = sum+a, nhi = Math.max(hi, a), nlo = Math.min(lo, a), worst = Math.max(side*side*nhi/(s2*s2), s2*s2/(side*side*nlo)); if(worst > best) break; best = worst; hi = nhi; lo = nlo; row.push(items[j]); sum = s2; j++; }
    const thick = sum/side; let off = 0; for(const it of row){ const len = it.v*scale/thick; if(w >= h){ it.x = x; it.y = y+off; it.w = thick; it.h = len; } else { it.x = x+off; it.y = y; it.w = len; it.h = thick; } off += len; }
    if(w >= h){ x += thick; w -= thick; } else { y += thick; h -= thick; } i = j; } }
function layoutMosaic(){ const top = S.by === "project" ? GROUPS.area : GROUPS[S.by], cells = new Map();            // boxes inside boxes: group, then project
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const a = top.of(i), key = a*64+iProj[i]+1; let c = cells.get(key); if(!c) cells.set(key, c = {v:0, a, p:iProj[i]}); c.v++; }
  const groups = new Map(); for(const c of cells.values()){ let q = groups.get(c.a); if(!q) groups.set(c.a, q = {v:0, a:c.a, kids:[]}); q.v += c.v; q.kids.push(c); }
  const gl2 = [...groups.values()].sort((a, b) => b.v-a.v), W = 156, H = 92; squarify(gl2, -W/2, -H/2, W, H); labels = []; for(const q of gl2) q.h = Math.max(1, q.h-3.6);
  const box = (b, c, a) => { fl(b.x, b.y, 0, b.x+b.w, b.y, 0, c, a); fl(b.x+b.w, b.y, 0, b.x+b.w, b.y+b.h, 0, c, a); fl(b.x+b.w, b.y+b.h, 0, b.x, b.y+b.h, 0, c, a); fl(b.x, b.y+b.h, 0, b.x, b.y, 0, c, a); };
  for(const q of gl2){ const c = WHITE; q.kids.sort((a, b) => b.v-a.v); squarify(q.kids, q.x+0.9, q.y+0.9, Math.max(0.5, q.w-1.8), Math.max(0.5, q.h-1.8)); box(q, c, 0.55);
    labels.push({t:top.meta[q.a][0], p:[q.x+0.5, q.y+q.h+1.9, 0], c:"", left:true});
    for(const k of q.kids){ if(q.kids.length > 1) box(k, c, 0.22); if(q.kids.length > 1 && k.p >= 0 && k.w > PROJ[k.p].name.length*1.45+4 && k.h > 6 && labels.length < 44) labels.push({t:PROJ[k.p].name, p:[k.x+1.2, k.y+k.h-2.4, 0], c:"yr", left:true}); } }
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const k = cells.get(top.of(i)*64+iProj[i]+1), px = 0.9, py = 0.9; pTo[i*3] = k.x+px+R()*Math.max(0.1, k.w-2*px); pTo[i*3+1] = k.y+py+R()*Math.max(0.1, k.h-2*py); pTo[i*3+2] = gauss()*0.3; }
  extent = {w:W/2+5, h:H/2+7, cy:1};
}
function layoutMatrix(){ const g = GROUPS[S.by], ac = ACROSS[S.across], cnt = groupStats(), rows = [...Array(cnt.length).keys()].filter(k => cnt[k]); if(S.by !== "year" && S.by !== "status") rows.sort((a, b) => cnt[b]-cnt[a]);
  const cc = new Int32Array(ac.meta.length); for(let i=0;i<NI;i++) if(RANK[i] < S.count) cc[ac.of(i)]++; const cols = [...Array(cc.length).keys()].filter(k => cc[k]);
  const nr = rows.length, nc = cols.length, ri = new Int32Array(cnt.length), ci = new Int32Array(cc.length); rows.forEach((k, j) => ri[k] = j); cols.forEach((k, j) => ci[k] = j);
  const cell = new Int32Array(nr*nc); let mx = 1; for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const q = ri[g.of(i)]*nc+ci[ac.of(i)]; if(++cell[q] > mx) mx = cell[q]; }
  const cw = Math.min(22, 150/nc), ch = Math.min(cw, 92/nr), W = cw*nc, H = ch*nr, x0 = -W/2, y0 = H/2;
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const r = ri[g.of(i)], c = ci[ac.of(i)], q = 0.2+0.8*Math.sqrt(cell[r*nc+c]/mx);            // a block's area follows its count
    pTo[i*3] = x0+(c+0.5)*cw+(R()-0.5)*cw*0.88*q; pTo[i*3+1] = y0-(r+0.5)*ch+(R()-0.5)*ch*0.88*q; pTo[i*3+2] = gauss()*0.25; }
  for(let r=0;r<=nr;r++) fl(x0, y0-r*ch, 0, x0+W, y0-r*ch, 0, NEUTRAL, 0.16); for(let c=0;c<=nc;c++) fl(x0+c*cw, y0, 0, x0+c*cw, y0-H, 0, NEUTRAL, 0.16);
  labels = cols.map((k, j) => ({t:ac.meta[k][0], p:[x0+(j+0.5)*cw, y0+3, 0], c:"yr"}));
  if(nr <= 30) rows.forEach((k, j) => labels.push({t:g.meta[k][0], p:[x0-2, y0-(j+0.5)*ch, 0], c:nr > 12 ? "yr" : "", right:true}));
  extent = {w:W/2+(nr <= 30 ? 30 : 5), h:H/2+8, cy:1};
}
const SHAPES = [["neuron","Neuron","A glowing core with a fibre for each part. Items sit along their fibre by date, oldest at the root, newest at the tip."],
  ["galaxy","Galaxy","A spiral with one arm per part. The oldest items sit at the core, the newest at the rim."],
  ["sunflower","Sunflower","A seed head. Items sit in date order, each a golden-angle turn (137.5°) from the last, so every item gets the same room. Time reads outward like tree rings, and the spirals come in Fibonacci numbers."],
  ["orbit","Orbit","Rings seen from above, one per part. One turn runs from the oldest item to the newest."],
  ["globe","Globe","A ball where each part is a patch."],
  ["shell","Shell","Nested shells with a slice cut out, smallest part in the middle. Old at the bottom, new at the top."],
  ["nebula","Nebula","A loose cloud where each part is a clump tied to the centre."],
  ["body","Body","A human nervous system: brain, spinal cord, and the nerves out to the fingers and toes."],
  ["block","Block","Flat blocks. Whole is a timeline, Groups is boxes inside boxes, Table is a grid of counts."]];
const BODY_LAYS = { whole:"Whole: time runs down the body. The newest fifth of the record is the brain, one region per group. The rest fills the nerves evenly, oldest at the toes.", groups:"Groups: still one body. The first group is the brain; each other group owns a stretch of the body below it, newest at the top of its stretch.", table:"Table: still one body. Groups run down it as in Groups; inside each stretch the second property runs from left to right, and colour shows it." };
const LAYS = { whole:"Whole: everything in one body, with the groups as its parts.", groups:"Groups: one body per group, sized by how much is in it.", table:"Table: groups run down, and a second property runs across." };
const GLYPH = { sunflower:Array.from({length:21}, (_, k) => { const r = 2.15*Math.sqrt(k+0.5), a = k*2.39996; return `<circle cx="${(12+Math.cos(a)*r).toFixed(1)}" cy="${(12+Math.sin(a)*r).toFixed(1)}" r="${(0.55+0.03*k).toFixed(2)}" fill="currentColor" stroke="none"/>`; }).join(""), body:'<ellipse cx="12" cy="6" rx="4.2" ry="3.6"/><path d="M12 9.6V21M12 12.5l-3.5 1.5M12 12.5l3.5 1.5M12 15.5l-4 1.8M12 15.5l4 1.8M12 18.5l-3 1.5M12 18.5l3 1.5"/>', neuron:'<circle cx="12" cy="12" r="2.4"/><path d="M12 9.6V4M9.8 13.2 4.5 17M14.2 13.2 19.5 17M12 4 9 2.5M12 4l3-1.5M4.5 17 3 20M19.5 17l1.5 3"/>', galaxy:'<path d="M12 12c0-3 3-5 6-4M12 12c0 3-3 5-6 4M12 12c3 0 5 3 4 6M12 12c-3 0-5-3-4-6"/><circle cx="12" cy="12" r="1.3"/>', orbit:'<ellipse cx="12" cy="12" rx="9" ry="4.2"/><ellipse cx="12" cy="12" rx="5" ry="2.2"/>', globe:'<circle cx="12" cy="12" r="8.5"/><path d="M5 9c4 2 10 2 14 0M5.5 15.5c4-2 9-2 13 0"/>', shell:'<path d="M12 3.5A8.5 8.5 0 1 0 20.5 12"/><path d="M12 7.5A4.5 4.5 0 1 0 16.5 12"/><circle cx="12" cy="12" r="1"/>', nebula:'<circle cx="8" cy="9" r="3"/><circle cx="16" cy="8" r="2"/><circle cx="15" cy="16" r="3.4"/><circle cx="6.5" cy="17" r="1.5"/>', block:'<rect x="4" y="4" width="7" height="9" rx="1.2"/><rect x="13" y="4" width="7" height="5" rx="1.2"/><rect x="13" y="11" width="7" height="9" rx="1.2"/><rect x="4" y="15" width="7" height="5" rx="1.2"/>' };
let T = 1;                                                // transition progress
const wOf = i => { const w = clamp(T*1.5-pMisc[i*4+2]*0.5, 0, 1); return w*w*(3-2*w); };
const emis = h => { const c = hex(h), l = 0.3*c[0]+0.59*c[1]+0.11*c[2], o = c.map(v => clamp(l+(v-l)*1.5, 0, 1)), m = Math.max(...o), sat = (m-Math.min(...o))/m; return o.map(v => v/m*(0.5+0.5*Math.min(1, sat*1.6))); };   // glowing version of a swatch colour
/* Bio palette: one bioluminescent family. Groups differ by a hue step from deep green to pale mint and by brightness.
   An item shows its full category colour only when it is filtered in, or its legend row is hovered. */
/* Colour. One palette family by default: groups differ by a step along the palette and by brightness.
   Pick another palette, build your own from two colours, or give any single group its own colour from the legend. */
const PALS = { aurora:[[0.05,0.85,0.30],[0.0,1.0,0.55],[0.0,0.92,0.78],[0.15,0.80,1.0],[0.62,1.0,0.88]],
  ember:[[1.0,0.30,0.10],[1.0,0.55,0.10],[1.0,0.78,0.25],[1.0,0.45,0.42],[1.0,0.88,0.72]],
  orchid:[[0.42,0.30,1.0],[0.68,0.38,1.0],[1.0,0.40,0.85],[1.0,0.58,0.70],[0.90,0.84,1.0]],
  glacier:[[0.18,0.42,1.0],[0.22,0.68,1.0],[0.45,0.85,1.0],[0.78,0.93,1.0],[1.0,1.0,1.0]],
  starlight:[[0.62,0.66,0.74],[1.0,1.0,1.0],[0.80,0.87,1.0],[1.0,0.95,0.86],[0.86,0.86,0.90]] };
const PAL_NAMES = { aurora:"Aurora", ember:"Ember", orchid:"Orchid", glacier:"Glacier", starlight:"Starlight", spectrum:"Spectrum: a separate colour for every group", custom:"Custom: your own two colours" };
const OV = {};                                            // colour overrides, keyed "grouping:group"
const stops = () => { if(S.pal !== "custom") return PALS[S.pal] || PALS.aurora; const a = hex(S.custom[0]), b = hex(S.custom[1]), m = t => [0,1,2].map(k => a[k]+(b[k]-a[k])*t); return [a, m(0.25), m(0.5), m(0.75), b]; };
const palAt = u => { const st = stops(), x = clamp(u, 0, 1)*(st.length-1), i = Math.min(st.length-2, Math.floor(x)), f = x-i; return [0,1,2].map(k => st[i][k]+(st[i+1][k]-st[i][k])*f); };
const palMid = () => S.pal === "spectrum" ? [0.6, 0.78, 1.0] : palAt(0.45);
const toHex = c => "#"+c.map(v => Math.round(clamp(v, 0, 1)*255).toString(16).padStart(2, "0")).join("");
let grpCols = [], hoverLeg = -1;
function groupColours(){ const ck = colKey(), g = GROUPS[ck], cnt = groupStats(ck), ord = [...Array(cnt.length).keys()].filter(k => cnt[k]); if(ck !== "year" && ck !== "status") ord.sort((a, b) => cnt[b]-cnt[a]);
  const out = g.meta.map(m => emis(m[1]));
  if(S.pal !== "spectrum") ord.forEach((k, j) => { const c = palAt(ord.length > 1 ? j/(ord.length-1) : 0.5), b = [1, 0.74, 1.14][j % 3]; out[k] = c.map(v => v*b); });
  for(const k of ord){ const o = OV[ck+":"+k]; if(o) out[k] = emis(o); } return out; }
function colourize(){ const g = GROUPS[colKey()];
  if(S.colBy === "heat"){ computeHeat(); for(let i=0;i<NI;i++){ const h = heat[i], c0 = rampAt(h), m = Math.max(c0[0], c0[1], c0[2]), c = c0.map(v => v/m), b = 0.5+0.85*h*h; pCol[i*3] = c[0]*b; pCol[i*3+1] = c[1]*b; pCol[i*3+2] = c[2]*b; } }
  else { grpCols = groupColours(); for(let i=0;i<NI;i++){ const k = g.of(i), c = grpCols[k], b = hoverLeg < 0 ? 1 : k === hoverLeg ? 1.5 : 0.35; pCol[i*3] = c[0]*b; pCol[i*3+1] = c[1]*b; pCol[i*3+2] = c[2]*b; } }
  for(let d=0;d<ND;d++){ const p = (d % NI)*3, k = (DB+d)*3; pCol[k] = pCol[p]; pCol[k+1] = pCol[p+1]; pCol[k+2] = pCol[p+2]; }
  for(let h=0;h<NH;h++){ const p = hPar[h]*3, k = (HB+h)*3, b = S.colBy === "heat" ? 0.1+1.3*heat[hPar[h]]**3 : 1; pCol[k] = pCol[p]*b; pCol[k+1] = pCol[p+1]*b; pCol[k+2] = pCol[p+2]*b; }
  const m = S.colBy === "heat" ? [1, 0.9, 0.75] : palMid(), sc = m.map(v => 0.45+0.55*v); for(let i=NI;i<DB;i++){ pCol[i*3] = sc[0]; pCol[i*3+1] = sc[1]; pCol[i*3+2] = sc[2]; } }
const uploadCol = () => { if(gl){ gl.bindBuffer(gl.ARRAY_BUFFER, bCol); gl.bufferData(gl.ARRAY_BUFFER, pCol, gl.DYNAMIC_DRAW); } };
const items = n => n === 1 ? "1 item" : fmt(n)+" items";
const fullCol = i => [pCol[i*3], pCol[i*3+1], pCol[i*3+2]];
function recolour(){ colourize(); fillWeb(); uploadCol(); renderLegend(); }
function relit(){ const any = anyF(); let n = 0, lit = null;
  if(SEL.length){ lit = new Set(SEL); for(const q of SEL){ for(const j of linked(q)) lit.add(j); if(S.sugg) for(const j of suggestOf(q)) lit.add(j); } }      // a selection lights only itself and what it connects to
  for(let i=0;i<NI;i++){ const m = RANK[i] < S.count && (lit ? lit.has(i) : (!any || match(i))); pMisc[i*4] = m ? (lit ? (SEL.includes(i) ? 3.4 : 2.4) : 1) : lit ? 0.04 : 0.085; if(m) n++; }      // picked and connected items burn brighter so they stand out of the dimmed field
  for(let i=NI;i<DB;i++) pMisc[i*4] = i-NI < CRN ? (lit ? 0.2 : any ? 0.35 : 1) : 0; for(let d=0;d<ND;d++) pMisc[(DB+d)*4] = pMisc[(d % NI)*4]; for(let h=0;h<NH;h++) pMisc[(HB+h)*4] = h < HZN ? pMisc[hPar[h]*4] : 0; fillWeb(); return n; }
const SEL = [], ASK = [], SB = {x:0, y:0, i:-1, up:true, go:false};                                // picked items, and the items handed to the Ask tray
let crowdG = 1, crowdNow = 1, frozen = false;
function crowd(){ const G = 96, half = Math.max(extent.h, extent.w*0.62) || 1, cy = extent.cy || 0, bins = new Uint16Array(G*G), up = DISC[S.shape] && S.lay === "whole" ? 2 : 1;      // how tightly the picture is packed: items per small square of the fitted view
  for(let i=0;i<NI;i++){ if(RANK[i] >= S.count) continue; const x = Math.floor((pTo[i*3]/half*0.5+0.5)*G), y = Math.floor(((pTo[i*3+up]-(up === 1 ? cy : 0))/half*0.5+0.5)*G); if(x >= 0 && x < G && y >= 0 && y < G) bins[y*G+x]++; }
  const v = Array.from(bins).filter(c => c).sort((a, b) => a-b); const d = v.length ? v[Math.floor(v.length*0.85)] : 0; return clamp(Math.pow(130/Math.max(1, d), 0.75), 0.3, 1); }      // tightly packed pictures are drawn dimmer so they do not burn out
function applyLayout(animate){
  for(let i=0;i<N;i++){ const w = wOf(i), k = i*3; pFrom[k] += (pTo[k]-pFrom[k])*w; pFrom[k+1] += (pTo[k+1]-pFrom[k+1])*w; pFrom[k+2] += (pTo[k+2]-pFrom[k+2])*w; }
  flBuf = []; frameA = 0; pCen.fill(0); sugCache.clear(); buildView();
  frameVerts = flBuf.length/11; if(gl && bFrame){ gl.bindBuffer(gl.ARRAY_BUFFER, bFrame); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flBuf.length ? flBuf : 11), gl.DYNAMIC_DRAW); }
  const core = CORE[S.shape];                              // a glowing core at the heart of every body
  for(let q=0;q<NS;q++){ const k = (NI+q)*3; if(!core || !insts.length){ pTo[k] = pTo[k+1] = pTo[k+2] = 0; continue; } const it = insts[q % insts.length], r = it.r*core, c4 = (NI+q)*4; pTo[k] = it.cx+gauss()*r; pTo[k+1] = it.cy+gauss()*r; pTo[k+2] = it.cz+gauss()*r; pCen[c4] = it.cx; pCen[c4+1] = it.cy; pCen[c4+2] = it.cz; pCen[c4+3] = it.r; }
  const ds = S.shape === "sunflower" ? 0.12 : S.lay === "whole" ? 0.9 : 0.5; for(let d=0;d<ND;d++){ const p = (d % NI)*3, k = (DB+d)*3; pTo[k] = pTo[p]+dOff[d*3]*ds; pTo[k+1] = pTo[p+1]+dOff[d*3+1]*ds; pTo[k+2] = pTo[p+2]+dOff[d*3+2]*(S.shape === "block" ? 0.3 : ds); }
  for(let h=0;h<NH;h++){ const p = hPar[h]*3, k = (HB+h)*3; pTo[k] = pTo[p]; pTo[k+1] = pTo[p+1]; pTo[k+2] = pTo[p+2]; }
  for(let d=0;d<ND;d++) pCen.copyWithin((DB+d)*4, (d % NI)*4, (d % NI)*4+4); for(let h=0;h<NH;h++) pCen.copyWithin((HB+h)*4, hPar[h]*4, hPar[h]*4+4);
  for(let i=0;i<NI;i++) pBirth[i] = RANK[i] < S.count ? RANK[i]/S.count : 9; for(let d=0;d<ND;d++) pBirth[DB+d] = pBirth[d % NI]; for(let h=0;h<NH;h++) pBirth[HB+h] = pBirth[hPar[h]];
  buildWeb(); colourize(); fillWeb(); if(!animate || reduced) pFrom.set(pTo); T = animate && !reduced ? 0 : 1; uploadAll(); buildLabels(); renderLegend(); homeCam(false); crowdG = crowd();
  $("#formNote").textContent = SHAPES.find(x => x[0] === S.shape)[2]+" "+(S.shape === "sunflower" && S.lay === "whole" ? "Whole: one head for the whole record, with a ring for each year. Colour shows the group." : (S.shape === "body" ? BODY_LAYS : LAYS)[S.lay]);
  $("#forceNote").textContent = S.shape === "block" ? "Forces do not move flat blocks." : S.shape === "body" ? "The Body does not swirl. The other forces still apply." : "Each body moves about its own centre.";
  $("#bHint").textContent = "Click an item to pick it · drag to move · right-drag to rotate · scroll to zoom · R rotation · G growth · H hide";
}

/* ------------------------------------------------------------ 3. RENDERER */
const canvas = $("#gl"), gl = canvas.getContext("webgl2", {antialias:false, alpha:false, depth:false, stencil:false, powerPreference:"high-performance"});
const HDR = gl ? !!gl.getExtension("EXT_color_buffer_float") : false;
function sh(type, src){ const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function prog(vs, fs, attrs){ const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); (attrs || []).forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
  if(!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } return {p, u}; }
let frameVerts = 0, frameA = 0, thermA = 0, bFrame = null, vaoFr = null;
let bCen = null, bBirth = null, growing = false, growT = 2; const GROW_SECS = 14;
let pP, pL, pD, pU, pC, vaoP, vaoL, vaoF, vaoN, vaoW, bFrom, bTo, bCol, bMisc, bLine, bNerve, bWeb = null;
const MAXV = 2400, lineData = new Float32Array(MAXV*7); let lineVerts = 0;
function initGL(){
  const LIVE = `uniform float uTime, uAnat, uWave, uSwirl, uTurb, uBreathe, uSpread, uSwMode; uniform vec3 uAxis;
vec3 live(vec3 P, vec4 C){                            // forces, all relative to the sprite's own body
  if(C.w<=0.0) return P;
  vec3 d=(P-C.xyz)*uSpread; float r=length(d)/C.w;
  d*=1.0+uBreathe*0.045*sin(uTime*0.9-r*3.2);
  if(uSwMode>0.5){ float th=uSwirl*uTime*(uSwMode>1.5?0.2/(0.3+r):0.14), c=cos(th), s=sin(th); d=d*c+cross(uAxis,d)*s+uAxis*dot(uAxis,d)*(1.0-c); }
  float k=4.0/C.w; d+=uTurb*C.w*0.03*vec3(sin(d.y*k+uTime*0.31)+0.5*sin(d.z*k*2.3-uTime*0.23),sin(d.z*k+uTime*0.27)+0.5*sin(d.x*k*2.3+uTime*0.19),sin(d.x*k-uTime*0.29)+0.5*sin(d.y*k*2.3+uTime*0.21));
  return C.xyz+d; }
float signal(vec3 P){ return uAnat*pow(max(0.0,sin(length(P)*0.2-uTime*1.5)),14.0); }
`;
  pP = prog(`#version 300 es
precision highp float;
in vec3 aFrom; in vec3 aTo; in vec3 aCol; in vec4 aMisc; in float aBirth; in vec4 aCen; uniform float uGrow;
uniform mat4 uVP; uniform float uT, uPx, uSize, uK, uGain, uScaf, uDist, uDust, uHaze, uVary, uTw, uDepthF, uDrift, uScan, uScanPos, uScanT, uScanBody; uniform vec3 uScanAx;
out vec3 vCol; out float vHot; out float vHz;
`+LIVE+`void main(){
  float ph=aMisc.z, w=clamp(uT*1.5-ph*0.5,0.0,1.0); w=w*w*(3.0-2.0*w);
  vec3 d=aTo-aFrom, P=mix(aFrom,aTo,w);
  P+=normalize(cross(d+vec3(0.001),vec3(0.3,1.0,0.2)))*sin(3.14159*w)*length(d)*0.16*(ph-0.5);   // flights arc a little, so a regroup reads as streaks
  P+=0.1*uDrift*vec3(sin(uTime*0.7+ph*40.0),sin(uTime*0.6+ph*70.0),sin(uTime*0.5+ph*90.0));
  P=live(P,aCen);
  vec4 clip=uVP*vec4(P,1.0); gl_Position=clip;
  float depth=max(clip.w,0.01), mag=aMisc.y, scaf=step(0.5,aMisc.w)*step(aMisc.w,1.5), haze=step(2.5,aMisc.w), dust=step(1.5,aMisc.w)*(1.0-haze);
  float size=uSize*(1.0+1.7*mag*uVary)*mix(1.0,0.62,max(scaf,dust))*pow((uPx/depth)/uK,0.42);
  size=mix(size,uSize*15.0*(0.6+mag)*pow((uPx/depth)/uK,0.85),haze);
  gl_PointSize=clamp(size,2.5,mix(72.0,220.0,haze));
  float tw=1.0+0.2*uTw*sin(uTime*(1.0+2.5*fract(ph*7.31))+ph*6.2831);
  float glint=step(0.985,mag)*pow(max(0.0,sin(uTime*(0.5+fract(ph*3.7))+ph*40.0)),8.0);
  float inten=mix(0.55+3.2*mag*mag,mag*0.6,scaf)*mix(1.0,0.42*uDust,dust)*aMisc.x*mix(1.0,uScaf,scaf)*tw*(1.0+1.6*uTw*glint)*uGain*max(0.12,mix(1.0,clamp(1.55-0.62*depth/uDist,0.42,1.3),uDepthF));
  float born=1.0-smoothstep(uGrow-0.01,uGrow+0.004,aBirth); inten*=born*(1.0+2.2*(1.0-smoothstep(0.0,0.05,uGrow-aBirth)));      // growth: items appear in date order, bright when new
  inten*=1.0+uAnat*uWave*1.3*signal(P)*(1.0-0.6*dust);
  inten=mix(inten,0.05*uHaze*aMisc.x*uGain,haze);
  float sd=(dot(P,uScanAx)-uScanPos)/uScanT, lit=exp(-sd*sd); inten*=mix(1.0,mix(0.03,0.2,uScanBody)+1.7*lit,uScan);      // scan: the slice is lit; on the Body the rest stays visible in its own colour
  vCol=mix(aCol,vec3(0.84,0.92,1.0),uScan*0.82*mix(1.0,lit,uScanBody))*inten; vHot=inten*(0.06+0.9*smoothstep(0.5,1.0,mag))*(1.0-dust)*(1.0-haze); vHz=haze;
}`, `#version 300 es
precision mediump float; in vec3 vCol; in float vHot; in float vHz; out vec4 o;
void main(){ vec2 p=gl_PointCoord*2.0-1.0; float d2=dot(p,p); if(d2>1.0) discard;
  float q=d2/0.0576, core=1.0/(1.0+q*q*q);          // a crisp bead: flat top, steep edge. It stays sharp at any size.
  float halo=exp(-d2*5.0)*(1.0-d2)*0.11;
  o=vec4(mix(vCol*(core*1.35+halo)+vec3(vHot)*core,vCol*exp(-d2*3.2)*(1.0-d2),vHz),1.0); }`, ["aFrom","aTo","aCol","aMisc","aBirth","aCen"]);
  pL = prog(`#version 300 es
precision highp float;
in vec3 aP; in vec4 aC; in vec4 aCen; uniform mat4 uVP; uniform float uA, uDist, uFade; uniform vec3 uTint; out vec4 vC;
`+LIVE+`void main(){ vec3 P=live(aP,aCen); vec4 clip=uVP*vec4(P,1.0); gl_Position=clip; float f=mix(1.0,clamp(1.7-0.95*clip.w/uDist,0.1,1.0),uFade);
  vC=vec4(aC.rgb*uTint,aC.a*uA*f*(1.0+uAnat*uWave*3.0*signal(P))); }`, `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main(){ o=vec4(vC.rgb*vC.a,1.0); }`, ["aP","aC","aCen"]);
  const VF = `#version 300 es
out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;
  pD = prog(VF, `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr; out vec4 o;
void main(){ vec3 c=texture(uTex,vUv).rgb*4.0; c+=texture(uTex,vUv+uTexel*vec2(-1.0,-1.0)).rgb+texture(uTex,vUv+uTexel*vec2(1.0,-1.0)).rgb+texture(uTex,vUv+uTexel*vec2(-1.0,1.0)).rgb+texture(uTex,vUv+uTexel*vec2(1.0,1.0)).rgb;
  c/=8.0; float l=max(c.r,max(c.g,c.b)); o=vec4(c*max(l-uThr,0.0)/max(l,1e-5),1.0); }`);
  pU = prog(VF, `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uW; out vec4 o;
void main(){ vec2 d=uTexel; vec3 c=texture(uTex,vUv).rgb*4.0; c+=(texture(uTex,vUv+vec2(d.x,0.0)).rgb+texture(uTex,vUv-vec2(d.x,0.0)).rgb+texture(uTex,vUv+vec2(0.0,d.y)).rgb+texture(uTex,vUv-vec2(0.0,d.y)).rgb)*2.0;
  c+=texture(uTex,vUv+d).rgb+texture(uTex,vUv-d).rgb+texture(uTex,vUv+vec2(d.x,-d.y)).rgb+texture(uTex,vUv+vec2(-d.x,d.y)).rgb; o=vec4(c/16.0*uW,1.0); }`);
  pC = prog(VF, `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uScene, uBloom; uniform float uGlow, uExp; out vec4 o;
void main(){ vec3 s=texture(uScene,vUv).rgb, b=texture(uBloom,vUv).rgb;
  vec3 c=(s+b*uGlow)*1.2*uExp; float l=max(c.r,max(c.g,c.b)), t=0.97*(1.0-exp(-l*0.95)); c=c*(t/max(l,1e-5)); c=mix(c,vec3(t),smoothstep(6.0,30.0,l)*0.45);
  c=pow(c,vec3(1.0/2.0)); c=max(c-0.02,0.0)*1.0204; o=vec4(c,1.0); }`);
  const buf = () => gl.createBuffer(); bFrom = buf(); bTo = buf(); bCol = buf(); bMisc = buf(); bBirth = buf(); bCen = buf(); bLine = buf(); bNerve = buf(); bWeb = buf();
  vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP);
  [[bFrom,3],[bTo,3],[bCol,3],[bMisc,4],[bBirth,1],[bCen,4]].forEach(([b, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
  vaoL = gl.createVertexArray(); gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, bLine); gl.bufferData(gl.ARRAY_BUFFER, lineData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  gl.vertexAttrib4f(2, 0, 0, 0, 0);                         // lines built on the CPU each frame carry no body, so forces leave them alone
  const lineVao = (b, data, usage) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); return v; };
  const bodyVao = b => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(11), gl.DYNAMIC_DRAW);
    [[0, 3, 0], [1, 4, 12], [2, 4, 28]].forEach(([loc, n, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 44, off); }); return v; };
  vaoW = bodyVao(bWeb); bFrame = buf(); vaoFr = bodyVao(bFrame);
  vaoF = gl.createVertexArray(); gl.bindVertexArray(null);
}
function uploadAll(){ if(!gl) return; for(const [b, d] of [[bFrom,pFrom],[bTo,pTo],[bCol,pCol],[bMisc,pMisc],[bBirth,pBirth],[bCen,pCen]]){ gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); } }
function uploadMisc(){ if(!gl) return; gl.bindBuffer(gl.ARRAY_BUFFER, bMisc); gl.bufferData(gl.ARRAY_BUFFER, pMisc, gl.DYNAMIC_DRAW); }
function target(w, h){ const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  if(HDR) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR],[gl.TEXTURE_MAG_FILTER, gl.LINEAR],[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return {tex, fbo, w, h}; }
let scene = null, mips = [], cssW = 0, cssH = 0, pxr = 1;
function resize(){ const w0 = canvas.clientWidth, h0 = canvas.clientHeight; if(!w0 || !h0) return false; const changed = w0 !== cssW || h0 !== cssH; cssW = w0; cssH = h0;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(w0*dpr), h = Math.round(h0*dpr); if(scene && scene.w === w && scene.h === h) return true;
  canvas.width = w; canvas.height = h; pxr = w/w0; if(scene){ gl.deleteTexture(scene.tex); gl.deleteFramebuffer(scene.fbo); } mips.forEach(m => { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fbo); }); mips = [];
  scene = target(w, h); let mw = w, mh = h; for(let i=0;i<4;i++){ mw = Math.max(1, mw>>1); mh = Math.max(1, mh>>1); mips.push(target(mw, mh)); } if(changed) homeCam(true); return true; }

/* ------------------------------------------------------------ 4. CAMERA, PICKING, FILTERS */
let view = "";
const FOV = 42*Math.PI/180, proj = new Float32Array(16), viewM = new Float32Array(16), VP = new Float32Array(16);
const cam = {yaw:0.35, pitch:0.06, dist:260, tg:[0,4,0], gYaw:0.35, gPitch:0.06, gDist:260, gTg:[0,4,0], home:260};
const disc = () => !!DISC[S.shape] && S.lay === "whole";
const flat = () => S.lay === "table" || S.shape === "block";
const INS = {l:0, r:0, t:0, b:0};                        // screen space taken by the inspector and the legend
function insetOptions(){ const Wd = cssW || 1200, H = cssH || 800; if(view !== "field") return [{l:0, r:0, t:0, b:0}]; if(Wd <= 820) return [{l:0, r:0, t:48, b:140}];
  if(!flat()) return [{l:0, r:306, t:0, b:0}];
  const lh = Math.min(H*0.45, ($("#legend").offsetHeight || 260)+26); return [{l:258, r:306, t:0, b:0}, {l:0, r:306, t:0, b:lh}]; }      // flat pictures sit beside or above the legend, whichever shows them larger
function homeCam(keepAngle){ const Wd = cssW || 1200, H = cssH || 800; let d = 1e9;
  for(const o of insetOptions()){ const ew = Math.max(120, Wd-o.l-o.r), eh = Math.max(120, H-o.t-o.b), q = Math.max(extent.h, extent.w*eh/ew)/Math.tan(FOV/2)*1.14*(H/eh); if(q < d){ d = q; Object.assign(INS, o); } }
  cam.gDist = d; cam.home = d; cam.gTg = [0, extent.cy, 0]; if(!keepAngle){ cam.gPitch = flat() ? 0 : disc() ? 0.96 : 0.12; if(flat()) cam.gYaw = Math.round(cam.gYaw/TAU)*TAU; else if(S.shape === "shell") cam.gYaw = Math.round(cam.gYaw/TAU)*TAU+0.3; } }
let down = false, clock = 0;
function updateCam(dt){ const k = 1-Math.exp(-dt*6), ks = 1-Math.exp(-dt*3.4);
  if(!down && S.turn && !SEL.length && !reduced && !flat() && cam.gDist > cam.home*0.6) cam.gYaw += dt*0.06;
  cam.gPitch = clamp(cam.gPitch, -1.4, 1.4); cam.gDist = clamp(cam.gDist, 5, 900);
  cam.yaw += (cam.gYaw-cam.yaw)*k; cam.pitch += (cam.gPitch-cam.pitch)*k; cam.dist += (cam.gDist-cam.dist)*ks; for(let i=0;i<3;i++) cam.tg[i] += (cam.gTg[i]-cam.tg[i])*ks;
  const cp = Math.cos(cam.pitch), e = [cam.tg[0]+cam.dist*cp*Math.sin(cam.yaw), cam.tg[1]+cam.dist*Math.sin(cam.pitch), cam.tg[2]+cam.dist*cp*Math.cos(cam.yaw)];
  const t = 1/Math.tan(FOV/2), n = Math.max(0.5, cam.dist*0.02), f = 4000; proj.fill(0); proj[0] = t/(cssW/cssH); proj[5] = t; proj[8] = (INS.r-INS.l)/cssW; proj[9] = -(INS.b-INS.t)/cssH; proj[10] = (f+n)/(n-f); proj[11] = -1; proj[14] = 2*f*n/(n-f);
  let zx = e[0]-cam.tg[0], zy = e[1]-cam.tg[1], zz = e[2]-cam.tg[2], l = 1/Math.hypot(zx, zy, zz); zx *= l; zy *= l; zz *= l; let xx = zz, xz = -zx; l = 1/(Math.hypot(xx, xz) || 1); xx *= l; xz *= l; const yx = zy*xz, yy = zz*xx-zx*xz, yz = -zy*xx;
  viewM.set([xx,yx,zx,0, 0,yy,zy,0, xz,yz,zz,0, -(xx*e[0]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]), -(zx*e[0]+zy*e[1]+zz*e[2]), 1]);
  for(let c=0;c<4;c++) for(let r=0;r<4;r++) VP[c*4+r] = proj[r]*viewM[c*4]+proj[4+r]*viewM[c*4+1]+proj[8+r]*viewM[c*4+2]+proj[12+r]*viewM[c*4+3]; }
function project(x, y, z, o){ const w = VP[3]*x+VP[7]*y+VP[11]*z+VP[15]; if(w <= 0.05){ o[2] = -1; return o; } o[0] = ((VP[0]*x+VP[4]*y+VP[8]*z+VP[12])/w*0.5+0.5)*cssW; o[1] = (0.5-(VP[1]*x+VP[5]*y+VP[9]*z+VP[13])/w*0.5)*cssH; o[2] = w; return o; }
const tp = [0,0,0], lv = [0,0,0]; let anatA = 1;
const SWMODE = {sunflower:1, neuron:1, galaxy:2, orbit:1, globe:2, shell:1, nebula:2, block:0, body:0};      // 1 turns as one piece, 2 turns faster near the centre
let liveT = 0, viewAxis = [0, 1, 0];
function livePt(x, y, z, cx, cy, cz, cr, o){                // the same forces as live() in the shaders, for picking, labels and links
  if(!(cr > 0)){ o[0] = x; o[1] = y; o[2] = z; return o; }
  let dx = (x-cx)*S.spread, dy = (y-cy)*S.spread, dz = (z-cz)*S.spread; const r = Math.hypot(dx, dy, dz)/cr, b = 1+S.breathe*0.045*Math.sin(liveT*0.9-r*3.2), m = SWMODE[S.shape]; dx *= b; dy *= b; dz *= b;
  if(m){ const th = S.swirl*liveT*(m > 1 ? 0.2/(0.3+r) : 0.14), c = Math.cos(th), sn = Math.sin(th), ax = viewAxis, dt = (ax[0]*dx+ax[1]*dy+ax[2]*dz)*(1-c);
    const nx = dx*c+(ax[1]*dz-ax[2]*dy)*sn+ax[0]*dt, ny = dy*c+(ax[2]*dx-ax[0]*dz)*sn+ax[1]*dt, nz = dz*c+(ax[0]*dy-ax[1]*dx)*sn+ax[2]*dt; dx = nx; dy = ny; dz = nz; }
  const k = 4/cr, tb = S.turb*cr*0.03, T2 = liveT;
  o[0] = cx+dx+tb*(Math.sin(dy*k+T2*0.31)+0.5*Math.sin(dz*k*2.3-T2*0.23)); o[1] = cy+dy+tb*(Math.sin(dz*k+T2*0.27)+0.5*Math.sin(dx*k*2.3+T2*0.19)); o[2] = cz+dz+tb*(Math.sin(dx*k-T2*0.29)+0.5*Math.sin(dy*k*2.3+T2*0.21)); return o; }
const livePos = (i, o) => livePt(pTo[i*3], pTo[i*3+1], pTo[i*3+2], pCen[i*4], pCen[i*4+1], pCen[i*4+2], pCen[i*4+3], o);
const SC = {k:1, pos:0, th:1, n:0, t:0};                   // scan axis (0 = x, 1 = y), slice position and thickness in world units
function updateScan(dt){ const x = disc(), half = x ? extent.w*0.92 : extent.h*0.95, c = x ? 0 : extent.cy; SC.k = x ? 0 : 1;
  if(S.sweep && !reduced && !down){ S.scanPos = (S.scanPos+dt*0.06) % 1; $("#sScanPos").value = S.scanPos; }
  SC.pos = x ? c-half+S.scanPos*2*half : c+half-S.scanPos*2*half; SC.th = Math.max(0.4, half*0.035*S.scanT); SC.t += dt;
  if(SC.t > 0.12){ SC.t = 0; const stride = Math.max(1, Math.ceil(SC.n/7000)); let n = 0, a = 1e9, b = -1e9; const cv = $("#sliceCv"), g2 = cv.getContext("2d"), Wc = cv.width, half2 = (x ? extent.h : extent.w)*0.62, u = x ? 2 : 0, v = x ? 1 : 2, vc = x ? extent.cy : 0;
    g2.fillStyle = "#000"; g2.fillRect(0, 0, Wc, Wc); g2.strokeStyle = "rgba(235,235,245,.22)"; g2.lineWidth = 2; g2.beginPath(); g2.arc(Wc/2, Wc/2, Wc/2-6, 0, TAU); g2.stroke(); g2.fillStyle = "rgba(225,238,255,.9)";
    for(let i=0;i<NI;i++){ if(pMisc[i*4] < 0.5 || Math.abs(pTo[i*3+SC.k]-SC.pos) > SC.th*1.5) continue; n++; const tm = iTm[i]; if(tm < a) a = tm; if(tm > b) b = tm;
      if(n % stride === 0) g2.fillRect(Wc/2+pTo[i*3+u]/half2*(Wc/2-10)-1, Wc/2-(pTo[i*3+v]-vc)/half2*(Wc/2-10)-1, 2.4, 2.4); }      // the slice seen straight on, like one frame of a scan
    const my = tm => MON[Math.floor(tm) % 12]+" "+(2021+Math.floor(tm/12)), when = n ? (my(a) === my(b) ? my(a) : my(a)+" to "+my(b)) : "empty";
    SC.n = n; $("#bCount").textContent = "Slice "+Math.round(S.scanPos*100)+"% · "+fmt(n)+" items"; $("#sliceInfo").textContent = n ? fmt(n)+" items · "+when : "Nothing in this slice"; }
  if(lineVerts+8 <= MAXV){ const h = (x ? extent.h : extent.w)*0.85, p = SC.pos, c4 = x ? [[p,-h,-h],[p,h,-h],[p,h,h],[p,-h,h]] : [[-h,p,-h],[h,p,-h],[h,p,h],[-h,p,h]];      // the outline of the cutting plane
    for(let e=0;e<4;e++) for(const q of [c4[e], c4[(e+1) % 4]]){ const o = lineVerts*7; lineData[o] = q[0]; lineData[o+1] = q[1]+(x ? extent.cy : 0); lineData[o+2] = q[2]; lineData[o+3] = 0.8; lineData[o+4] = 0.9; lineData[o+5] = 1; lineData[o+6] = 0.3; lineVerts++; } } }
function pick(mx, my, thr){ if(T < 1) return -1; let best = -1, bd = thr*thr;
  const any = SEL.length > 0;                              // with a selection, dimmed items can still be picked, so you can add to it or move on
  for(let i=0;i<NI;i++){ const dim = pMisc[i*4] < 0.5; if(dim && !(any && RANK[i] < S.count)) continue; const k = i*3; if(S.scan && Math.abs(pTo[k+SC.k]-SC.pos) > SC.th*1.5) continue; livePos(i, lv); project(lv[0], lv[1], lv[2], tp); if(tp[2] < 0) continue; const dx = tp[0]-mx; if(dx > thr || dx < -thr) continue; const dy = tp[1]-my, d = dx*dx+dy*dy+tp[2]*1e-3+(dim ? 30 : 0); if(d < bd){ bd = d; best = i; } }
  return best; }
let hovered = -1, selected = -1, mouse = {x:0, y:0, in:false}, needPick = false;
const ptrs = new Map(); let moved = 0, pinch = null;
function bindInput(){
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY, b:e.button, sh:e.shiftKey || e.altKey}); down = true; moved = 0; pinch = null; canvas.classList.add("drag"); hideTip(); });
  canvas.addEventListener("pointermove", e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX-r.left; mouse.y = e.clientY-r.top; mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.in = true; const p = ptrs.get(e.pointerId);
    if(!p){ if(e.pointerType === "mouse") needPick = true; return; } const dx = e.clientX-p.x, dy = e.clientY-p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx)+Math.abs(dy);
    if(ptrs.size === 1){ if(p.b === 2 || p.sh){ cam.gYaw -= dx*0.005; cam.gPitch += dy*0.005; } else panBy(dx, dy); }      // left-drag moves, right-drag (or Shift-drag) rotates
    else if(ptrs.size === 2){ const [a, b] = [...ptrs.values()], d = Math.hypot(a.x-b.x, a.y-b.y), cx = (a.x+b.x)/2, cy = (a.y+b.y)/2; if(pinch){ const r = canvas.getBoundingClientRect(); zoomAt(cx-r.left, cy-r.top, pinch.d/Math.max(1, d)); cam.gYaw -= (cx-pinch.cx)*0.006; cam.gPitch += (cy-pinch.cy)*0.006; } pinch = {d, cx, cy}; } });
  const end = e => { const p = ptrs.get(e.pointerId); if(!p) return; ptrs.delete(e.pointerId); pinch = null; if(ptrs.size) return; down = false; canvas.classList.remove("drag");
    if(moved < 6 && e.type === "pointerup" && p.b === 0){ const r = canvas.getBoundingClientRect(), i = pick(e.clientX-r.left, e.clientY-r.top, e.pointerType === "mouse" ? 11 : 22); if(i >= 0) toggleSel(i); else { if(SEL.length) setSel([]); closeDrawer(); } } };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("pointerleave", () => { mouse.in = false; hovered = -1; hideTip(); canvas.classList.remove("hot"); });
  canvas.addEventListener("wheel", e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(e.clientX-r.left, e.clientY-r.top, Math.exp(clamp(e.deltaMode === 1 ? e.deltaY*32 : e.deltaY, -240, 240)*0.0016)); }, {passive:false});
  canvas.addEventListener("dblclick", e => { const r = canvas.getBoundingClientRect(); zoomAt(e.clientX-r.left, e.clientY-r.top, 0.42); });
}
function zoomAt(mx, my, k){ const nd = clamp(cam.gDist*k, 5, 900), kk = nd/cam.gDist; if(kk === 1) return;      // keep the point under the cursor where it is
  const nx = (mx/cssW*2-1)+proj[8], ny = (1-my/cssH*2)+proj[9], hh = Math.tan(FOV/2)*cam.gDist, hw = hh*cssW/cssH;
  for(let i=0;i<3;i++) cam.gTg[i] += (viewM[i*4]*nx*hw+viewM[i*4+1]*ny*hh)*(1-kk); cam.gDist = nd; }
function panBy(dx, dy){ const s = cam.dist*2*Math.tan(FOV/2)/cssH; for(let i=0;i<3;i++) cam.gTg[i] += (-dx*viewM[i*4]+dy*viewM[i*4+1])*s; }
function doPick(){ needPick = false; if(down || !mouse.in) return; const i = pick(mouse.x, mouse.y, 10); hovered = i; canvas.classList.toggle("hot", i >= 0); if(i < 0){ hideTip(); return; }
  showTip(mouse.cx, mouse.cy, esc(title(i))+"<small>"+esc((iProj[i] < 0 ? "Unsorted" : PROJ[iProj[i]].name)+" · "+SOURCES[iSrc[i]][0]+" · "+dateOf(iTm[i]))+"</small>"); }
function showTip(x, y, html){ const t = $("#tip"); t.innerHTML = html; t.hidden = false; t.style.transform = `translate(${Math.min(x+14, innerWidth-t.offsetWidth-8)}px,${Math.min(y+16, innerHeight-t.offsetHeight-8)}px)`; }
function hideTip(){ $("#tip").hidden = true; }
const SUG = [0.95, 0.97, 1];
function curve(A, B, cA, cB, al, dashed){ const d = Math.hypot(B[0]-A[0], B[1]-A[1], B[2]-A[2]), M = [(A[0]+B[0])/2, (A[1]+B[1])/2+d*0.12, (A[2]+B[2])/2+d*0.18], NS2 = dashed ? 26 : 16; let px = A[0], py = A[1], pz = A[2];
  for(let q=1;q<=NS2;q++){ const tt = q/NS2, u = 1-tt, x = u*u*A[0]+2*u*tt*M[0]+tt*tt*B[0], y = u*u*A[1]+2*u*tt*M[1]+tt*tt*B[1], z = u*u*A[2]+2*u*tt*M[2]+tt*tt*B[2];
    if(!dashed || q % 2){ if(lineVerts+2 > MAXV-40) return; for(const [qx, qy, qz, f] of [[px, py, pz, (q-1)/NS2], [x, y, z, tt]]){ const o = lineVerts*7; lineData[o] = qx; lineData[o+1] = qy; lineData[o+2] = qz; lineData[o+3] = cA[0]+(cB[0]-cA[0])*f; lineData[o+4] = cA[1]+(cB[1]-cA[1])*f; lineData[o+5] = cA[2]+(cB[2]-cA[2])*f; lineData[o+6] = al; lineVerts++; } }
    px = x; py = y; pz = z; } }
function buildLines(){ lineVerts = 0; if(!S.links || T < 1) return; const srcs = SEL.slice(); if(hovered >= 0 && !srcs.includes(hovered)) srcs.push(hovered);      // links of every picked item and of the one under the pointer
  for(const src of srcs){ const A = livePos(src, [0,0,0]), cA = fullCol(src); for(const j of linked(src)) curve(A, livePos(j, [0,0,0]), cA, fullCol(j), 0.75, false);
    if(S.sugg && SEL.includes(src)) for(const j of suggestOf(src)) curve(A, livePos(j, [0,0,0]), SUG, SUG, 0.85, true); } }      // dashed: not linked yet, but probably related
let labelEls = [], leadEls = [];
function buildLabels(){ const root = $("#labels"); root.innerHTML = ""; leadEls = [];
  labelEls = labels.map(l => { const d = document.createElement("div"); d.className = "lb "+l.c; d.textContent = l.t; root.append(d); let ld = null; if(l.lead){ ld = document.createElement("div"); ld.className = "ld"; root.append(ld); } leadEls.push(ld); l.w = 0; return d; }); }
const tc = [0,0,0];
function placeLabels(){ const show = S.labels && T >= 1, placed = [], H = 19;
  for(let i=0;i<labels.length;i++){ const l = labels[i], e = labelEls[i], ld = leadEls[i]; if(l.cen){ livePt(l.p[0], l.p[1], l.p[2], l.cen[0], l.cen[1], l.cen[2], l.cen[3], lv); project(lv[0], lv[1], lv[2], tp); } else project(l.p[0], l.p[1], l.p[2], tp);
    if(!show || tp[2] < 0){ e.style.opacity = 0; if(ld) ld.style.opacity = 0; continue; }
    if(!l.w) l.w = e.offsetWidth || 60; const ax = tp[0], ay = tp[1]; let x, y = ay-H/2, fade = 1, dx = 1, dy = 0;
    if(l.lead){ project(l.lead[0], l.lead[1], l.lead[2], tc); dx = ax-tc[0]; dy = ay-tc[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; if(Math.abs(dx) < 0.25){ dx = dx < 0 ? -0.25 : 0.25; }
      if(tp[2] > tc[2]+2 && !l.solid) fade = 0.26;                                   // its region is on the far side
      x = dx >= 0 ? ax+dx*46 : ax+dx*46-l.w; y = ay+dy*46-H/2;
      if(l.at){ project(l.at[0], l.at[1], l.at[2], tc); dx = tc[0] >= ax ? 1 : -1; dy = 0; x = dx > 0 ? tc[0] : tc[0]-l.w; y = tc[1]-H/2; } }      // a label pinned to its own spot, with a line back to what it names
    else x = l.right ? ax-l.w : l.left ? ax : ax-l.w/2;
    for(let tr=0;tr<10;tr++){ let hit = null; for(const q of placed) if(x < q.x+q.w+4 && x+l.w+4 > q.x && y < q.y+H+3 && y+H+3 > q.y){ hit = q; break; }      // nudge a label that would sit on another one
      if(!hit) break; y = (dy < -0.15 || (tr & 1 && dy <= 0.15)) ? hit.y-H-4 : hit.y+H+4; }
    placed.push({x, y, w:l.w}); e.style.opacity = fade; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    if(ld){ const ex = dx >= 0 ? x : x+l.w, ey = y+H/2, len = Math.hypot(ex-ax, ey-ay); ld.style.opacity = fade*0.55; ld.style.width = len.toFixed(1)+"px"; ld.style.transform = `translate(${ax.toFixed(1)}px,${ay.toFixed(1)}px) rotate(${Math.atan2(ey-ay, ex-ax).toFixed(3)}rad)`; } }
  const r2 = $("#rings").children; for(let k=0;k<r2.length;k++){ const i = SEL[k]; if(i === undefined || i === selected || T < 1){ r2[k].hidden = true; continue; } livePos(i, lv); project(lv[0], lv[1], lv[2], tp); r2[k].hidden = tp[2] < 0; r2[k].style.transform = `translate(${tp[0].toFixed(1)}px,${tp[1].toFixed(1)}px)`; }
  const ring = $("#ring"); if(selected >= 0 && T >= 1){ livePos(selected, lv); project(lv[0], lv[1], lv[2], tp); ring.hidden = tp[2] < 0; ring.style.transform = `translate(${tp[0].toFixed(1)}px,${tp[1].toFixed(1)}px)`; const sb = $("#selBar"), up = SB.i === selected && Math.abs(tp[1]-84) < 30 ? SB.up : tp[1] > 84, tx = clamp(tp[0], 160, Math.max(160, cssW-160)), ty = tp[1]+(up ? -20 : 20), far = Math.hypot(tx-SB.x, ty-SB.y);      // the toolbar rests while its item drifts a little, and catches up when it moves away
    if(far > 46 || SB.i !== selected || SB.up !== up) SB.go = true; if(SB.go){ const f = SB.i !== selected || far > 320 ? 1 : 0.3; SB.x += (tx-SB.x)*f; SB.y += (ty-SB.y)*f; SB.i = selected; SB.up = up; if(Math.hypot(tx-SB.x, ty-SB.y) < 1) SB.go = false; }
    sb.style.visibility = tp[2] < 0 ? "hidden" : ""; sb.style.transform = `translate(${SB.x.toFixed(0)}px,${SB.y.toFixed(0)}px) translate(-50%,${up ? "-100%" : "0"})`; } else ring.hidden = true; }
const DENS_S = Math.pow(18000/SCN, 0.17), DENS_G = Math.pow(18000/SCN, 0.6);      // more items: slightly smaller and dimmer each, so the picture keeps its balance
let tPrev = performance.now(), scafA = 1, webA = 0, scanA = 0;
const BLOOM_W = [0, 0.75, 0.5, 0.42];                     // tight bloom: each wider level adds less, so glow stays a halo and never a fog
function frame(now){ requestAnimationFrame(frame); const dt = Math.min(0.1, (now-tPrev)/1000); tPrev = now; if(!frozen) clock += dt; if(!gl || !resize()) return;
  const ease = 1-Math.exp(-dt*4), any = anyF(), settled = T >= 1;
  if(T < 1) T = Math.min(1, T+dt/1.4);
  scafA += ((S.scaf && CORE[S.shape] ? 1 : 0)-scafA)*ease; webA += ((S.links && settled && webPairs.length && !growing ? 1 : 0)-webA)*ease; frameA += ((S.links && settled ? 1 : 0)-frameA)*ease; thermA += ((S.colBy === "heat" ? 1 : 0)-thermA)*ease;
  if(growing){ growT += dt/GROW_SECS; const k = Math.min(S.count-1, Math.floor(clamp(growT, 0, 1)*S.count)); $("#bCount").textContent = dateOf(orderTm[k]).split(" ").slice(1).join(" ")+" · "+fmt(k+1)+" items"; if(growT >= 1.02) setGrow(false); }
  updateCam(dt); if(needPick) doPick(); buildLines(); if(S.scan) updateScan(dt); placeLabels(); scanA += ((S.scan ? 1 : 0)-scanA)*ease;
  liveT = reduced ? 0 : clock; const time = liveT, wave = reduced ? 0 : S.pulse, tint = S.colBy === "heat" ? NEUTRAL : palMid();
  gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo); gl.viewport(0, 0, scene.w, scene.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(pL.p); gl.uniformMatrix4fv(pL.u.uVP, false, VP); gl.uniform1f(pL.u.uTime, time); gl.uniform1f(pL.u.uAnat, anatA); gl.uniform1f(pL.u.uWave, wave); gl.uniform1f(pL.u.uDist, cam.dist);
  const force = u => { gl.uniform1f(u.uSwirl, S.swirl); gl.uniform1f(u.uTurb, S.turb); gl.uniform1f(u.uBreathe, S.breathe); gl.uniform1f(u.uSpread, S.spread); gl.uniform1f(u.uSwMode, reduced ? 0 : SWMODE[S.shape]); gl.uniform3f(u.uAxis, viewAxis[0], viewAxis[1], viewAxis[2]); };
  force(pL.u); gl.uniform1f(pL.u.uFade, flat() ? 0 : 1); gl.uniform3f(pL.u.uTint, tint[0], tint[1], tint[2]);
  if(frameVerts && frameA > 0.01){ gl.uniform1f(pL.u.uA, frameA*S.threads*0.55*(SEL.length ? 0.16 : any ? 0.5 : 1)*(1-0.7*scanA)*(growing ? clamp(growT*1.4, 0, 1) : 1)); gl.bindVertexArray(vaoFr); gl.drawArrays(gl.LINES, 0, frameVerts); }
  gl.uniform3f(pL.u.uTint, 1, 1, 1);
  if(webA > 0.01 && webPairs.length){ gl.uniform1f(pL.u.uA, webA*S.threads*(1-0.8*scanA)); gl.bindVertexArray(vaoW); gl.drawArrays(gl.LINES, 0, webPairs.length); }
  gl.uniform1f(pL.u.uFade, 0); gl.uniform1f(pL.u.uWave, 0);
  if(lineVerts){ gl.uniform1f(pL.u.uA, 1); gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, bLine); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lineData.subarray(0, lineVerts*7)); gl.drawArrays(gl.LINES, 0, lineVerts); }
  gl.useProgram(pP.p); const U = pP.u; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uT, T); gl.uniform1f(U.uTime, time); gl.uniform1f(U.uAnat, anatA); gl.uniform1f(U.uWave, wave); gl.uniform1f(U.uPx, scene.h/(2*Math.tan(FOV/2)));
  gl.uniform1f(U.uSize, 4.3*S.size*pxr*DENS_S); gl.uniform1f(U.uK, 6*pxr); crowdNow += (crowdG-crowdNow)*0.08; gl.uniform1f(U.uGain, (HDR ? 0.31 : 0.2)*DENS_G*crowdNow/Math.pow(S.size, 1.7)); gl.uniform1f(U.uScaf, scafA); gl.uniform1f(U.uDist, cam.dist); gl.uniform1f(U.uDust, S.dust); gl.uniform1f(U.uHaze, (0.35+0.75*thermA)*S.haze); gl.uniform1f(U.uVary, S.vary*(S.shape === "sunflower" ? 0.3 : 1)); gl.uniform1f(U.uTw, S.tw); gl.uniform1f(U.uDepthF, S.depth); gl.uniform1f(U.uDrift, S.drift); force(U); gl.uniform1f(U.uGrow, growing ? growT : 2); gl.uniform1f(U.uScan, scanA); gl.uniform1f(U.uScanPos, SC.pos); gl.uniform1f(U.uScanT, SC.th); gl.uniform1f(U.uScanBody, S.shape === "body" ? 1 : 0); gl.uniform3f(U.uScanAx, SC.k === 0 ? 1 : 0, SC.k === 1 ? 1 : 0, 0);
  gl.bindVertexArray(vaoP); gl.drawArrays(gl.POINTS, 0, N);
  gl.bindVertexArray(vaoF); gl.disable(gl.BLEND); gl.useProgram(pD.p); gl.uniform1i(pD.u.uTex, 0); let src = scene;
  for(const m of mips){ gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(pD.u.uTexel, 1/src.w, 1/src.h); gl.uniform1f(pD.u.uThr, src === scene ? 0.22 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; }
  gl.enable(gl.BLEND); gl.useProgram(pU.p); gl.uniform1i(pU.u.uTex, 0);
  for(let i=mips.length-1;i>0;i--){ const d = mips[i-1], s = mips[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fbo); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniform2f(pU.u.uTexel, 1/s.w, 1/s.h); gl.uniform1f(pU.u.uW, BLOOM_W[i]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(pC.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, scene.tex); gl.uniform1i(pC.u.uScene, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mips[0].tex); gl.uniform1i(pC.u.uBloom, 1);
  gl.uniform1f(pC.u.uGlow, S.glow*0.85*(1+0.25*thermA)); gl.uniform1f(pC.u.uExp, S.expo); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
}
function filtersChanged(){ const n = relit(); uploadMisc(); $("#bCount").textContent = SEL.length ? SEL.length+" picked · "+fmt(Math.max(0, n-SEL.length))+" connected" : (anyF()) ? fmt(n)+" of "+items(S.count)+" lit" : items(S.count);
  const chips = []; if(F.heat !== null) chips.push(["heat", "Heat: "+BANDS[F.heat]]); if(F.group) chips.push(["group", GROUPS[F.group.by].name+": "+GROUPS[F.group.by].meta[F.group.val][0]]); if(F.project !== null) chips.push(["project", "Project: "+PROJ[F.project].name]); if(F.range) chips.push(["range", rangeText()]);
  $("#bChips").innerHTML = SEL.map(i => `<span class="chip sel">${esc(short(title(i)))}<button data-unsel="${i}" aria-label="Remove from selection">×</button></span>`).join(" ")+(SEL.length > 1 ? ` <button class="link" data-sel-act="clear">Clear</button> ` : " ")+chips.map(c => `<span class="chip">${esc(c[1])}<button data-clear="${c[0]}" aria-label="Remove filter">×</button></span>`).join(" "); renderLegend(); if(view === "timeline") renderTimeline(); return n; }
const qName = q => "Q"+(q % 4+1)+" "+(2021+Math.floor(q/4));
const rangeText = () => { const a = Math.round(F.range[0]/3), b = Math.round(F.range[1]/3)-1; return a === b ? qName(a) : qName(a)+" – "+qName(b); };
function legHover(v){ if(v === hoverLeg) return; hoverLeg = v; if(S.colBy === "heat") return; colourize(); uploadCol(); fillWeb(); }
function renderLegend(){
  if(S.colBy === "heat"){ const cnt = [0,0,0,0]; for(let i=0;i<NI;i++) if(RANK[i] < S.count) cnt[band(heat[i])]++; const mid = [0.86, 0.58, 0.32, 0.08];
    $("#legend").innerHTML = `<div class="cap"><span>Heat</span><span>${fmt(S.count)}</span></div><div id="heatBar" style="background:linear-gradient(90deg,${RAMP.map(css).join(",")})"></div><div class="heatEnds"><span>cold</span><span>hot</span></div><p class="heatNote">${HEATS[S.heat]}</p>`+
      BANDS.map((b, k) => `<button data-heat="${k}" class="${F.heat === k ? "on" : ""}"><i class="dot" style="background:${css(rampAt(mid[k]))}"></i><span>${b}</span><span class="num">${fmt(cnt[k])}</span></button>`).join(""); return; }
  const ck = colKey(), g = GROUPS[ck], cnt = groupStats(ck), ord = [...Array(cnt.length).keys()].filter(k => cnt[k]); if(ck !== "year" && ck !== "status") ord.sort((a, b) => cnt[b]-cnt[a]);
  $("#legend").innerHTML = `<div class="cap"><span>${esc(g.name)}</span><span>${fmt(S.count)}</span></div>`+ord.map(k => { const c = toHex(grpCols[k] || [1,1,1]);
    return `<div class="lr ${F.group && F.group.by === ck && F.group.val === k ? "on" : ""}" data-val="${k}" role="button" tabindex="0"><label class="sw" style="background:${c}" title="Change this colour"><input type="color" data-cg="${k}" value="${c}" aria-label="Colour for ${esc(g.meta[k][0])}"></label><span>${esc(g.meta[k][0])}</span><span class="num">${fmt(cnt[k])}</span></div>`; }).join(""); }

/* ------------------------------------------------------------ 5. PAGES */
const stPill = s => `<span class="st s${s}"><i></i>${STATUS[s][0]}</span>`;
const areaTag = a => `<span class="area"><i class="dot" style="background:${AREAS[a][1]}"></i>${esc(AREAS[a][0])}</span>`;
const LIVE = [[23,"Claude Code · terminal 2","Running: setting up the container stack. 14 minutes in.",1],[1,"Claude Code · terminal 1","Running: matching tests against October's invoices.",1],[5,"Claude Code · cloud session","Waiting on you: review the new mockup.",0],[9,"Grok bot · overnight run","Finished 06:12. Build is ready to compare.",0]];
function renderNow(){ const by = [[],[],[],[]]; PROJ.forEach((p, i) => by[p.status].push(i)); by.forEach(a => a.sort((x, y) => PROJ[y].last-PROJ[x].last));
  $("#bdNow").textContent = by[0].length; 
  $("#v-now").innerHTML = `<header><h1>Now</h1><p>${by[0].length} things are waiting on you, ${by[1].length} are running and ${by[2].length} have stalled.</p></header>
  <div class="live"><div class="hd cap">Sessions open right now</div>${LIVE.map(l => `<div class="row" data-proj="${l[0]}" tabindex="0"><b>${esc(PROJ[l[0]].name)}</b><span class="what">${esc(l[2])}</span><span class="st s${l[3] ? 1 : 0}"><i></i>${esc(l[1])}</span></div>`).join("")}</div>
  <div class="board">${by.map((list, s) => `<div class="col"><h3>${stPill(s)}<span class="num">${list.length}</span></h3>${list.slice(0, s === 3 ? 5 : 9).map(i => { const p = PROJ[i]; return `<button class="card" data-proj="${i}"><h4>${esc(p.name)}</h4>${areaTag(p.area)}<div class="next"><b>${s === 3 ? "Outcome" : s === 2 ? "Why it stalled" : "Next step"}</b>${esc(p.next)}</div><div class="ft"><span>${ago(p.last)}</span><span>${fmt(p.n)} items</span><span>${p.openQ ? p.openQ+(p.openQ === 1 ? " open question" : " open questions") : "nothing open"}</span></div></button>`; }).join("")}${s === 3 && list.length > 5 ? `<button class="btn" data-go="projects">All ${list.length} finished projects</button>` : ""}</div>`).join("")}</div>`; }
function renderProjects(){ $("#v-projects").innerHTML = `<header><h1>Projects</h1><p>Every project, grouped by area of life. Open one for its status, open questions and decisions.</p></header>`+
  AREAS.slice(0, 7).map((a, ai) => { const list = PROJ.map((p, i) => i).filter(i => PROJ[i].area === ai).sort((x, y) => PROJ[y].last-PROJ[x].last); return `<h3 class="cap sec">${areaTag(ai)}</h3><div class="list">${list.map(i => { const p = PROJ[i]; return `<button class="prow" data-proj="${i}"><span>${esc(p.name)}</span>${stPill(p.status)}<small class="hide-s num">${fmt(p.n)}</small><small class="hide-s">${ago(p.last)}</small></button>`; }).join("")}</div>`; }).join(""); }
let inbox = null;
function renderInbox(){ if(!inbox){ inbox = []; for(let i=UNS_START;i<NI;i++) inbox.push(i); inbox.sort((a, b) => iTm[b]-iTm[a]); }
  $("#bdInbox").textContent = inbox.length;
  $("#v-inbox").innerHTML = `<header><h1>Inbox</h1><p>${fmt(inbox.length)} items came in without a project. Each has a suggested home; file it or leave it.</p></header><div class="list">${inbox.slice(0, 30).map(i => { const s = hash(i*17) % NP; return `<div class="inrow" data-item="${i}"><div><div>${esc(title(i))}</div><small class="num" style="color:var(--ink-3)">${SOURCES[iSrc[i]][0]} · ${dateOf(iTm[i])} · looks like <b style="color:var(--ink-2);font-weight:500">${esc(PROJ[s].name)}</b></small></div><div class="acts"><button class="btn" data-file="${i}" data-to="${s}">File under ${esc(PROJ[s].name)}</button><button class="btn" data-open="${i}">Open</button></div></div>`; }).join("")}</div><p style="color:var(--ink-3);margin-top:12px">Showing the 30 most recent.</p>`; }
function renderSources(){ const cnt = new Int32Array(6); for(let i=0;i<NI;i++) cnt[iSrc[i]]++;
  const how = ["Live. Session files are read as they are written, so running terminals show up on the Now board.","Manual export. You download your data from the app and drop the file here.","Manual export. You download your data from the app and drop the file here.","Manual export, if your account offers one. Not verified.","Live. A notes folder on the homelab is watched for changes.","Live. Chosen folders on the homelab are indexed; the files stay where they are."];
  const last = ["a minute ago","3 days ago","5 weeks ago","2 weeks ago","an hour ago","an hour ago"];
  $("#v-sources").innerHTML = `<header><h1>Sources</h1><p>Where the record comes from, and how fresh each source is.</p></header><div class="src">${SOURCES.map((s, k) => `<div><h4>${esc(s[0])}</h4><div class="cap">${fmt(cnt[k])} items · updated ${last[k]}</div><p>${how[k]}</p><button class="btn" data-toast="This is a mockup, so nothing is imported.">${k === 0 || k > 3 ? "Choose folders" : "Import an export file"}</button></div>`).join("")}</div>`; }

/* Timeline: one stacked column per quarter, by area. Drag across it to light that span in the field. */
const NQ = 24; let tlTable = false, brush = null;
function quarterCounts(){ const c = Array.from({length:NQ}, () => new Int32Array(8)); for(let i=0;i<NI;i++){ if(F.project !== null && iProj[i] !== F.project) continue; if(F.group && GROUPS[F.group.by].of(i) !== F.group.val) continue; c[Math.min(NQ-1, Math.floor(iTm[i]/3))][iArea[i]]++; } return c; }
function renderTimeline(){ const c = quarterCounts(), tot = c.map(q => q.reduce((a, b) => a+b, 0)), max = Math.max(1, ...tot), step = [100,200,500,1000,2000,5000,10000,20000,50000].find(s => max/s <= 5) || 50000, top = Math.ceil(max/step)*step;
  const W = 720, H = 300, L = 44, B = 26, Tp = 10, pw = (W-L-6)/NQ, bw = pw-6, ph = H-B-Tp, y = v => Tp+ph-v/top*ph, r0 = F.range ? Math.round(F.range[0]/3) : 0, r1 = F.range ? Math.round(F.range[1]/3)-1 : NQ-1;
  let svg = ""; for(let v=0;v<=top;v+=step) svg += `<line x1="${L}" x2="${W-6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L-6}" y="${y(v)+3}" text-anchor="end">${fmt(v)}</text>`;
  c.forEach((q, qi) => { let acc = 0; const x = L+qi*pw+3, dim = F.range && (qi < r0 || qi > r1);
    for(let a=0;a<8;a++){ if(!q[a]) continue; const y1 = y(acc+q[a]), h = y(acc)-y1; if(h > 2.5) svg += `<rect x="${x}" y="${y1+1}" width="${bw}" height="${h-2}" rx="${Math.min(2, h/2)}" fill="${AREAS[a][1]}" opacity="${dim ? 0.25 : 1}"/>`; acc += q[a]; }
    if(qi % 4 === 0) svg += `<text x="${x}" y="${H-8}">${2021+qi/4}</text>`; });
  svg += `<rect id="brushRect" x="0" y="${Tp}" width="0" height="${ph}" fill="var(--ink)" opacity="0.1" pointer-events="none"/>`;
  let n = 0; const pc = new Int32Array(NP); for(let i=0;i<NI;i++){ if(!match(i)) continue; n++; if(iProj[i] >= 0) pc[iProj[i]]++; } const topP = [...Array(NP).keys()].sort((a, b) => pc[b]-pc[a]).slice(0, 6).filter(i => pc[i]);
  $("#v-timeline").innerHTML = `<header><h1>Timeline</h1><p>What you wrote and when, by area of life. Drag across the chart, or pick a year, to light that span in the field.</p></header>
  <div class="tlbar" role="group" aria-label="Year"><button class="btn ${F.range ? "" : "on"}" data-year="all">All</button>${YEARS.map((yv, k) => `<button class="btn ${F.range && F.range[0] === k*12 && F.range[1] === k*12+12 ? "on" : ""}" data-year="${k}">${yv[0]}</button>`).join("")}<button class="btn" data-table style="margin-left:auto">${tlTable ? "Chart" : "Table"}</button></div>
  ${tlTable ? `<div class="scroll-x list"><table class="tb"><thead><tr><th>Quarter</th>${AREAS.map(a => `<th>${esc(a[0])}</th>`).join("")}<th>Total</th></tr></thead><tbody>${c.map((q, qi) => `<tr><td>${qName(qi)}</td>${[...q].map(v => `<td>${fmt(v)}</td>`).join("")}<td>${fmt(tot[qi])}</td></tr>`).join("")}</tbody></table></div>` :
  `<div id="chartWrap"><svg id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Items per quarter, stacked by area of life">${svg}</svg><div id="chartLegend">${AREAS.map(a => `<span><i style="background:${a[1]}"></i>${esc(a[0])}</span>`).join("")}</div></div>`}
  <p id="tlRead"><b>${F.range ? rangeText() : "January 2021 to November 2026"}</b> · ${fmt(n)} items${F.project !== null ? " in "+esc(PROJ[F.project].name) : ""}</p>
  <h3 class="cap sec">Most active in this span</h3><div class="list">${topP.map(i => `<button class="li" data-proj="${i}"><span class="t">${esc(PROJ[i].name)} <small>${esc(AREAS[PROJ[i].area][0])}</small></span><small class="num">${fmt(pc[i])}</small></button>`).join("") || `<div class="li"><span class="t">Nothing in this span.</span></div>`}</div>
  <div style="margin-top:16px"><button class="btn" data-go="field">Open this span in the Field</button></div>`;
  const ch = $("#chart"); if(!ch) return; const qAt = e => { const r = ch.getBoundingClientRect(); return clamp(Math.floor(((e.clientX-r.left)/r.width*W-L)/pw), 0, NQ-1); };
  ch.onpointerdown = e => { ch.setPointerCapture(e.pointerId); const q = qAt(e); brush = [q, q]; paint(); };
  ch.onpointercancel = () => { brush = null; filtersChanged(); };
  const paint = () => { const a = Math.min(brush[0], brush[1]), b = Math.max(brush[0], brush[1]), br = $("#brushRect"); br.setAttribute("x", L+a*pw); br.setAttribute("width", (b-a+1)*pw);
    F.range = [a*3, (b+1)*3]; const lit = relit(); uploadMisc(); $("#tlRead").innerHTML = `<b>${rangeText()}</b> · ${fmt(lit)} items`; };   // the field lights up while you drag
  ch.onpointermove = e => { const q = qAt(e); if(brush){ hideTip(); if(q !== brush[1]){ brush[1] = q; paint(); } return; }
    showTip(e.clientX, e.clientY, `<b>${qName(q)}</b>`+[...c[q]].map((v, a) => v ? `<div class="tr"><span><i style="background:${AREAS[a][1]}"></i>${esc(AREAS[a][0])}</span><span>${fmt(v)}</span></div>` : "").join("")+`<div class="tr"><span>Total</span><span>${fmt(tot[q])}</span></div>`); };
  ch.onpointerup = () => { if(!brush) return; brush = null; filtersChanged(); };
  ch.onpointerleave = hideTip; }

/* ------------------------------------------------------------ 6. DRAWER, SEARCH, ROUTING */
const refBtn = i => `<button class="ref" data-open="${i}">${esc(title(i))}<small>${TYPES[iType[i]][0]} · ${SOURCES[iSrc[i]][0]} · ${dateOf(iTm[i])}</small></button>`;
function openReal(i){ const e = RE[i], p = iProj[i], ls = linked(i), sg = suggestOf(i), when = new Date(e.ts).toLocaleString(undefined, {weekday:"short", day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"});
  const pics = e.files.map((f, k) => /^image\/(png|jpeg|gif|webp)$/.test(f.mime) ? `<a href="/files/${e.id}/${k}" target="_blank" rel="noopener"><img src="/files/${e.id}/${k}" alt="${esc(f.name)}" loading="lazy"></a>` : `<a class="pill" href="/files/${e.id}/${k}">${esc(f.name)}</a>`).join("");
  $("#drawer").innerHTML = `<button class="x" aria-label="Close">×</button><div class="cap">${TYPES[iType[i]][0]}</div><h2>${esc(e.title)}</h2>
  <div class="meta"><span>${esc(when)}</span>${e.edited ? "<span>edited</span>" : ""}</div>
  ${e.text ? `<p class="body">${esc(e.text)}</p>` : ""}${pics ? `<div class="pics">${pics}</div>` : ""}
  <div class="acts">${p >= 0 ? `<button class="btn pri" data-proj="${p}">Show ${esc(PROJ[p].name)}</button>` : ""}<button class="btn" data-ask-one="${i}">To AI</button><a class="btn" href="/">Capture</a></div>
  <h5 class="cap">Where it sits</h5><div class="meta" style="gap:6px"><span class="pill"><i class="dot" style="background:${AREAS[iArea[i]][1]}"></i>${esc(AREAS[iArea[i]][0])}</span><span class="pill">${p >= 0 ? esc(PROJ[p].name) : "No project"}</span>${e.tags.map(g => `<span class="pill">#${esc(g)}</span>`).join("")}</div>
  ${ls.length ? `<h5 class="cap">Shares a tag with ${ls.length}</h5>${ls.map(refBtn).join("")}` : ""}${sg.length ? `<h5 class="cap">Might be related · ${sg.length}</h5>${sg.map(refBtn).join("")}<p class="fine">Not linked. Written within a month of this one, in the same project.</p>` : ""}`;
  $("#drawer").classList.add("open"); }
function openItem(i){ if(REAL) return openReal(i); const p = iProj[i], ls = linked(i), sg = suggestOf(i);
  $("#drawer").innerHTML = `<button class="x" aria-label="Close">×</button><div class="cap">${TYPES[iType[i]][0]}</div><h2>${esc(title(i))}</h2>
  <div class="meta"><span>${SOURCES[iSrc[i]][0]}</span><span>${dateOf(iTm[i])}</span><span>${[0,4,6].includes(iType[i]) ? "you and an assistant" : "your words"}</span></div>
  <p>${esc(excerpt(i))}</p>
  <div class="acts">${p >= 0 ? `<button class="btn pri" data-proj="${p}">Open ${esc(PROJ[p].name)}</button>` : `<button class="btn pri" data-go="inbox">File it from the Inbox</button>`}<button class="btn" data-show-item="${i}">Show it in the Field</button><button class="btn" data-ask-one="${i}">To AI</button></div>
  <h5 class="cap">Where it sits</h5><div class="meta" style="gap:6px"><span class="pill"><i class="dot" style="background:${AREAS[iArea[i]][1]}"></i>${esc(AREAS[iArea[i]][0])}</span><span class="pill">${p >= 0 ? esc(PROJ[p].name) : "No project"}</span><span class="pill">${TYPES[iType[i]][0]}</span></div>
  <h5 class="cap">Linked to ${ls.length}</h5>${ls.map(refBtn).join("")}${sg.length ? `<h5 class="cap">Might be related · ${sg.length}</h5>${sg.map(refBtn).join("")}<p class="fine">Not linked yet. Suggested by a simple rule in this mockup: same area, another project, written within a few weeks. The real system would compare what the items say.</p>` : ""}<p class="fine">Generated example content.</p>`;
  $("#drawer").classList.add("open"); }
function openProject(pi){ if(REAL){ F.project = pi; F.group = null; closeDrawer(); if(SEL.length) setSel([]); else filtersChanged(); return; } const p = PROJ[pi], sc = new Int32Array(6); let recent = []; for(let k=0;k<p.n;k++){ sc[iSrc[p.start+k]]++; recent.push(p.start+k); } recent = recent.sort((a, b) => iTm[b]-iTm[a]).slice(0, 5);
  $("#drawer").innerHTML = `<button class="x" aria-label="Close">×</button><div class="cap">Project</div><h2>${esc(p.name)}</h2>
  <div class="meta">${stPill(p.status)}<span>${dateOf(p.s).split(" ").slice(1).join(" ")} to ${dateOf(p.last).split(" ").slice(1).join(" ")}</span><span>${fmt(p.n)} items</span></div>
  <div class="acts"><button class="btn pri" data-show-proj="${pi}">Show it in the Field</button><button class="btn" data-tl-proj="${pi}">See it on the Timeline</button></div>
  <h5 class="cap">What it is</h5><p>${esc(p.blurb)}</p>
  <h5 class="cap">Where it stands</h5><p>${["Waiting on you.","Running.","Stalled.","Finished."][p.status]} Last activity ${ago(p.last)}. ${esc(p.next)}</p>
  <div class="meta" style="gap:6px"><span class="pill"><i class="dot" style="background:${AREAS[p.area][1]}"></i>${esc(AREAS[p.area][0])}</span>${[...sc].map((v, k) => v ? `<span class="pill">${SOURCES[k][0]} ${fmt(v)}</span>` : "").join("")}</div>
  <h5 class="cap">Open questions · ${p.openQ}</h5>${p.questions.map(refBtn).join("") || "<p>None.</p>"}${p.openQ > 3 ? `<p style="color:var(--ink-3);font-size:12.5px">and ${p.openQ-3} more</p>` : ""}
  <h5 class="cap">Key decisions</h5>${p.decisions.map(refBtn).join("") || "<p>None.</p>"}
  <h5 class="cap">Most recent</h5>${recent.map(refBtn).join("")}
  <p class="fine">In the real system this page is written by a model, and every line links to the chat it came from.</p>`;
  $("#drawer").classList.add("open"); }
const short = (x, n = 26) => x.length > n ? x.slice(0, n-1)+"…" : x;
function setSel(list){ SEL.length = 0; for(const i of list) if(!SEL.includes(i) && SEL.length < 8) SEL.push(i); selChanged(); }
function toggleSel(i){ const k = SEL.indexOf(i); if(k >= 0) SEL.splice(k, 1); else { if(SEL.length >= 8) SEL.shift(); SEL.push(i); } selChanged(); }
function selChanged(){ selected = SEL.length ? SEL[SEL.length-1] : -1; const b = $("#selBar"); b.hidden = selected < 0;
  if(selected >= 0) b.innerHTML = `<span class="st">${esc(title(selected))}</span><button data-sel-act="open">Open</button><button data-sel-act="ask" class="pri">To AI</button><button data-sel-act="zoom">Zoom</button><button data-sel-act="drop" aria-label="Remove from selection">×</button>`;
  filtersChanged(); }
/* the Ask tray: picked items become the context of one question. In a Claude artifact the question goes to Claude; anywhere else the prompt can be copied. */
let sampler = null, askCtl = null;
if(window.claude && typeof window.claude.use === "function") window.claude.use("sample").then(f => { sampler = f || null; renderAsk(); }, () => {});
function askPrompt(){ const q = $("#askQ").value.trim() || "What connects these items, and what should I do next?";
  return "These are items from my personal record (notes, files and chats with AI assistants). Use only what is written here.\n\n"+ASK.map((i, k) => (k+1)+". "+title(i)+"\n   "+TYPES[iType[i]][0]+" · "+(iProj[i] < 0 ? "no project" : "project: "+PROJ[iProj[i]].name)+" · "+AREAS[iArea[i]][0]+" · "+SOURCES[iSrc[i]][0]+" · "+dateOf(iTm[i])+"\n   "+excerpt(i)+"\n   Linked to: "+(linked(i).map(title).join("; ") || "nothing")).join("\n\n")+"\n\nQuestion: "+q+"\n\nAnswer in plain text, in under 150 words."; }
function renderAsk(){ const a = $("#ask"); a.hidden = !ASK.length; $("#bHint").style.visibility = ASK.length ? "hidden" : ""; if(!ASK.length) return;
  $("#askCtx").innerHTML = ASK.map(i => `<span class="chip">${esc(short(title(i)))}<button data-ask-rm="${i}" aria-label="Remove from the question">×</button></span>`).join(" ");
  $("#askGo").hidden = !sampler || !!askCtl; $("#askStop").hidden = !askCtl;
  $("#askNote").textContent = sampler ? "Ask sends the titles and summaries of "+(ASK.length === 1 ? "this item" : "these "+ASK.length+" items")+" to Claude on your account. The items are generated examples." : "No model is connected here. Copy the prompt and paste it into any assistant."; }
function addAsk(list){ let n = 0; for(const i of list) if(!ASK.includes(i) && ASK.length < 12){ ASK.push(i); n++; } renderAsk(); if(!n) toast(ASK.length >= 12 ? "The question already holds 12 items." : "Already in the question."); }
async function askGo(){ if(!sampler || askCtl || !ASK.length) return; const out = $("#askOut"); askCtl = new AbortController(); out.hidden = false; out.textContent = "Thinking…"; renderAsk();
  try{ const r = await sampler(askPrompt(), {signal:askCtl.signal, onText:u => { out.textContent = u.text; }}); out.textContent = r.text+(r.truncated ? "\n\n(Cut short.)" : ""); }
  catch(e){ const c = e && e.code, gone = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(c); out.textContent = c === "refused" ? "" : (e && e.text) || "";
    if(gone) sampler = null; else if(c !== "cancelled") out.textContent += (out.textContent ? "\n\n" : "")+(c === "rate_limited" ? "Too many requests just now. Try again later." : c === "session_expired" ? "Sign in again, then try once more." : c === "refused" ? "Claude declined this request." : c === "prompt_too_large" ? "Too much to send at once. Remove some items." : "That did not work. Try again.");
    out.hidden = !out.textContent; }
  askCtl = null; renderAsk(); }
function askCopy(){ const p = askPrompt(), shown = () => { const out = $("#askOut"); out.hidden = false; out.textContent = p; toast("Copying was blocked. The prompt is shown in the tray."); };
  try{ navigator.clipboard.writeText(p).then(() => toast("Prompt copied."), shown); }catch(e){ shown(); } }
function closeDrawer(){ $("#drawer").classList.remove("open"); }
let toastT = 0; function toast(s){ const t = $("#toast"); t.textContent = s; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
let titles = null, palSel = 0, palHits = [];
function palSearch(){ const q = $("#palIn").value.trim().toLowerCase(); palHits = []; if(q){ PROJ.forEach((p, i) => { if(p.name.toLowerCase().includes(q)) palHits.push(["p", i]); });
    if(!titles){ titles = new Array(NI); for(let i=0;i<NI;i++) titles[i] = title(i).toLowerCase(); } const hit = []; for(let i=0;i<NI && hit.length<400;i++) if(titles[i].includes(q)) hit.push(i); hit.sort((a, b) => iTm[b]-iTm[a]).slice(0, 8).forEach(i => palHits.push(["i", i])); }
  palSel = 0; $("#palOut").innerHTML = palHits.map((h, k) => h[0] === "p" ? `<button class="ref ${k ? "" : "sel"}" data-proj="${h[1]}">${esc(PROJ[h[1]].name)}<small>Project · ${esc(AREAS[PROJ[h[1]].area][0])} · ${STATUS[PROJ[h[1]].status][0]}</small></button>` : refBtn(h[1]).replace('class="ref"', `class="ref ${k ? "" : "sel"}"`)).join("") || (q ? `<p style="padding:12px 16px;color:var(--ink-3)">Nothing matches “${esc(q)}”.</p>` : `<p style="padding:12px 16px;color:var(--ink-3)">Type a project name or a few words from a title.</p>`); }
function palOpen(o){ $("#pal").hidden = !o; if(o){ $("#palIn").value = ""; palSearch(); $("#palIn").focus(); } }
function go(v){ if(REAL) v = "field"; if(!["now","field","timeline","projects","inbox","sources"].includes(v)) v = "now"; view = v; document.body.className = "at-"+v; $$(".view").forEach(e => e.classList.toggle("on", e.id === "v-"+v)); $$("#nav .nv").forEach(b => b.classList.toggle("on", b.dataset.view === v));
  ({now:renderNow, projects:renderProjects, inbox:renderInbox, sources:renderSources, timeline:renderTimeline, field:() => {}})[v](); hideTip(); cssW = 0; if(location.hash.slice(1) !== v){ try{ history.replaceState(null, "", "#"+v); }catch(e){} } }
function syncForm(){
  $("#shapeGrid").innerHTML = SHAPES.map(x => `<button data-shape="${x[0]}" class="${x[0] === S.shape ? "on" : ""}"><svg viewBox="0 0 24 24">${GLYPH[x[0]]}</svg>${x[1]}</button>`).join("");
  $$("#laySeg button").forEach(b => b.classList.toggle("on", b.dataset.lay === S.lay)); $("#acrossRow").hidden = S.lay !== "table";
  $$("#colSeg button").forEach(b => b.classList.toggle("on", b.dataset.col === S.colBy)); const heatOn = S.colBy === "heat"; $("#heatRow").hidden = !heatOn; $("#palRow").hidden = heatOn; $("#customRow").hidden = heatOn || S.pal !== "custom"; $("#colFoot").hidden = heatOn; $("#colPropRow").hidden = heatOn; $("#colProp").value = S.colProp; $("#groupBy").value = S.by; $("#across").value = S.across; $("#swapRow").hidden = S.lay !== "table"; $("#bSwap").disabled = !GROUPS[S.across] || !ACROSS[S.by];
  const grad = st => `linear-gradient(135deg,${css(st[0])},${css(st[2])},${css(st[4])})`;
  $("#pals").innerHTML = Object.keys(PAL_NAMES).map(k => { const bg = k === "spectrum" ? `conic-gradient(${AREAS.slice(0, 7).map(a => a[1]).join(",")},${AREAS[0][1]})` : k === "custom" ? `linear-gradient(135deg,${S.custom[0]},${S.custom[1]})` : grad(PALS[k]);
    return `<button data-pal="${k}" class="${k === S.pal ? "on" : ""}" style="background:${bg}" title="${PAL_NAMES[k]}" aria-label="${PAL_NAMES[k]}"></button>`; }).join("");
  $("#cA").value = S.custom[0]; $("#cB").value = S.custom[1];
  $$("input[data-s]").forEach(e => { e.value = S[e.dataset.s]; });
  $$(".scanrow").forEach(e => { e.hidden = !S.scan; }); $("#slice").hidden = !S.scan;
  for(const [id, k] of [["tLabels","labels"],["tLinks","links"],["tScaf","scaf"],["tSugg","sugg"],["tTurn","turn"],["tScan","scan"],["tSweep","sweep"]]) $("#"+id).setAttribute("aria-pressed", !!S[k]);
  document.documentElement.style.setProperty("--accent", S.colBy === "heat" ? "#ff9f0a" : S.pal === "spectrum" ? "#0a84ff" : css(palAt(0.45).map(v => Math.min(1, v*1.05))));
}
function saveLook(){ try{ const o = {ov:OV}; for(const k in LOOK) o[k] = S[k]; localStorage.setItem("sbos-look-1", JSON.stringify(o)); }catch(e){} }
function loadLook(){ try{ const o = JSON.parse(localStorage.getItem("sbos-look-1") || "null"); if(!o) return; for(const k in LOOK) if(o[k] !== undefined && typeof o[k] === typeof LOOK[k]) S[k] = o[k]; if(!PAL_NAMES[S.pal]) S.pal = "aurora"; Object.assign(OV, o.ov || {}); }catch(e){} }
function applyLook(){ syncForm(); recolour(); saveLook(); }
let autoScan = false;
function setView(shape, lay){ const was = S.shape === "body" && S.lay === "whole"; if(shape) S.shape = shape; if(lay) S.lay = lay; const is = S.shape === "body" && S.lay === "whole";
  if(is && !was && !S.scan && S.count > 5000){ S.scan = true; S.sweep = true; autoScan = true; } else if(!is && autoScan){ S.scan = false; autoScan = false; }      // the Body opens with the scan running
  syncForm(); applyLayout(true); if(!S.scan) filtersChanged(); }
function setColBy(c){ S.colBy = c; if(c !== "heat") F.heat = null; applyLook(); filtersChanged(); }
const setThermal = on => setColBy(on ? "heat" : "group");
function setGrow(on){ growing = on; growT = on ? 0 : 2; $("#bGrow").textContent = on ? "Stop" : "Play growth"; $("#bGrow").classList.toggle("pri", on); if(!on) filtersChanged(); }
const countOf = v => NI <= 100 || Math.round(100*Math.pow(NI/100, v)/10)*10 >= NI-5 ? NI : Math.max(100, Math.round(100*Math.pow(NI/100, v)/10)*10);      // the slider is logarithmic: 100 items to everything
function countRead(){ $("#countRead").textContent = items(S.count)+" · "+dateOf(orderTm[S.count-1]).split(" ").slice(1).join(" "); }
function setCount(n, animate){ S.count = clamp(Math.round(n), Math.min(100, NI), NI); $("#sCount").value = NI > 100 ? Math.log(S.count/100)/Math.log(NI/100) : 1; countRead(); if(growing) setGrow(false); applyLayout(animate !== false); filtersChanged(); }
function setClean(on){ document.body.classList.toggle("clean", on); cssW = 0; if(on) toast("Interface hidden. Press H to bring it back."); }
function setTurn(on){ S.turn = on; $("#tTurn").setAttribute("aria-pressed", on); }
document.addEventListener("click", e => { const t = e.target.closest("[data-view],[data-proj],[data-open],[data-go],[data-shape],[data-lay],[data-pal],[data-col],[data-heat],[data-val],[data-clear],[data-year],[data-table],[data-file],[data-toast],[data-show-proj],[data-show-item],[data-tl-proj],[data-unsel],[data-sel-act],[data-ask-rm],[data-ask-act],[data-ask-one],.x,.tg"); if(!t) { if(e.target.id === "pal") palOpen(false); return; }
  if(e.target.closest(".sw")) return;
  const d = t.dataset;
  if(t.classList.contains("x")) return closeDrawer();
  if(d.unsel !== undefined) return toggleSel(+d.unsel);
  if(d.selAct){ if(d.selAct === "clear") return setSel([]); const i = selected; if(i < 0) return; if(d.selAct === "open") return openItem(i); if(d.selAct === "ask") return addAsk(SEL.slice()); if(d.selAct === "drop") return toggleSel(i);
    if(d.selAct === "zoom"){ const q = livePos(i, [0,0,0]); cam.gTg = [q[0], q[1], q[2]]; cam.gDist = Math.min(cam.gDist, 34); } return; }
  if(d.askOne !== undefined){ addAsk([+d.askOne]); closeDrawer(); return go("field"); }
  if(d.askRm !== undefined){ const k = ASK.indexOf(+d.askRm); if(k >= 0) ASK.splice(k, 1); return renderAsk(); }
  if(d.askAct){ if(d.askAct === "go") return askGo(); if(d.askAct === "copy") return askCopy(); if(askCtl) askCtl.abort(); if(d.askAct === "close"){ ASK.length = 0; $("#askOut").hidden = true; $("#askOut").textContent = ""; renderAsk(); } return; }
  if(t.classList.contains("tg")){ const on = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", on); ({tLabels:() => S.labels = on, tLinks:() => S.links = on, tScaf:() => S.scaf = on, tSugg:() => { S.sugg = on; filtersChanged(); }, tTurn:() => S.turn = on, tSweep:() => S.sweep = on, tScan:() => { S.scan = on; syncForm(); if(!on) filtersChanged(); }})[t.id](); return; }
  if(d.view) return go(d.view);
  if(d.shape) return setView(d.shape, null);
  if(d.lay) return setView(null, d.lay);
  if(d.pal){ S.pal = d.pal; return applyLook(); }
  if(d.col) return setColBy(d.col);
  if(d.heat !== undefined){ const v = +d.heat; F.heat = F.heat === v ? null : v; return filtersChanged(); }
  if(d.val !== undefined){ const v = +d.val; const ck = colKey(); F.group = F.group && F.group.by === ck && F.group.val === v ? null : {by:ck, val:v}; return filtersChanged(); }
  if(d.clear){ if(d.clear === "heat") F.heat = null; else if(d.clear === "group") F.group = null; else if(d.clear === "project") F.project = null; else F.range = null; return filtersChanged(); }
  if(d.year !== undefined){ F.range = d.year === "all" ? null : [+d.year*12, +d.year*12+12]; return filtersChanged(); }
  if(d.table !== undefined){ tlTable = !tlTable; return renderTimeline(); }
  if(d.toast) return toast(d.toast);
  if(d.file){ const i = +d.file, p = +d.to; iProj[i] = p; iArea[i] = PROJ[p].area; iStat[i] = PROJ[p].status; inbox = inbox.filter(x => x !== i); titles = null; renderInbox(); applyLayout(false); filtersChanged(); return toast("Filed under "+PROJ[p].name+"."); }
  if(d.showProj !== undefined){ F.project = +d.showProj; F.group = null; closeDrawer(); go("field"); return filtersChanged(); }
  if(d.tlProj !== undefined){ F.project = +d.tlProj; closeDrawer(); go("timeline"); return filtersChanged(); }
  if(d.showItem !== undefined){ const i = +d.showItem; F.project = iProj[i] >= 0 ? iProj[i] : null; F.group = null; F.range = null; go("field"); setSel([i]); closeDrawer(); const k = i*3; cam.gTg = [pTo[k], pTo[k+1], pTo[k+2]]; cam.gDist = 60; return; }
  if(d.go){ closeDrawer(); return go(d.go); }
  if(d.proj !== undefined){ palOpen(false); return openProject(+d.proj); }
  if(d.open !== undefined){ palOpen(false); return openItem(+d.open); }
});
$("#groupBy").addEventListener("change", e => { S.by = e.target.value; if(F.group && F.group.by !== colKey()) F.group = null; syncForm(); applyLayout(true); filtersChanged(); });
$("#colProp").addEventListener("change", e => { S.colProp = e.target.value; if(F.group && F.group.by !== colKey()) F.group = null; recolour(); filtersChanged(); });
$("#bSwap").onclick = () => { const a = S.by, b = S.across; if(!GROUPS[b] || !ACROSS[a]) return; S.by = b; S.across = a; if(F.group && F.group.by !== colKey()) F.group = null; syncForm(); applyLayout(true); filtersChanged(); };
document.addEventListener("input", e => { const t = e.target;
  if(t.dataset.cg !== undefined){ OV[colKey()+":"+t.dataset.cg] = t.value; t.parentElement.style.background = t.value; colourize(); uploadCol(); fillWeb(); saveLook(); return; }      // a group's own colour, from the legend
  if(t.id === "sCount"){ S.count = countOf(+t.value); countRead(); return; }
  if(t.dataset.s){ S[t.dataset.s] = +t.value; if(t.dataset.s === "scanPos"){ S.sweep = false; $("#tSweep").setAttribute("aria-pressed", false); } saveLook(); return; }
  if(t.id === "cA" || t.id === "cB"){ S.custom = [$("#cA").value, $("#cB").value]; S.pal = "custom"; recolour(); saveLook(); $("#pals [data-pal=custom]").style.background = `linear-gradient(135deg,${S.custom[0]},${S.custom[1]})`; document.documentElement.style.setProperty("--accent", css(palAt(0.45))); } });
$("#sCount").addEventListener("change", e => setCount(countOf(+e.target.value))); $("#bGrow").onclick = () => setGrow(!growing);
$("#bColReset").onclick = () => { for(const k in OV) delete OV[k]; applyLook(); };
$("#bLook").onclick = () => { Object.assign(S, JSON.parse(JSON.stringify(LOOK))); for(const k in OV) delete OV[k]; applyLook(); toast("Look reset."); };
$("#bReset").onclick = () => homeCam(false); $("#bClear").onclick = () => { F.group = null; F.project = null; F.range = null; F.heat = null; filtersChanged(); };
$("#legend").addEventListener("mouseover", e => { const b = e.target.closest("[data-val]"); legHover(b ? +b.dataset.val : -1); }); $("#heatBy").value = S.heat; $("#legend").addEventListener("mouseleave", () => legHover(-1));
$("#across").addEventListener("change", e => { S.across = e.target.value; if(F.group && F.group.by !== colKey()) F.group = null; syncForm(); applyLayout(true); filtersChanged(); });
$("#heatBy").addEventListener("change", e => { S.heat = e.target.value; F.heat = null; recolour(); filtersChanged(); });
$("#vpBtn").onclick = () => $("#vp").classList.toggle("open"); $("#searchBtn").onclick = () => palOpen(true); $("#searchFab").onclick = () => palOpen(true); $("#palIn").addEventListener("input", palSearch);
addEventListener("keydown", e => { if((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"){ e.preventDefault(); return palOpen($("#pal").hidden); }
  if(!$("#pal").hidden){ if(e.key === "Escape") return palOpen(false); const els = $$("#palOut .ref"); if(e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); palSel = clamp(palSel+(e.key === "ArrowDown" ? 1 : -1), 0, els.length-1); els.forEach((x, k) => x.classList.toggle("sel", k === palSel)); els[palSel] && els[palSel].scrollIntoView({block:"nearest"}); } else if(e.key === "Enter" && els[palSel]) els[palSel].click(); return; }
  if(e.key === "Escape"){ closeDrawer(); if(SEL.length) setSel([]); } if((e.key === "Enter" || e.key === " ") && e.target.matches(".live .row, .lr")){ e.preventDefault(); e.target.click(); }
  if(e.key.toLowerCase() === "r" && view === "field" && !e.metaKey && !e.ctrlKey && !e.target.matches("input, select, textarea")){ setTurn(!S.turn); toast(S.turn ? "Rotation on." : "Rotation stopped."); }
  if(view === "field" && !e.metaKey && !e.ctrlKey && !e.target.matches("input:not([type=range]), select, textarea")){ const k = e.key.toLowerCase(); if(k === "g") setGrow(!growing); else if(k === "h") setClean(!document.body.classList.contains("clean")); } });
addEventListener("hashchange", () => go(location.hash.slice(1)));

window.__os = { S, F, cam, OV, setCount, setGrow, setClean, get growing(){ return growing; }, setThermal, setColBy, setView, heat, PROJ, NI, N, go, openItem, openProject, filtersChanged, project, get T(){ return T; }, pos:i => livePos(i, [0,0,0]), get crowd(){ return crowdG; }, shownI:i => shown(i), linked, get extentH(){ return extent.h; }, litI:i => pMisc[i*4] > 0.5, get linkVerts(){ return lineVerts; }, set freeze(v){ frozen = v; }, zoomAt, title, pick, get insts(){ return insts.length; }, get lines(){ return frameVerts; } };
if(gl){ initGL(); bindInput(); } else $("#stage").innerHTML = '<p style="padding:24px;color:var(--ink-3)">The Field needs WebGL2. The other pages still work.</p>';
loadLook(); syncForm(); countRead(); $("#sCount").value = 1; $("#sCount").closest(".ir").hidden = NI <= 100;
if(REAL){ document.documentElement.classList.add("real"); $("#brand").innerHTML = "Second Brain<small>"+fmt(NI)+(NI === 1 ? " entry" : " entries")+" · your record</small>"; document.querySelectorAll("#nav .rl").forEach(a => { a.hidden = false; }); }
applyLayout(false); filtersChanged(); if(!REAL){ renderInbox(); renderNow(); }
// the field condenses into shape the first time the Field is opened
if(gl && !reduced){ const sp0 = 0.4*extent.h; for(let i=0;i<N;i++){ const k = i*3, q = 1.6+1.4*R(); pFrom[k] = pTo[k]*q+gauss()*sp0; pFrom[k+1] = pTo[k+1]*q+gauss()*sp0; pFrom[k+2] = pTo[k+2]*q+gauss()*sp0; } T = 0; uploadAll(); }
 go(location.hash.slice(1) || "now"); requestAnimationFrame(frame);
