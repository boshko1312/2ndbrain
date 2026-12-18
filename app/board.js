"use strict";
/* The Boardroom: every project, chat and bot on one screen, judged by plain rules. No model calls.
   It only reads project folders. Git runs with commands that never write, and with optional locks off,
   so even "git status" leaves the folder's index alone. */
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const DAY = 864e5, MIN = 60000;

module.exports = function board({base, folders, dirOf, chats, bots, prefs, snoozedUntil, started, promises}){
  const git = (dir, a) => new Promise(ok => { let out = "", c; try{ c = spawn("git", a, {cwd:dir, windowsHide:true, env:Object.assign({}, process.env, {GIT_OPTIONAL_LOCKS:"0", GIT_TERMINAL_PROMPT:"0"})}); }catch(e){ return ok({code:-1, out:""}); }
    const t = setTimeout(() => { try{ c.kill(); }catch(e){} }, 20000); c.stdout.on("data", d => out += d); c.stderr.on("data", () => {}); c.on("error", () => { clearTimeout(t); ok({code:-1, out:""}); }); c.on("close", code => { clearTimeout(t); ok({code, out:out.trim()}); }); });
  const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate()-(d.getDay()+6)%7); return d.getTime(); };
  const dayOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const days = t => Math.max(0, Math.floor((Date.now()-t)/DAY));
  const first = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n-1)+"…" : t; };
  const when = t => { if(!t) return "never"; const d = days(dayOf(t)), n = Math.round((dayOf(Date.now())-dayOf(t))/DAY); return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 7 ? new Date(t).toLocaleDateString("en-GB", {weekday:"long"}) : d+" d ago"; };
  const ago = t => { const m = Math.max(0, Math.round((Date.now()-t)/MIN)); return m < 60 ? m+" min" : m < 48*60 ? Math.round(m/60)+" h" : Math.round(m/1440)+" d"; };
  const same = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();

  /* ---- what each project folder says, refreshed every 10 minutes, one folder at a time */
  let facts = new Map(), factsAt = 0, busy = false;
  async function factsOf(dir){ const f = {exists:false, git:false, remote:false, dirty:0, dirtyDays:0, commits:[], last:0, born:0, touched:0};
    let s; try{ s = fs.statSync(dir); }catch(e){ return f; } if(!s.isDirectory()) return f; f.exists = true; f.born = s.birthtimeMs || s.ctimeMs;
    try{ for(const n of fs.readdirSync(dir).slice(0, 400)){ if(n === ".git") continue; try{ const m = fs.statSync(path.join(dir, n)).mtimeMs; if(m > f.touched) f.touched = m; }catch(e){} } }catch(e){}
    if((await git(dir, ["rev-parse", "--is-inside-work-tree"])).out !== "true") return f; f.git = true;
    f.remote = !!(await git(dir, ["remote"])).out;
    const st = (await git(dir, ["status", "--porcelain"])).out; if(st){ const files = st.split("\n"); f.dirty = files.length; let oldest = Date.now();
      for(const l of files.slice(0, 40)){ const p = l.slice(3).replace(/^"|"$/g, "").split(" -> ").pop(); try{ const m = fs.statSync(path.join(dir, p)).mtimeMs; if(m < oldest) oldest = m; }catch(e){} } f.dirtyDays = days(oldest); }
    const since = new Date(monday()-7*DAY).toISOString(), log = (await git(dir, ["log", "--since="+since, "--format=%ct", "-n", "500"])).out; f.commits = log ? log.split("\n").map(x => +x*1000).filter(Boolean) : [];
    const last = +(await git(dir, ["log", "-1", "--format=%ct"])).out; f.last = last ? last*1000 : 0;
    const firstC = (await git(dir, ["log", "--max-parents=0", "--format=%ct", "-n", "1"])).out; if(+firstC) f.born = Math.min(f.born || Infinity, +firstC*1000);
    return f; }
  function names(){ const set = new Map(); for(const n of folders()) set.set(n.toLowerCase(), n); for(const n of bots.board().on) if(!set.has(n.toLowerCase())) set.set(n.toLowerCase(), n); return [...set.values()]; }
  async function refresh(){ if(busy) return; busy = true; try{ const next = new Map(); for(const n of names()) next.set(n, await factsOf(dirOf(n))); facts = next; factsAt = Date.now(); } finally { busy = false; } }

  /* ---- the screen */
  function view(){ const now = Date.now(), mon = monday(), prev = mon-7*DAY, S = chats.sessions(), B = bots.board(), P = names();
    const inWeek = (w, a, b) => Object.entries(w || {}).reduce((n, [k, v]) => +k >= a && +k < b ? n+v : n, 0);
    const working = S.filter(s => now-s.mtime < 3*MIN), stalled = S.filter(s => now-s.mtime >= 3*MIN && now-s.mtime < 30*MIN && (s.lastType === "tool" || s.lastType === "you"));
    const floor = working.map(s => ({kind:"chat", id:s.id, project:s.project, what:first(s.title, 90), min:Math.max(1, Math.round((now-(s.lastYou || s.mtime))/MIN)), reopen:s.reopen || ""}))
      .concat(stalled.map(s => ({kind:"chat", id:s.id, project:s.project, what:first(s.title, 90), min:Math.max(1, Math.round((now-(s.lastYou || s.mtime))/MIN)), quiet:Math.round((now-s.mtime)/MIN), reopen:s.reopen || ""})))
      .concat(B.running ? [{kind:"bot", id:B.running.id, project:B.running.project, what:first(B.running.task, 90), min:Math.max(1, Math.round((now-B.running.started)/MIN))}] : []);
    const live = new Set(floor.map(f => f.id));
    const cut = s => !live.has(s.id) && !s.dead && !s.snoozed && (s.read ? s.state === "interrupted" : s.lastType === "tool" || s.lastRole === "you");
    const quiet = S.filter(s => cut(s) && now-s.mtime < DAY).slice(0, 3).map(s => ({id:s.id, project:s.project, what:first(s.what || s.title, 90), ago:ago(s.mtime)}));
    const off = k => (snoozedUntil(k) || 0) > now;
    const door = [];
    for(const s of S){ if(live.has(s.id) || s.dead || s.snoozed || off("c:"+s.id) || now-s.mtime < 30*MIN || now-s.last > 30*DAY) continue;
      if(cut(s)){ if(now-s.mtime >= DAY && now-s.last <= 14*DAY) door.push({key:"c:"+s.id, kind:"cut", project:s.project, q:first(s.what || "Stopped in the middle of: "+s.title, 200), since:s.last, title:first(s.title, 90), reopen:s.reopen || ""}); continue; }
      if(s.read ? s.state === "waiting on you" : s.lastRole === "claude" && s.asked) door.push({key:"c:"+s.id, kind:"ask", project:s.project, q:first(s.asked || s.what || s.title, 200), since:s.last, title:first(s.title, 90), next:s.next || "", reopen:s.reopen || ""}); }
    for(const j of B.waiting){ if(off("j:"+j.id)) continue; door.push(j.status === "needs you" ? {key:"j:"+j.id, kind:"ask", project:j.project, q:first(j.needs, 200), since:j.finished || j.created, title:first(j.task, 90), job:j.id, summary:first(j.summary, 400)} : {key:"j:"+j.id, kind:"bot", project:j.project, q:"A bot can do this: "+first(j.task, 180), since:j.created, title:first(j.task, 90), job:j.id}); }
    if(promises) door.push(...promises.door());      // promises that are late or due today, and the ones waiting for a yes or no
    door.sort((a, b) => a.since-b.since);

    const projects = P.map(name => { const f = facts.get(name) || {exists:true, git:false, commits:[], last:0, born:0, touched:0, unknown:true}, pr = prefs(name), mine = S.filter(s => same(s.project, name));
      const turns = mine.reduce((n, s) => n+inWeek(s.week, mon, Infinity), 0), turnsLast = mine.reduce((n, s) => n+inWeek(s.week, prev, mon), 0), runs = B.week[name] || 0, runsLast = B.last[name] || 0;
      const commits = f.commits.filter(t => t >= mon).length, done = mine.filter(s => s.read && s.state === "finished" && s.last >= mon).length, lands = commits+done, work = turns+runs;
      const myDoor = door.filter(d => same(d.project, name)), fail = B.failed.filter(j => same(j.project, name)).sort((a, b) => b.finished-a.finished)[0], cutOff = mine.filter(s => cut(s) && now-s.mtime < 14*DAY).sort((a, b) => b.mtime-a.mtime)[0];
      const stuckAt = Math.max(cutOff ? cutOff.mtime : 0, fail ? fail.finished : 0), after = Math.max(f.last || 0, ...mine.filter(s => s !== cutOff).map(s => s.mtime), ...B.done.filter(j => same(j.project, name)).map(j => j.finished));
      const lastAct = Math.max(f.last || 0, f.touched || 0, ...mine.map(s => s.mtime), fail ? fail.finished : 0, ...B.done.filter(j => same(j.project, name)).map(j => j.finished));
      const age = f.born ? days(f.born) : 999, staffed = mine.length || runs || runsLast || B.on.some(n => same(n, name));
      let v, why, short;
      if(pr.parked){ v = "parked"; why = "Parked. Nothing on disk was changed."; short = "parked"; }
      else if(!f.unknown && f.exists && !f.git){ v = "risk"; why = "No git, so changes can't be undone"; short = "no git"; }
      else if(!f.unknown && f.git && !f.remote){ v = "risk"; why = "No remote: the code lives only on this PC"; short = "no remote"; }
      else if(!f.unknown && f.dirty && f.dirtyDays >= 3){ v = "risk"; why = f.dirty+" uncommitted change"+(f.dirty === 1 ? "" : "s")+", the oldest "+f.dirtyDays+" days old"; short = "uncommitted "+f.dirtyDays+" d"; }
      else if(work >= 30 && !lands){ v = "burning"; why = (turns ? turns+" chat turns" : "")+(turns && runs ? " and " : "")+(runs ? runs+" bot run"+(runs === 1 ? "" : "s") : "")+" this week, nothing committed or finished"; short = work+" in, nothing landed"; }
      else if(stuckAt && after <= stuckAt){ const c = cutOff && (!fail || cutOff.mtime > fail.finished); v = "stuck"; why = c ? "Cut off mid-work "+when(cutOff.mtime)+(cutOff.title ? ": "+first(cutOff.title, 60) : "") : "A bot run failed "+when(fail.finished)+": "+first(fail.task, 60); short = c ? "cut off "+when(cutOff.mtime) : "bot failed "+when(fail.finished); }
      else if(myDoor.length){ v = "waiting"; why = "Waiting on you: "+first(myDoor[0].q, 90); short = "waiting "+ago(myDoor[0].since); }
      else if(lands){ v = "well"; why = [commits ? commits+" commit"+(commits === 1 ? "" : "s") : "", done ? done+" finished chat"+(done === 1 ? "" : "s") : ""].filter(Boolean).join(" and ")+" this week"; short = lands+" landed · last "+when(Math.max(f.last || 0, ...mine.filter(s => s.read && s.state === "finished").map(s => s.last))); }
      else if(age < 7){ v = "unknown"; why = "New folder, "+age+" day"+(age === 1 ? "" : "s")+" old"; short = "new"; }
      else if(!staffed && !f.last){ v = "unstaffed"; why = "No chat or bot has worked on it yet"; short = "no chats"; }
      else if(!lastAct || days(lastAct) >= 7){ v = "idle"; why = lastAct ? "Nothing for "+days(lastAct)+" days" : "Nothing yet"; short = lastAct ? days(lastAct)+" d" : "never"; }
      else { v = "unknown"; why = work ? work+" turns and runs this week, nothing landed yet" : "Some activity, too little to judge"; short = work ? work+" turns" : "quiet"; }
      return {name, v, why, short, turns, turnsLast, runs, runsLast, commits, done, lands, work, focus:!!pr.focus, parked:!!pr.parked, runsDay:typeof pr.runs === "number" ? pr.runs : null, last:f.last || 0, lastLabel:when(f.last), lastAct, git:f.git, remote:f.remote, dirty:f.dirty || 0, door:myDoor.length, chats:mine.length, checked:!f.unknown}; });

    const all = S.reduce((n, s) => n+inWeek(s.week, mon, Infinity), 0), allLast = S.reduce((n, s) => n+inWeek(s.week, prev, mon), 0);
    const commitsAll = [...facts.values()].flatMap(f => f.commits), finished = S.filter(s => s.read && s.state === "finished");
    const per = k => commitsAll.filter(t => t >= k && t < k+DAY).length+finished.filter(s => s.last >= k && s.last < k+DAY).length;
    const daysList = [0, 1, 2, 3, 4, 5, 6].map(i => { const k = mon+i*DAY; return {day:new Date(k).toLocaleDateString("en-GB", {weekday:"short"}), landed:k > now ? null : per(k), today:k === dayOf(now)}; });
    const runsWeek = Object.values(B.week).reduce((a, b) => a+b, 0), runsPrev = Object.values(B.last).reduce((a, b) => a+b, 0);
    const chatsWeek = S.filter(s => inWeek(s.week, mon, Infinity) > 0).length, chatsPrev = S.filter(s => inWeek(s.week, prev, mon) > 0).length;
    const nextHour = B.hour, next = new Date(); next.setHours(nextHour, 0, 0, 0); if(next.getTime() <= now) next.setTime(next.getTime()+DAY);
    return {at:now, factsAt, started, floor, quiet, door,
      week:{turns:all, turnsLast:allLast, landed:projects.reduce((n, p) => n+p.lands, 0), landedLast:commitsAll.filter(t => t >= prev && t < mon).length+finished.filter(s => s.last >= prev && s.last < mon).length, commits:projects.reduce((n, p) => n+p.commits, 0), done:projects.reduce((n, p) => n+p.done, 0), chats:chatsWeek, chatsLast:chatsPrev, runs:runsWeek, runsLast:runsPrev, cap:B.cap*7, capDay:B.cap, ranToday:B.ranToday, paused:B.paused, promises:promises ? promises.metric().all : null},
      days:daysList, next:{at:next.getTime(), label:String(nextHour).padStart(2, "0")+":00", projects:B.on.slice().sort((a, b) => (prefs(b).focus ? 1 : 0)-(prefs(a).focus ? 1 : 0)).slice(0, 4)},
      projects, base}; }

  /* ---- the phone: the top of the screen as text */
  function text(){ const b = view(), act = b.projects.filter(p => !p.parked), n = v => act.filter(p => p.v === v);
    const L = ["Boardroom · "+new Date().toLocaleDateString("en-GB", {weekday:"short", day:"numeric", month:"short"}), ""];
    L.push(b.floor.length ? "Working now: "+b.floor.length : "Nothing working right now."); b.floor.slice(0, 5).forEach(f => L.push("  · "+(f.project || "?")+" · "+(f.kind === "bot" ? "bot · " : "")+f.what+" · "+f.min+" min"+(f.quiet ? " · no output "+f.quiet+" min" : "")));
    if(b.door.length){ L.push("", "Waiting on you: "+b.door.length+", oldest first"); b.door.slice(0, 5).forEach(d => L.push("  · "+ago(d.since)+" · "+(d.project || "?")+" · "+d.q)); }
    L.push("", "This week: "+b.week.turns+" chat turns (last week "+b.week.turnsLast+"), "+b.week.landed+" landed, "+b.week.runs+" of "+b.week.cap+" bot runs");
    for(const [v, w] of [["burning", "Burning"], ["stuck", "Stuck"], ["risk", "At risk"]]) if(n(v).length){ L.push("", w+": "+n(v).length); n(v).slice(0, 4).forEach(p => L.push("  · "+p.name+": "+p.why)); }
    L.push("", ["well", "unknown", "unstaffed", "idle"].map(v => n(v).length+" "+{well:"doing well", unknown:"too new", unstaffed:"no one on it", idle:"idle"}[v]).join(" · ")+(b.projects.some(p => p.parked) ? " · "+b.projects.filter(p => p.parked).length+" parked" : ""));
    return L.join("\n"); }

  /* the daily brief: only the projects that need a look, in a few lines */
  function briefLines(){ let b; try{ b = view(); }catch(e){ return []; } const act = b.projects.filter(p => !p.parked), L = [];
    for(const [v, w] of [["burning", "Burning"], ["stuck", "Stuck"], ["risk", "At risk"]]){ const ps = act.filter(p => p.v === v); if(ps.length) L.push("  · "+w+": "+ps.slice(0, 4).map(p => p.name+" ("+p.short+")").join(", ")+(ps.length > 4 ? " and "+(ps.length-4)+" more" : "")); }
    return L.length ? ["", "Boardroom: "+act.filter(p => p.v === "well").length+" doing well this week"].concat(L, ["  /board shows the rest."]) : []; }
  return { view, text, briefLines, refresh, start(){ setTimeout(refresh, 3000); setInterval(refresh, 10*MIN); } };
};
