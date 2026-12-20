"use strict";
/* Life: the calendar (dates, birthdays, repeats), the day plan in blocks with buffers, the morning and evening
   routines, supplements and the gym log. Plain rules, no model calls. Facts are events in the log (date, day, tick,
   gym), so nothing is lost and every change can be undone; the person's set-up (wake time, usual day, routine items,
   supplement list) lives in <record>/life.json. Ideas from the research: plan tomorrow tonight, protect a few fixed
   blocks, leave buffers, re-plan the rest of the day instead of giving up, and compare planned with what happened. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");

const KINDS = {deep:"Deep work", work:"Work", admin:"Admin", meet:"Meetings", gym:"Gym", routine:"Routine", personal:"Personal", family:"Family", event:"Event", buffer:"Buffer", free:"Free"};
const WHEN = {morning:"Morning", midday:"Midday", evening:"Evening", night:"Before bed", workout:"With the workout"};
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const DEFAULT = {wake:"07:00", sleep:"23:00", planAt:"21:00", pings:true, gymDays:[1, 3, 5], gymAt:"18:00", gymLen:75,
  suppTimes:{morning:"", midday:"13:00", evening:"19:00", night:"22:30", workout:""},
  routines:{morning:["Glass of water", "Morning supplements", "10 minutes of daylight", "Read today's plan"], evening:["Mark today's blocks", "Plan tomorrow", "Night supplements", "Screens off", "In bed on time"]},
  supps:[],
  template:{week:[["07:00", "07:30", "Morning routine", "routine"], ["07:30", "08:00", "Breakfast", "personal"], ["08:00", "11:00", "Deep work: the hardest thing first", "deep"], ["11:00", "11:15", "Buffer", "buffer"], ["11:15", "12:30", "Admin: messages, calls, email", "admin"], ["12:30", "13:15", "Lunch", "personal"], ["13:15", "16:00", "Work block 2 / meetings", "work"], ["16:00", "16:30", "Buffer", "buffer"], ["16:30", "17:30", "Promises and small jobs", "admin"], ["19:30", "21:00", "Personal time", "personal"], ["21:00", "21:20", "Shutdown: plan tomorrow", "routine"], ["22:30", "23:00", "Evening routine", "routine"]],
    weekend:[["08:00", "08:30", "Morning routine", "routine"], ["08:30", "09:30", "Breakfast", "personal"], ["11:30", "13:00", "Own project", "deep"], ["13:00", "18:00", "Free", "free"], ["21:00", "21:20", "Plan tomorrow", "routine"], ["22:30", "23:00", "Evening routine", "routine"]]}};

const pad = n => String(n).padStart(2, "0");
const dk = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parseDay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); return m ? new Date(+m[1], +m[2]-1, +m[3], 12) : null; };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate()+n); return dk(d); };
const mins = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "")); return m ? +m[1]*60+ +m[2] : null; };
const hm = n => pad(Math.floor(((n % 1440)+1440) % 1440/60))+":"+pad(((n % 60)+60) % 60);
const okTime = t => mins(t) !== null && mins(t) < 1440;
const nice = s => { const d = parseDay(s); return d ? d.toLocaleDateString("en-GB", {weekday:"short", day:"numeric", month:"short"}) : s; };
const rid = p => p+crypto.randomBytes(3).toString("hex");
const one = (v, n) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "";

/* "Mom's birthday 14 March", "Dentist 23.12. 15:30", "Pay rent every month on the 1st", "Call grandma every sunday" */
function readDate(text, now){ now = now || new Date(); let t = " "+String(text || "").replace(/\s+/g, " ")+" ", date = "", time = "", repeat = "", noYear = false; const today = dk(now), y0 = now.getFullYear();
  const cut = re => { const m = re.exec(t); if(m) t = t.replace(m[0], " "); return m; };
  let m = cut(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i); if(m){ let h = +m[1] % 12; if(/pm/i.test(m[3])) h += 12; time = pad(h)+":"+pad(+(m[2] || 0)); }
  if(!time && (m = cut(/\b(?:at\s+)?([01]?\d|2[0-3])[:h]([0-5]\d)\b(?![.\/-]\d)/i))) time = pad(+m[1])+":"+m[2];
  if((m = cut(/\bevery\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i))){ repeat = "weekly"; const w = DAYS.indexOf(m[1].toLowerCase()); const d = new Date(now); d.setDate(d.getDate()+((w-d.getDay()+7) % 7)); date = dk(d); }
  if(!date && (m = cut(/\bevery\s+month(?:\s+on)?(?:\s+the)?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i))){ repeat = "monthly"; const want = Math.min(31, Math.max(1, +m[1])); for(let k = 0; k < 14; k++){ const y = y0, mo = now.getMonth()+k; if(new Date(y, mo+1, 0).getDate() < want) continue; const d = new Date(y, mo, want, 12); if(dk(d) >= today){ date = dk(d); break; } } }
  if(cut(/\b(?:every\s+year|yearly|annually)\b/i)) repeat = "yearly";
  const birthday = /\b(birthday|bday|b-day|ro[dđ]endan|anniversary|godi[sš]njica)\b/i.test(t); if(birthday) repeat = "yearly";
  const mon = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*";
  const set = (y, mo, d) => { if(mo < 1 || mo > 12 || d < 1 || d > 31) return; if(!y){ noYear = true; y = y0; if(dk(new Date(y, mo-1, d)) < today) y++; } else if(y < 100) y += 2000; date = dk(new Date(y, mo-1, d, 12)); };
  if(!date && (m = cut(/\b(\d{4})-(\d{2})-(\d{2})\b/))) set(+m[1], +m[2], +m[3]);
  if(!date && (m = cut(/\b(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{2,4}))?\.?(?=\s)/))) set(m[3] ? +m[3] : 0, +m[2], +m[1]);
  if(!date && (m = cut(new RegExp("\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+"+mon+"(?:\\s+(\\d{4}))?\\b", "i")))) set(m[3] ? +m[3] : 0, ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[2].slice(0, 3).toLowerCase())+1, +m[1]);
  if(!date && (m = cut(new RegExp("\\b(?:on\\s+)?"+mon+"\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b", "i")))) set(m[3] ? +m[3] : 0, ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[1].slice(0, 3).toLowerCase())+1, +m[2]);
  if(!date && cut(/\btoday\b/i)) date = today;
  if(!date && cut(/\btomorrow\b/i)) date = addDays(today, 1);
  if(!date && (m = cut(/\bin\s+(\d{1,3})\s+days?\b/i))) date = addDays(today, +m[1]);
  if(!date && (m = cut(/\b(?:on\s+)?(?:next\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i))){ const w = DAYS.indexOf(m[1].toLowerCase()), d = new Date(now); d.setDate(d.getDate()+(((w-d.getDay()+7) % 7) || 7)); date = dk(d); }
  const title = t.replace(/\s+(on|at|the|of)\s*$/i, " ").replace(/^\s*(on|at)\s+/i, " ").replace(/\s+/g, " ").replace(/^[\s,:;-]+|[\s,:;-]+$/g, "").trim();
  return {title:title.charAt(0).toUpperCase()+title.slice(1), date, time, repeat:repeat || "none", kind:birthday ? "birthday" : "event", noYear}; }

/* "bench 80x8x3, squat 100x5x5; pullups 10 8 7; bench 3x8@80; run 5km 25min" */
function readGym(text){ const items = [];
  for(let seg of String(text || "").split(/[,;\n]+/)){ seg = seg.trim(); if(!seg) continue; let m, sets = [];
    const name = (seg.match(/^[^\d@]+/) || [""])[0].trim().toLowerCase().replace(/\s+/g, " "); const rest = seg.slice(name.length).trim().toLowerCase().replace(/kg/g, "");
    if(!name) continue;
    if((m = /^(\d{1,2})\s*x\s*(\d{1,3})\s*@\s*(\d+(?:[.,]\d+)?)$/.exec(rest)) || (m = /^(\d{1,2})\s*x\s*(\d{1,3})\s+(\d+(?:[.,]\d+)?)$/.exec(rest))) for(let i = 0; i < +m[1]; i++) sets.push({kg:+m[3].replace(",", "."), reps:+m[2]});
    else if((m = /^(\d+(?:[.,]\d+)?)\s*x\s*(\d{1,3})(?:\s*x\s*(\d{1,2}))?$/.exec(rest))){ const a = +m[1].replace(",", "."), b = +m[2], c = m[3] ? +m[3] : 0;
      if(c || a > 12) for(let i = 0; i < (c || 1); i++) sets.push({kg:a, reps:b}); else for(let i = 0; i < a; i++) sets.push({kg:0, reps:b}); }
    else if((m = /^(\d{1,3}(?:\s+\d{1,3})+)$/.exec(rest))) for(const r of m[1].split(/\s+/)) sets.push({kg:0, reps:+r});
    if(sets.length) items.push({name, sets}); else items.push({name, text:rest.slice(0, 80)}); }
  return items; }
const e1rm = s => s.kg ? s.kg*(1+s.reps/30) : s.reps;
const setsText = sets => { const g = []; for(const s of sets){ const k = (s.kg ? s.kg+" kg" : "body")+"×"+s.reps, l = g[g.length-1]; if(l && l.k === k) l.n++; else g.push({k, n:1}); } return g.map(x => (x.n > 1 ? x.n+" sets of " : "")+x.k.replace("×", " × ")).join(", "); };

module.exports = function life(o){
  const FILE = path.join(o.root, "life.json");
  let cfg = JSON.parse(JSON.stringify(DEFAULT)), sent = {}; try{ const j = JSON.parse(fs.readFileSync(FILE, "utf8")); cfg = Object.assign(cfg, j.cfg || {}); sent = j.sent || {}; }catch(e){}
  const save = () => { fs.writeFileSync(FILE+".tmp", JSON.stringify({cfg, sent}, null, 1)); fs.renameSync(FILE+".tmp", FILE); };
  const dates = new Map(), days = new Map(), ticks = new Map(), gym = new Map();

  function apply(ev){
    if(ev.op === "date"){ if(ev.gone) dates.delete(ev.id); else dates.set(ev.id, Object.assign({id:ev.id, made:ev.ts}, dates.get(ev.id), ev.set)); }
    else if(ev.op === "day"){ if(ev.clear) days.delete(ev.day); else days.set(ev.day, {blocks:ev.blocks || [], at:ev.ts}); }
    else if(ev.op === "tick"){ const k = ev.day+"|"+ev.key; if(ev.on) ticks.set(k, ev.ts); else ticks.delete(k); }
    else if(ev.op === "gym"){ if(ev.gone) gym.delete(ev.id); else gym.set(ev.id, {id:ev.id, day:ev.day, ts:ev.ts, items:ev.items || [], note:ev.note || ""}); } }
  const write = ev => o.append(Object.assign({ts:new Date().toISOString()}, ev));

  /* the calendar */
  function occurs(x, day){ if(!x.date) return false; if(x.repeat === "none" || !x.repeat) return x.date === day; if(day < x.date && !(x.repeat === "yearly" && x.noYear)) return false;
    const a = parseDay(x.date), b = parseDay(day);
    if(x.repeat === "yearly"){ const last = new Date(b.getFullYear(), a.getMonth()+1, 0).getDate(); return a.getMonth() === b.getMonth() && Math.min(a.getDate(), last) === b.getDate(); }
    if(x.repeat === "monthly"){ const last = new Date(b.getFullYear(), b.getMonth()+1, 0).getDate(); return Math.min(a.getDate(), last) === b.getDate(); }
    if(x.repeat === "weekly") return a.getDay() === b.getDay(); return false; }
  const onDay = day => [...dates.values()].filter(x => occurs(x, day)).sort((a, b) => (a.time || "99") < (b.time || "99") ? -1 : 1).map(x => Object.assign({}, x, {age:x.kind === "birthday" && !x.noYear ? parseDay(day).getFullYear()-parseDay(x.date).getFullYear() : 0}));
  const upcoming = (from, n) => { const out = []; for(let i = 0; i < n; i++){ const d = addDays(from, i); for(const x of onDay(d)) out.push(Object.assign({on:d, inDays:i}, x)); } return out; };
  const dateLine = x => (x.time ? x.time+" " : "")+x.title+(x.age > 0 ? " (turns "+x.age+")" : "");

  /* the day plan: the usual day for that weekday, the fixed dates of the day, and the gym on gym days, until the person saves their own */
  function draft(day){ const d = parseDay(day), wd = d.getDay(), we = wd === 0 || wd === 6, sid = k => "b"+crypto.createHash("md5").update(day+"|"+k).digest("hex").slice(0, 6), blocks = (we ? cfg.template.weekend : cfg.template.week).map((b, i) => ({id:sid(i+b[2]), start:b[0], end:b[1], title:b[2], kind:b[3] || "work"}));
    if((cfg.gymDays || []).includes(wd)){ const s = mins(cfg.gymAt) || 1080; blocks.push({id:sid("gym"), start:hm(s), end:hm(s+(cfg.gymLen || 75)), title:"Gym", kind:"gym"}); }
    const evs = onDay(day).filter(x => x.time).map(x => ({id:sid(x.id), start:x.time, end:hm(Math.min(1439, (mins(x.time) || 0)+60)), title:x.title, kind:"event", date:x.id}));
    let rest = blocks; for(const e of evs){ const a = mins(e.start), z = mins(e.end); rest = rest.flatMap(b => { const s = mins(b.start), f = mins(b.end); if(f <= a || s >= z) return [b];      /* a fixed date cuts into the usual block it falls in */
      const out = []; if(s < a && a-s >= 10) out.push(Object.assign({}, b, {end:e.start})); if(f > z && f-z >= 10) out.push(Object.assign({}, b, {id:b.id === out[0]?.id ? sid(b.id+"2") : b.id, start:e.end})); return out; }); }
    return tidy(rest.concat(evs)); }
  function tidy(blocks){ const out = []; for(const b of blocks || []){ if(!okTime(b.start) || !okTime(b.end)) continue; const t = one(b.title, 120); if(!t) continue;
      out.push({id:/^b[0-9a-f]{6}$/.test(b.id) ? b.id : rid("b"), start:b.start, end:mins(b.end) <= mins(b.start) ? hm(mins(b.start)+30) : b.end, title:t, kind:KINDS[b.kind] ? b.kind : "work", state:["done", "part", "skip", "moved"].includes(b.state) ? b.state : "", date:typeof b.date === "string" ? b.date.slice(0, 12) : undefined}); }
    return out.sort((a, b) => mins(a.start)-mins(b.start)).slice(0, 60); }
  const planOf = day => days.has(day) ? {blocks:days.get(day).blocks.map(b => Object.assign({}, b)), saved:true} : {blocks:draft(day), saved:false};
  function savePlan(day, blocks){ const before = days.has(day) ? days.get(day).blocks : null; write({op:"day", day, blocks:tidy(blocks)}); return before ? {act:"plan", day, blocks:before} : {act:"unplan", day}; }
  function stats(blocks){ const r = {planned:0, done:0, part:0, skip:0, open:0, byKind:{}, minutes:0, buffer:0};
    for(const b of blocks){ const len = mins(b.end)-mins(b.start); r.minutes += len; r.byKind[b.kind] = (r.byKind[b.kind] || 0)+len; if(b.kind === "buffer" || b.kind === "free") { r.buffer += len; continue; } r.planned++; if(b.state === "done") r.done++; else if(b.state === "part") r.part++; else if(b.state === "skip" || b.state === "moved") r.skip++; else r.open++; }
    const awake = Math.max(60, (mins(cfg.sleep) || 1380)-(mins(cfg.wake) || 420)); r.full = Math.round(100*(r.minutes-r.buffer)/awake); return r; }
  /* the rest of today slides to start now, keeping each block's length; dates and the gym stay where they are; what no longer fits before bed is marked moved */
  function replan(day, nowMin){ const p = planOf(day), fixed = b => b.kind === "event" || b.kind === "routine" || b.kind === "gym" || !!b.date, start = Math.ceil(nowMin/5)*5, end = mins(cfg.sleep) || 1380;
    const soft = b => b.kind === "buffer" || b.kind === "free";
    const keep = p.blocks.filter(b => b.state || fixed(b) || mins(b.end) <= nowMin && !soft(b)), flow = p.blocks.filter(b => !b.state && !fixed(b) && !soft(b) && mins(b.end) > nowMin).sort((a, b) => mins(a.start)-mins(b.start)); let t = start;
    const busy = keep.filter(fixed).map(b => [mins(b.start), mins(b.end)]), placed = [];      /* blocks only move later, never earlier; buffers and free time give way first */
    for(const b of flow){ const len = Math.max(5, mins(b.end)-mins(b.start)); let s = Math.max(t, mins(b.start)); for(const [a, z] of busy) if(s < z && s+len > a) s = z;
      if(s+len > end){ keep.push(Object.assign(b, {state:"moved"})); continue; } keep.push(Object.assign(b, {start:hm(s), end:hm(s+len)})); placed.push([s, s+len]); t = s+len; }
    for(const b of p.blocks.filter(x => soft(x) && !x.state && mins(x.end) > nowMin)){ let s = Math.max(mins(b.start), start), f = mins(b.end); for(const [a, z] of placed.concat(busy)) if(s < z && f > a){ if(a <= s) s = Math.max(s, z); else f = Math.min(f, a); } if(f-s >= 10) keep.push(Object.assign(b, {start:hm(s), end:hm(f)})); }
    return savePlan(day, keep); }

  /* routines, supplements */
  const routine = (day, which) => (cfg.routines[which] || []).map((name, i) => ({key:"r"+which[0]+i, name, done:ticks.has(day+"|r"+which[0]+i)}));
  const suppsOn = day => { const wd = parseDay(day).getDay(); return (cfg.supps || []).filter(s => !s.days || !s.days.length || s.days.includes(wd)).map(s => Object.assign({}, s, {key:"s"+s.id, done:ticks.has(day+"|s"+s.id)})); };
  function suppStreak(day){ const list = cfg.supps || []; if(!list.length) return {streak:0, week:0}; let streak = 0, missed = 0;
    for(let i = 0; i < 400; i++){ const d = addDays(day, -i), due = suppsOn(d); if(!due.length) continue; const all = due.every(s => s.done); if(all){ streak++; missed = 0; } else if(i === 0) continue; else if(++missed > 1) break; }
    let week = 0, wdue = 0; for(let i = 0; i < 7; i++){ const due = suppsOn(addDays(day, -i)); wdue += due.length; week += due.filter(s => s.done).length; } return {streak, week:wdue ? Math.round(100*week/wdue) : 0}; }
  function tick(day, key, on){ const k = day+"|"+key, was = ticks.has(k); if(was === !!on) return null; write({op:"tick", day, key, on:!!on});
    const s = /^s(\w+)$/.exec(key), sp = s && (cfg.supps || []).find(x => x.id === s[1]); if(sp && typeof sp.left === "number"){ sp.left = Math.max(0, sp.left+(on ? -1 : 1)); save(); } return {act:"tick", day, key, on:was}; }

  /* the gym log */
  const sessions = () => [...gym.values()].sort((a, b) => a.ts < b.ts ? 1 : -1);
  function exercises(){ const m = new Map(); for(const g of sessions().slice().reverse()) for(const it of g.items){ if(!it.sets) continue; const x = m.get(it.name) || {name:it.name, best:0, bestSet:null, last:null, lastDay:"", n:0};
      const top = it.sets.reduce((a, s) => e1rm(s) > e1rm(a) ? s : a, it.sets[0]); x.n++; x.last = it.sets; x.lastDay = g.day; if(e1rm(top) > x.best){ x.best = e1rm(top); x.bestSet = top; } m.set(it.name, x); } return [...m.values()].sort((a, b) => a.lastDay < b.lastDay ? 1 : -1); }
  function next(x){ if(!x || !x.last) return ""; const reps = x.last.map(s => s.reps), kg = x.last[0].kg, even = reps.every(r => r === reps[0]);
    return kg ? (even ? "next time: "+(kg+2.5)+" kg × "+reps[0]+", or "+kg+" kg × "+(reps[0]+1) : "next time: get every set to "+Math.max(...reps)+" reps at "+kg+" kg") : "next time: "+reps.map(r => r+1).join(", ")+" reps"; }
  function logGym(text, day){ const items = readGym(text); if(!items.length) throw new Error("Write it like: bench 80x8x3, squat 100x5x5, pullups 10 8 7"); const before = new Map(exercises().map(x => [x.name, x])), id = rid("g");
    write({op:"gym", id, day, items, note:""}); const lines = items.map(it => { if(!it.sets) return "• "+it.name+(it.text ? ": "+it.text : ""); const b = before.get(it.name), top = it.sets.reduce((a, s) => e1rm(s) > e1rm(a) ? s : a, it.sets[0]);
      return "• "+it.name+": "+setsText(it.sets)+(b ? "\n   last time ("+nice(b.lastDay)+"): "+setsText(b.last)+(e1rm(top) > b.best+0.01 ? "\n   New best!" : "") : "\n   first time logged"); });
    const after = new Map(exercises().map(x => [x.name, x])); return {id, text:"Workout saved:\n"+lines.join("\n")+"\n\n"+items.filter(i => i.sets).map(i => i.name+": "+next(after.get(i.name))).join("\n"), undo:{act:"gymgo", id}}; }
  const weekGym = day => { const d = parseDay(day), mon = addDays(day, -((d.getDay()+6) % 7)); return {done:new Set(sessions().filter(g => g.day >= mon && g.day <= addDays(mon, 6)).map(g => g.day)).size, plan:(cfg.gymDays || []).length}; };

  /* what one day looks like, for the page */
  function view(day){ day = parseDay(day) ? day : dk(new Date()); const p = planOf(day), ex = exercises();
    const due = o.promises.list().filter(x => x.state === "open" && x.kind === "promise" && x.due && x.due <= day).map(x => ({id:x.id, title:x.title, due:x.due, for:x.for, project:x.project}));
    return {day, today:dk(new Date()), cfg:pub(), kinds:KINDS, when:WHEN, plan:p, stats:stats(p.blocks), dates:onDay(day), upcoming:upcoming(day, 45).filter(x => x.inDays > 0).slice(0, 12), due,
      routines:{morning:routine(day, "morning"), evening:routine(day, "evening")}, supps:suppsOn(day), suppStats:suppStreak(day),
      gym:{today:sessions().filter(g => g.day === day), recent:sessions().slice(0, 12), exercises:ex.map(x => ({name:x.name, last:setsText(x.last), lastDay:x.lastDay, best:x.bestSet ? setsText([x.bestSet]) : "", n:x.n, next:next(x)})), week:weekGym(day), isDay:(cfg.gymDays || []).includes(parseDay(day).getDay())}}; }
  function month(m){ const r = /^(\d{4})-(\d{2})$/.exec(m || "") ? m : dk(new Date()).slice(0, 7), first = r+"-01", out = {}; for(let i = 0; i < 31; i++){ const d = addDays(first, i); if(d.slice(0, 7) !== r) break; const l = onDay(d); if(l.length || days.has(d) || [...gym.values()].some(g => g.day === d)) out[d] = {dates:l, planned:days.has(d), gym:[...gym.values()].some(g => g.day === d)}; }
    return {month:r, days:out, all:[...dates.values()].sort((a, b) => a.date < b.date ? -1 : 1)}; }
  const pub = () => ({wake:cfg.wake, sleep:cfg.sleep, planAt:cfg.planAt, pings:cfg.pings, gymDays:cfg.gymDays, gymAt:cfg.gymAt, gymLen:cfg.gymLen, suppTimes:cfg.suppTimes, routines:cfg.routines, supps:cfg.supps, template:cfg.template});

  /* changes from the page; each answer carries what undoes it */
  function act(b){ b = b || {}; const day = parseDay(b.day) ? b.day : dk(new Date());
    if(b.act === "plan") return savePlan(day, Array.isArray(b.blocks) ? b.blocks : []);
    if(b.act === "unplan"){ if(!days.has(day)) return null; const before = days.get(day).blocks; write({op:"day", day, clear:true}); return {act:"plan", day, blocks:before}; }
    if(b.act === "block"){ const p = planOf(day), x = p.blocks.find(y => y.id === b.id); if(!x) throw new Error("That block is gone."); x.state = ["done", "part", "skip", ""].includes(b.state) ? b.state : ""; return savePlan(day, p.blocks); }
    if(b.act === "replan"){ const n = new Date(); return replan(day, day === dk(n) ? n.getHours()*60+n.getMinutes() : mins(cfg.wake) || 420); }
    if(b.act === "tick") return tick(day, String(b.key || "").slice(0, 20), !!b.on);
    if(b.act === "parse") return {preview:readDate(b.text)};
    if(b.act === "date"){ const x = b.id && dates.get(b.id), set = {title:one(b.title, 120), date:parseDay(b.date) ? b.date : "", time:okTime(b.time) ? b.time : "", repeat:["none", "yearly", "monthly", "weekly"].includes(b.repeat) ? b.repeat : "none", kind:["birthday", "event", "personal", "work"].includes(b.kind) ? b.kind : "event", note:one(b.note, 300), noYear:!!b.noYear};
      if(!set.title) throw new Error("Give it a name."); if(!set.date) throw new Error("Give it a date."); const id = x ? x.id : rid("d"); write({op:"date", id, set}); return x ? {act:"date", id, title:x.title, date:x.date, time:x.time, repeat:x.repeat, kind:x.kind, note:x.note, noYear:x.noYear} : {act:"datego", id}; }
    if(b.act === "datego"){ const x = dates.get(b.id); if(!x) throw new Error("That date is gone."); write({op:"date", id:x.id, gone:true}); return Object.assign({act:"date"}, x); }
    if(b.act === "gym") return logGym(b.text, day).undo;
    if(b.act === "gymgo"){ const g = gym.get(b.id); if(!g) throw new Error("That workout is gone."); write({op:"gym", id:g.id, gone:true}); return {act:"gymback", g}; }
    if(b.act === "gymback"){ const g = b.g || {}; if(!g.id || !Array.isArray(g.items)) throw new Error("Nothing to bring back."); write({op:"gym", id:g.id, day:g.day, items:g.items, note:g.note || ""}); return {act:"gymgo", id:g.id}; }
    if(b.act === "cfg"){ const s = b.set || {}, before = pub();
      for(const k of ["wake", "sleep", "planAt", "gymAt"]) if(s[k] !== undefined && okTime(s[k])) cfg[k] = s[k];
      if(s.pings !== undefined) cfg.pings = !!s.pings; if(s.gymLen !== undefined) cfg.gymLen = Math.min(240, Math.max(15, s.gymLen | 0));
      if(Array.isArray(s.gymDays)) cfg.gymDays = [...new Set(s.gymDays.map(n => n | 0).filter(n => n >= 0 && n < 7))];
      if(s.suppTimes && typeof s.suppTimes === "object") for(const k of Object.keys(WHEN)) if(s.suppTimes[k] !== undefined) cfg.suppTimes[k] = okTime(s.suppTimes[k]) ? s.suppTimes[k] : "";
      if(s.routines) for(const w of ["morning", "evening"]) if(Array.isArray(s.routines[w])) cfg.routines[w] = s.routines[w].map(x => one(x, 80)).filter(Boolean).slice(0, 15);
      if(Array.isArray(s.supps)) cfg.supps = s.supps.slice(0, 40).map(x => ({id:/^[0-9a-f]{6}$/.test(x.id) ? x.id : crypto.randomBytes(3).toString("hex"), name:one(x.name, 60), amount:one(x.amount, 40), when:WHEN[x.when] ? x.when : "morning", days:Array.isArray(x.days) ? x.days.map(n => n | 0).filter(n => n >= 0 && n < 7) : [], left:x.left === "" || x.left === undefined || x.left === null ? undefined : Math.max(0, x.left | 0)})).filter(x => x.name);
      if(s.template) for(const w of ["week", "weekend"]) if(Array.isArray(s.template[w])) cfg.template[w] = tidy(s.template[w].map(x => Array.isArray(x) ? {start:x[0], end:x[1], title:x[2], kind:x[3]} : x)).map(x => [x.start, x.end, x.title, x.kind]);
      save(); return {act:"cfg", set:before}; }
    throw new Error("Unknown action."); }

  /* the phone */
  const nowMin = () => { const n = new Date(); return n.getHours()*60+n.getMinutes(); };
  const planText = (day, short) => { const p = planOf(day), n = day === dk(new Date()) ? nowMin() : -1;
    return p.blocks.filter(b => !short || (b.kind !== "buffer")).map(b => { const on = n >= mins(b.start) && n < mins(b.end); return (on ? "▶ " : b.state === "done" ? "✓ " : b.state === "part" ? "½ " : b.state === "skip" || b.state === "moved" ? "✗ " : "   ")+b.start+"–"+b.end+"  "+b.title; }).join("\n"); };
  const routineButtons = (day, which) => { const r = routine(day, which); return r.length ? r.map(x => [[(x.done ? "✓ " : "")+x.name, "l:t:"+day+":"+x.key+":"+(x.done ? 0 : 1)]]) : null; };
  const suppButtons = (day, when) => { const l = suppsOn(day).filter(s => !when || s.when === when); if(!l.length) return null; const rows = l.map(s => [[(s.done ? "✓ " : "")+s.name+(s.amount ? " · "+s.amount : ""), "l:t:"+day+":"+s.key+":"+(s.done ? 0 : 1)]]);
    if(l.some(s => !s.done)) rows.push([["All taken", "l:sa:"+day+":"+(when || "all")]]); return rows; };
  const blockButtons = (day, b) => [[["✓ Done", "l:b:"+day+":"+b.id+":done"], ["½ Partly", "l:b:"+day+":"+b.id+":part"], ["✗ Skipped", "l:b:"+day+":"+b.id+":skip"]]];
  function evening(){ const day = dk(new Date()), tom = addDays(day, 1), s = stats(planOf(day).blocks), L = [];
    L.push("Shutdown. Today: "+s.done+" of "+s.planned+" blocks done"+(s.part ? ", "+s.part+" partly" : "")+(s.skip ? ", "+s.skip+" skipped or moved" : "")+(s.open ? ", "+s.open+" not marked" : "")+".");
    const due = o.promises.list().filter(x => x.state === "open" && x.kind === "promise" && x.due && x.due <= tom); if(due.length) L.push("", "Promises due by tomorrow:", ...due.slice(0, 6).map(x => "• "+x.title));
    const soon = upcoming(tom, 8); if(soon.length) L.push("", "Coming up:", ...soon.map(x => "• "+(x.inDays === 0 ? "Tomorrow" : nice(x.on))+": "+dateLine(x)+(x.kind === "birthday" && x.inDays >= 5 ? " (gift?)" : "")));
    L.push("", "Tomorrow, "+nice(tom)+(days.has(tom) ? " (your plan)" : " (drafted from your usual day)")+":", planText(tom, true));
    return {text:L.join("\n"), buttons:[[["Use this plan", "l:ok:"+tom], ["Show my evening routine", "l:ev:"+day]]]}; }
  function morning(){ const day = dk(new Date()), L = ["Good morning. "+nice(day)+"."], ds = onDay(day); if(ds.length) L.push("", "Today:", ...ds.map(x => "• "+dateLine(x)));
    const soon = upcoming(addDays(day, 1), 7).filter(x => x.kind === "birthday"); if(soon.length) L.push("", "Birthdays this week:", ...soon.map(x => "• "+nice(x.on)+": "+dateLine(x)));
    L.push("", "Your plan:", planText(day, true)); return {text:L.join("\n"), buttons:routineButtons(day, "morning")}; }
  function command(text){ const m = /^\/(today|plan|tomorrow|replan|dates|date|gym|supps|morning|evening|shutdown)(?:@\w+)?(?![\w])\s*([\s\S]*)$/i.exec(text || ""); if(!m) return null; const c = m[1].toLowerCase(), arg = m[2].trim(), day = dk(new Date());
    if(c === "today" || c === "plan"){ const s = stats(planOf(day).blocks); return {text:"Today, "+nice(day)+" · "+s.done+" of "+s.planned+" done\n\n"+planText(day)+"\n\n/replan moves the rest of the day to start now.", buttons:(() => { const n = nowMin(), cur = planOf(day).blocks.find(b => !b.state && b.kind !== "buffer" && mins(b.start) <= n); return cur ? [[["✓ "+cur.title.slice(0, 20), "l:b:"+day+":"+cur.id+":done"], ["✗ Skipped", "l:b:"+day+":"+cur.id+":skip"]]] : null; })()}; }
    if(c === "tomorrow" || c === "shutdown") return evening();
    if(c === "replan"){ replan(day, nowMin()); return {text:"The rest of today now starts at "+hm(Math.ceil(nowMin()/5)*5)+":\n\n"+planText(day)}; }
    if(c === "date"){ if(!arg) return "Add a date like: /date Mom's birthday 14 March, or /date Dentist 23.12. 15:30"; const r = readDate(arg); if(!r.date || !r.title) return "I could not read a date in that. Try: /date Dentist 23.12. 15:30";
      act({act:"date", title:r.title, date:r.date, time:r.time, repeat:r.repeat, kind:r.kind, noYear:r.noYear}); return "Added: "+r.title+" · "+nice(r.date)+(r.time ? " "+r.time : "")+(r.repeat !== "none" ? " · every "+{yearly:"year", monthly:"month", weekly:"week"}[r.repeat] : "")+". Change it on the Calendar page."; }
    if(c === "dates"){ const l = upcoming(day, 45); return l.length ? "Next 45 days:\n"+l.map(x => "• "+nice(x.on)+": "+dateLine(x)).join("\n") : "Nothing in the next 45 days. Add one: /date Mom's birthday 14 March"; }
    if(c === "gym"){ if(!arg){ const ex = exercises().slice(0, 8); return ex.length ? "Last numbers:\n"+ex.map(x => "• "+x.name+" ("+nice(x.lastDay)+"): "+setsText(x.last)+"\n   "+next(x)).join("\n")+"\n\nLog: /gym bench 80x8x3, squat 100x5x5" : "Log a workout like: /gym bench 80x8x3, squat 100x5x5, pullups 10 8 7"; }
      try{ const r = logGym(arg, day); return {text:r.text, buttons:[[["Undo", "l:gu:"+r.id]]]}; }catch(e){ return e.message; } }
    if(c === "supps"){ const b = suppButtons(day); return b ? {text:"Supplements today. Tap what you took:", buttons:b} : "No supplements on your list yet. Add them on the Health page."; }
    if(c === "morning" || c === "evening") return {text:(c === "morning" ? "Morning" : "Evening")+" routine:", buttons:routineButtons(day, c)};
    return null; }
  function button(data){ const m = /^l:(b|t|sa|ok|ev|gu):([\w-]+)(?::([\w]+))?(?::(\w+))?$/.exec(data || ""); if(!m) return null; const [, k, a, b, c] = m;
    if(k === "b"){ try{ act({act:"block", day:a, id:b, state:c}); }catch(e){ return e.message; } const s = stats(planOf(a).blocks); return "Marked "+({done:"done", part:"partly done", skip:"skipped"}[c] || "")+". Today: "+s.done+" of "+s.planned+" done."; }
    if(k === "t"){ tick(a, b, c === "1"); const sp = /^s/.test(b), which = /^rm/.test(b) ? "morning" : "evening"; return {text:sp ? "Supplements:" : (which === "morning" ? "Morning" : "Evening")+" routine:", buttons:sp ? suppButtons(a, (suppsOn(a).find(s => s.key === b) || {}).when) : routineButtons(a, which)}; }
    if(k === "sa"){ for(const s of suppsOn(a).filter(s => b === "all" || s.when === b)) tick(a, s.key, true); const st = suppStreak(a); return "All taken. "+(st.streak > 1 ? st.streak+" days in a row." : ""); }
    if(k === "ok"){ if(!days.has(a)) savePlan(a, planOf(a).blocks); return "Tomorrow's plan is set. You can still change it on the Today page."; }
    if(k === "ev") return {text:"Evening routine:", buttons:routineButtons(a, "evening")};
    if(k === "gu"){ try{ act({act:"gymgo", id:a}); return "Workout removed."; }catch(e){ return e.message; } }
    return null; }

  /* reminders, checked every half minute; each one is sent once */
  function once(key){ const d = dk(new Date()); if(sent[key] === d) return false; sent[key] = d; for(const k of Object.keys(sent)) if(sent[k] < addDays(d, -3)) delete sent[k]; save(); return true; }
  async function check(){ if(!o.notify) return; const n = nowMin(), day = dk(new Date()), at = t => okTime(t) && n >= mins(t) && n < mins(t)+10;
    if(at(cfg.wake) && once("morning")){ if(!days.has(day)) savePlan(day, planOf(day).blocks); const r = morning(); await o.notify(r.text, r.buttons); const sb = suppButtons(day, "morning"); if(sb) await o.notify("Morning supplements:", sb); }
    if(at(cfg.planAt) && once("evening")){ const r = evening(); await o.notify(r.text, r.buttons); }
    for(const w of ["midday", "evening", "night"]) if(at(cfg.suppTimes[w]) && once("supp-"+w)){ const sb = suppButtons(day, w); if(sb && suppsOn(day).some(s => s.when === w && !s.done)) await o.notify(WHEN[w]+" supplements:", sb); }
    for(const x of onDay(day)) if(x.time && n >= mins(x.time)-60 && n < mins(x.time)-50 && once("date-"+x.id)) await o.notify("In an hour, at "+x.time+": "+x.title);
    if(cfg.pings && days.has(day)){ const bl = planOf(day).blocks; for(let i = 0; i < bl.length; i++){ const b = bl[i]; if(b.kind === "buffer" || b.state || !(n >= mins(b.start) && n < mins(b.start)+5) || !once("block-"+b.id)) continue;
        const prev = bl.slice(0, i).reverse().find(x => x.kind !== "buffer" && x.kind !== "free" && !x.state && mins(x.end) <= mins(b.start));
        await o.notify("Now: "+b.title+" until "+b.end+"."+(b.kind === "gym" ? "\n"+(exercises().slice(0, 4).map(x => x.name+": "+next(x)).join("\n") || "") : "")+(prev ? "\nHow did "+prev.title+" go?" : ""), prev ? blockButtons(day, prev) : (b.kind === "gym" && suppButtons(day, "workout")) || null); } } }

  return {apply, view, month, act, command, button, readDate, readGym, start(){ setInterval(() => { check().catch(e => console.error("  Life reminders:", e.message)); }, 30000); setTimeout(() => check().catch(() => {}), 5000); },
    briefLines(){ const day = dk(new Date()), ds = onDay(day), soon = upcoming(addDays(day, 1), 7).filter(x => x.kind === "birthday"), L = []; if(ds.length) L.push("Today: "+ds.map(dateLine).join(", ")); if(soon.length) L.push("Birthdays soon: "+soon.map(x => x.title+" "+nice(x.on)).join(", ")); return L; },
    menu:[["today", "Today's plan, block by block"], ["tomorrow", "Plan tomorrow (and shut down today)"], ["replan", "Move the rest of today to start now"], ["date", "Add a date: /date Mom's birthday 14 March"], ["dates", "What's coming up"], ["gym", "Log a workout: /gym bench 80x8x3"], ["supps", "Tick off supplements"], ["morning", "Morning routine"], ["evening", "Evening routine"]]};
};
module.exports.readDate = readDate;
module.exports.readGym = readGym;
