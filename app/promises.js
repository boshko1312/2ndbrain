"use strict";
/* Promises: anything the owner has decided to do, whoever it is for (a person, a role, work, or themself).
   One kind of commitment. Undecided things are ideas. Each promise is pulled out of an entry and keeps the
   sentence it came from. Every change is a "promise" event in the log, and every change answers with what undoes it.
   Rules, all from the owner's own rulings:
     - Kept means Done by the due date, or within 7 days when no date was said.
     - Moved once is neither kept nor missed. Moved twice is missed. A snooze never moves the due date;
       only a picked date beyond the due date counts as a move.
     - The week's count puts promises to other people first; promises to "me" and "work" are a second line.
     - Nags come once a day at most, in the daily brief, and stop on a bad day. */
const DAY = 864e5;
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], m[2]-1, +m[3]) : null; };
const endOf = s => { const d = parse(s); return d ? d.getTime()+DAY-1 : 0; };
const startOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const monday = t => { const d = new Date(startOf(t)); d.setDate(d.getDate()-(d.getDay()+6)%7); return d.getTime(); };
const at = (dayT, h) => { const d = new Date(dayT); d.setHours(h, 0, 0, 0); return d.getTime(); };
const WD = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const NUM = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, ten:10};
/* "Mon 16 Nov": the one date format, shown with how far away it is */
const show = s => { const d = parse(s); if(!d) return ""; const n = Math.round((d.getTime()-startOf(Date.now()))/DAY), w = d.toLocaleDateString("en-GB", {weekday:"short"})+" "+d.getDate()+" "+d.toLocaleDateString("en-GB", {month:"short"});
  return w+(n === 0 ? ", today" : n === 1 ? ", tomorrow" : n === -1 ? ", yesterday" : n < 0 ? ", "+(-n)+" days ago" : n < 14 ? ", in "+n+" days" : ""); };

/* ---- reading a sentence, with rules only */
function dueOf(t, now){ const s = " "+t.toLowerCase()+" ", today = startOf(now || Date.now()), plus = n => ymd(new Date(today+n*DAY+3600e3*2));
  let m;
  if(/\bday after tomorrow\b/.test(s)) return plus(2);
  if(/\b(today|tonight|this evening|this afternoon|asap|right now)\b/.test(s)) return plus(0);
  if(/\btomorrow\b/.test(s)) return plus(1);
  if(/\byesterday\b/.test(s)) return plus(-1);
  if((m = /\bin (\d{1,2}|a|an|one|two|three|four|five|six|seven|ten) (day|days|week|weeks)\b/.exec(s))){ const n = NUM[m[1]] || +m[1]; return plus(/week/.test(m[2]) ? n*7 : n); }
  if(/\bnext week\b/.test(s)){ const d = new Date(monday(now || Date.now())+7*DAY+3600e3*2); return ymd(d); }
  if(/\b(end of (the )?week|this week)\b/.test(s)){ const f = monday(now || Date.now())+4*DAY; return ymd(new Date(Math.max(f, today)+3600e3*2)); }
  if(/\bend of (the )?month\b/.test(s)){ const d = new Date(today); return ymd(new Date(d.getFullYear(), d.getMonth()+1, 0)); }
  if((m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(s)) && parse(m[0])) return m[0];
  const year = (mo, da) => { const d = new Date(new Date(today).getFullYear(), mo, da); if(d.getTime() < today-60*DAY) d.setFullYear(d.getFullYear()+1); return d.getMonth() === mo ? ymd(d) : ""; };
  if((m = /\b(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/.exec(s))) return year(MON.indexOf(m[2].slice(0, 3)), +m[1]);
  if((m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b/.exec(s))) return year(MON.indexOf(m[1].slice(0, 3)), +m[2]);
  if((m = /\b(next |this |on |by |until |before )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues|tue|wed|thurs|thur|thu|fri|sat|sun)\b/.exec(s))){ const k = WD.findIndex(w => w.startsWith(m[2].slice(0, 3))), cur = new Date(today).getDay(); let n = (k-cur+7)%7; if(m[1] === "next " && n === 0) n = 7; return plus(n); }
  if((m = /(?:^|\s)(?:by |on |until |before )?(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=[\s,.;!?]|$)(?!\s*(?:am|pm|h\b|hours|min))/.exec(s)) && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) return year(+m[2]-1, +m[1]);
  return ""; }

const ROLE = /\b(?:my |our |the )?(boss|manager|client|clients|customer|team|wife|husband|girlfriend|boyfriend|partner|mom|mum|dad|mother|father|brother|sister|son|daughter|landlord|accountant|lawyer|doctor|neighbou?r|friend)\b/i;
const NOTNAME = new Set(["I", "I'll", "I'm", "I'd", "The", "A", "An", "This", "That", "It", "We", "You", "He", "She", "They", "My", "Our", "Me", "Ok", "Okay", "Todo", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "English", "Claude", "Grok", "Telegram", "Google", "Github", "GitHub", "Windows", "Second", "Brain"]);
function whoFor(t){ let m; t = String(t || "").replace(/^\s*\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase());      // "Send Petar…": the verb at the start is not a name
  if((m = /\b(?:told|promised|owe|tell|call|text|email|e-mail|message|ask|send|sent|pay|meet|remind|help|give|show|reply to|write to|get back to|for|to|with)\s+([A-Z][\p{L}'-]+(?:\s[A-Z][\p{L}'-]+)?)/u.exec(t))){ const n = m[1].split(" ").filter(w => !NOTNAME.has(w)).join(" "); if(n && !NOTNAME.has(m[1].split(" ")[0])) return n; }
  if((m = ROLE.exec(t))) return ("my "+m[1].toLowerCase()).replace(/^my (clients|customer)$/, "my client");
  if(/\b(work|office|invoice|meeting|deadline|shop|store|customers?|order|shipment|payroll|report)\b/i.test(t)) return "work";
  return "me"; }

const STRONG = /^(?:(?:ok(?:ay)?|so|and|also|then|right),?\s+)*(?:i(?:'ll| will| am going to|'m going to| have to| need to| must| gotta| got to| promised(?: to)?| owe)|i'?ve got to|todo\b|to-?do\s*:|remember to|don'?t forget(?: to)?|must|need to|have to|gotta|reminder\s*:)/i;
const TOLD = /\bi (?:told|promised) ([A-Z][\p{L}'-]+|him|her|them|my \w+) (?:i'?d|i would|i will|i'll|to|that i)\b/iu;
const SOFT = /^(?:(?:ok(?:ay)?|so|and|also|then|hmm),?\s+)*(?:i (?:should|could|might|ought to|want to|would like to|'d like to|wanna|plan to|hope to)|maybe i\b|i guess i)/i;
const IDEA = /^(?:(?:ok(?:ay)?|so|and|also),?\s+)*(?:idea\b\s*:?|what if\b|try\b|maybe\b|could\b|how about\b|wouldn'?t it be)/i;
const WATCH = /\b(?:stay on top of|keep an eye on|keep track of|keep up with|check in on|every (?:day|morning|evening|week|month|monday|friday))\b/i;
const PAST = /^(?:(?:ok(?:ay)?|so),?\s+)*(?:i (?:did|finished|sent|called|already|have done|'ve done|fixed|paid|wrote)|done\b|finished\b)/i;
const LEAD = /^(?:(?:ok(?:ay)?|so|and|also|then|right|hmm),?\s+)*(?:i(?:'ll| will| am going to|'m going to| have to| need to| must| gotta| got to| should(?: really)?| could| might| ought to| want to| would like to|'d like to| plan to| hope to| promised(?: to)?)|i'?ve got to|maybe i (?:should|could)|maybe|todo\s*:?|to-?do\s*:?|remember to|don'?t forget(?: to)?|need to|have to|must|gotta|reminder\s*:|idea\s*:?)\s+/i;
const title = t => { let s = t.replace(/^(?:(?:ok(?:ay)?|so|and|also|then|right|hmm|plus),?\s+)+/i, "").replace(/^.*?\bi (?:told|promised) (?:[A-Z][\p{L}'-]+|him|her|them|my \w+) (?:i'?d|i would|i will|i'll|to|that i(?:'d| would| will|'ll)?)\s+/iu, "").replace(LEAD, "").replace(/^(?:to|that)\s+/i, "").replace(/\s+/g, " ").replace(/[\s.,;:!]+$/, "").trim(); if(!s) s = t.trim(); s = s.charAt(0).toUpperCase()+s.slice(1); return s.length > 100 ? s.slice(0, 99)+"…" : s; };
const sentences = text => String(text || "").split(/\n+/).flatMap(l => l.split(/(?<=[.!?])\s+(?=[A-Z])/)).flatMap(s => s.split(/[,;]?\s+(?:and|but|then|plus)\s+(?:also\s+)?(?=i(?:'ll| will| need to| have to| must| promised| should)\b)/i)).map(s => s.replace(/^[\s\-*•·\d.)\]]+(?=\S)/, "").trim()).filter(s => s.length >= 4 && s.length <= 400);
/* the rules' reading of one entry: [{kind, title, for, due, quote, unsure}] */
function read(text, type, now){ const out = [];
  for(const s of sentences(text)){ if(PAST.test(s)) continue; let kind = "", unsure = false;
    if(WATCH.test(s)) kind = "watch";
    else if(STRONG.test(s) || TOLD.test(s)) kind = "promise";
    else if(IDEA.test(s)){ kind = "idea"; unsure = !/^idea\b/i.test(s); }
    else if(SOFT.test(s)){ kind = "promise"; unsure = true; }
    if(!kind) continue; const t = TOLD.exec(s);
    out.push({kind, title:title(s), for:t && /^[A-Z]/.test(t[1]) ? t[1] : t && /^my /i.test(t[1]) ? t[1].toLowerCase() : whoFor(s), due:kind === "idea" ? "" : dueOf(s, now), quote:s.slice(0, 300), unsure}); }
  if(!out.length && type === "todo"){ const s = sentences(text)[0] || String(text || "").trim().split("\n")[0]; if(s) out.push({kind:"promise", title:title(s), for:whoFor(s), due:dueOf(String(text), now), quote:s.slice(0, 300), unsure:false, whole:true}); }
  return out.slice(0, 12); }
/* words that make it worth asking Claude to read an entry for promises */
const CUES = /\b(i'll|i will|i'm going to|i am going to|i have to|i need to|i must|i promised|i owe|i told|need to|have to|remember to|don'?t forget|todo|to do|to-do|by (?:mon|tue|wed|thu|fri|sat|sun|tomorrow|tonight|today|next|the end)|deadline|due|i should|stay on top of|keep an eye on|idea)\b/i;

module.exports = function promises({append, entries, notify, markDone, questions}){
  const items = new Map(), fixes = [];
  let seq = 0, badDay = "";
  const pub = p => { const eff = p.due ? endOf(p.due) : p.created+7*DAY, now = Date.now(), o = outcome(p);
    return {id:p.id, entry:p.entry, project:p.project || "", title:p.title, kind:p.kind, state:p.state, for:p.for, others:p.for !== "me" && p.for !== "work", due:p.due || "", dueText:show(p.due), moves:p.moves || 0, snooze:p.snooze > now ? p.snooze : 0, quote:p.quote || "", by:p.by, created:p.created, doneAt:p.doneAt || 0, late:p.state === "open" && p.kind === "promise" && now > eff, outcome:o ? o.r : "", watch:p.kind === "watch" ? {quiet:p.quietDays || 14, since:p.lookedAt || p.created, flagged:now-(p.lookedAt || p.created) > (p.quietDays || 14)*DAY, flagsIn:Math.max(0, Math.ceil(((p.lookedAt || p.created)+(p.quietDays || 14)*DAY-now)/DAY))} : null}; };
  function outcome(p){ if(p.kind !== "promise" || !["open", "done"].includes(p.state)) return null; const eff = p.due ? endOf(p.due) : p.created+7*DAY;
    if((p.moves || 0) >= 2) return {r:"missed", at:p.movedAt || eff}; if((p.moves || 0) === 1 && p.state === "done") return {r:"none", at:p.doneAt};
    if(p.state === "done") return p.doneAt <= eff ? {r:"kept", at:p.doneAt} : {r:"missed", at:eff};
    return Date.now() > eff ? {r:"missed", at:eff} : {r:"open"}; }

  /* ---- the log */
  function apply(ev){ if(ev.op === "badday"){ badDay = ev.day || ""; return; } if(ev.op !== "promise") return; let p = items.get(ev.id);
    if(!p){ p = {id:ev.id, created:Date.parse(ev.ts) || Date.now(), moves:0, state:"open", kind:"promise", for:"me", due:"", snooze:0}; items.set(ev.id, p); const n = parseInt(String(ev.id).slice(1), 36); if(n > seq) seq = n; }
    const s = ev.set || {};
    if(ev.by === "you") for(const k of ["state", "kind", "for"]) if(s[k] !== undefined && s[k] !== p[k] && p.quote){ fixes.push({quote:p.quote, k, from:p[k], to:s[k], title:p.title}); if(fixes.length > 40) fixes.shift(); }
    Object.assign(p, s); if(ev.by && !p.by) p.by = ev.by; }
  const write = (id, set, by) => append({op:"promise", id, ts:new Date().toISOString(), set, by});
  const newId = () => "p"+(++seq).toString(36);

  /* ---- making promises out of an entry */
  function make(e, list, by){ const have = [...items.values()].filter(p => p.entry === e.id), made = [];
    for(const it of list){ if(!it || typeof it.title !== "string" || !it.title.trim()) continue; const kind = ["promise", "idea", "watch"].includes(it.kind) ? it.kind : it.kind === "task" || it.kind === "recurring" ? (it.kind === "recurring" ? "watch" : "promise") : "";
      if(!kind) continue; const quote = String(it.quote || "").slice(0, 300), t = String(it.title).replace(/\s+/g, " ").trim().slice(0, 120);
      if(have.concat(made).some(p => (quote && p.quote === quote) || p.title.toLowerCase() === t.toLowerCase())) continue;
      const due = typeof it.due === "string" && parse(it.due) ? it.due : "", fr = String(it.for || "").replace(/\s+/g, " ").trim().slice(0, 40) || "me", id = newId();
      const set = {entry:e.id, project:e.project || "", title:t, kind, state:it.unsure ? "triage" : kind === "idea" ? "idea" : "open", for:/^(me|myself|self|i)$/i.test(fr) ? "me" : /^work$/i.test(fr) ? "work" : fr, due, firstDue:due, quote, whole:!!it.whole};
      write(id, set, by); made.push(items.get(id)); }
    return made.map(pub); }
  const fromEntry = (e, now) => make(e, read(e.text, e.type, now), "rules");
  const fromClaude = (e, list) => make(e, Array.isArray(list) ? list.slice(0, 12) : [], "claude");
  const wantsClaude = text => CUES.test(String(text || ""));

  /* ---- the owner's choices; each returns what undoes it */
  function act(id, what, arg){ const p = items.get(id); if(!p) throw new Error("That promise is gone."); const now = Date.now(), set = {};
    if(what === "done"){ set.state = "done"; set.doneAt = now; set.snooze = 0; }
    else if(what === "reopen"){ set.state = "open"; set.doneAt = 0; }
    else if(what === "promise"){ set.state = "open"; set.kind = p.kind === "idea" ? "promise" : p.kind; }
    else if(what === "idea"){ set.state = "idea"; set.kind = "idea"; }
    else if(what === "drop"){ set.state = "dropped"; }
    else if(what === "look"){ set.lookedAt = now; }
    else if(what === "snooze"){ const today = startOf(now); let until;
      if(arg === "tonight") until = now < at(today, 18) ? at(today, 19) : now+3*3600e3; else if(arg === "tomorrow") until = at(today+DAY+3600e3*2, 8); else if(arg === "week") until = at(monday(now)+7*DAY+3600e3*2, 8);
      else if(parse(arg)){ until = at(parse(arg).getTime(), 8); if(p.due && arg > p.due){ set.due = arg; set.moves = (p.moves || 0)+1; set.movedAt = now; } }
      else throw new Error("Snooze until when?"); set.snooze = until; }
    else if(what === "due"){ const d = String(arg || ""); if(d && !parse(d)) throw new Error("That is not a date."); set.due = d; if(p.due && d > p.due){ set.moves = (p.moves || 0)+1; set.movedAt = now; } if(!p.firstDue && d) set.firstDue = d; }
    else if(what === "for"){ const f = String(arg || "").replace(/\s+/g, " ").trim().slice(0, 40); if(!f) throw new Error("Who is it for?"); set.for = /^(me|myself)$/i.test(f) ? "me" : /^work$/i.test(f) ? "work" : f; }
    else if(what === "title"){ const t = String(arg || "").replace(/\s+/g, " ").trim().slice(0, 120); if(!t) throw new Error("A promise needs a few words."); set.title = t; }
    else if(what === "quiet"){ set.quietDays = Math.max(1, Math.min(90, Math.round(+arg) || 14)); }
    else throw new Error("Unknown action.");
    const undo = {}; for(const k of Object.keys(set)) undo[k] = p[k] === undefined ? (k === "due" || k === "firstDue" ? "" : 0) : p[k];
    write(id, set, "you"); if(what === "done" && p.whole && markDone) markDone(p.entry);
    return {id, set:undo}; }
  function undo(u){ const p = items.get(u && u.id); if(!p || !u.set || typeof u.set !== "object") throw new Error("Nothing to undo."); const set = {};
    for(const k of ["state", "kind", "for", "due", "firstDue", "moves", "movedAt", "snooze", "doneAt", "lookedAt", "title", "quietDays"]) if(k in u.set) set[k] = u.set[k];
    write(p.id, set, "undo"); return {id:p.id}; }
  function setBadDay(on){ append({op:"badday", ts:new Date().toISOString(), day:on ? ymd(new Date()) : ""}); }
  const quiet = () => badDay === ymd(new Date());

  /* ---- what is shown */
  const list = () => [...items.values()].map(pub);
  function metric(){ const mon = monday(Date.now()), end = mon+7*DAY, c = {all:{kept:0, open:0, missed:0}, others:{kept:0, open:0, missed:0}, mine:{kept:0, open:0, missed:0}};
    for(const p of items.values()){ const o = outcome(p); if(!o) continue; const side = p.for !== "me" && p.for !== "work" ? "others" : "mine";
      if(o.r === "open"){ c.all.open++; c[side].open++; } else if((o.r === "kept" || o.r === "missed") && o.at >= mon && o.at < end){ c.all[o.r]++; c[side][o.r]++; } }
    return c; }
  /* sorted the way the owner reads it: late, today, soon, no date; promises to others first within each */
  function open(){ const now = Date.now(), rank = p => p.late ? 0 : p.due && endOf(p.due) <= startOf(now)+DAY ? 1 : p.due ? 2 : 3;
    return list().filter(p => p.state === "open" && !p.snooze).sort((a, b) => rank(a)-rank(b) || (b.others-a.others) || (a.due || "9").localeCompare(b.due || "9") || a.created-b.created); }
  const triage = () => list().filter(p => p.state === "triage").sort((a, b) => a.created-b.created);
  const line = c => c.kept+" kept · "+c.open+" open · "+c.missed+" missed";
  function briefLines(){ const c = metric(), L = ["Promises this week: "+line(c.all)]; if(c.others.kept+c.others.open+c.others.missed) L.push("  To others: "+line(c.others)+" · to me and work: "+line(c.mine));
    if(quiet()){ L.push("  A bad day: nothing else about promises today."); return L; }
    const mon = monday(Date.now()), missed = list().filter(p => p.outcome === "missed" && p.state === "open").sort((a, b) => b.others-a.others), today = open().filter(p => p.due === ymd(new Date())), soon = open().filter(p => !p.late && p.due && p.due !== ymd(new Date()) && endOf(p.due) < Date.now()+3*DAY);
    if(missed.length){ L.push("  Missed and still open"+(missed.some(p => p.others) ? ", people first" : "")+":"); missed.slice(0, 5).forEach(p => L.push("   · "+p.title+(p.others ? " (for "+p.for+")" : "")+(p.due ? ", was due "+show(p.due).split(",")[0] : ""))); }
    if(today.length){ L.push("  Due today:"); today.slice(0, 6).forEach(p => L.push("   · "+p.title+(p.others ? " (for "+p.for+")" : ""))); }
    if(soon.length) L.push("  Coming up: "+soon.slice(0, 4).map(p => p.title+" ("+show(p.due).split(",")[0]+")").join("; "));
    const t = triage(); if(t.length) L.push("  Needs your call: "+t.length+". /promises shows them.");
    const w = list().filter(p => p.watch && p.watch.flagged && p.state === "open"); if(w.length) L.push("  Keep an eye on: "+w.map(p => p.title+" ("+Math.floor((Date.now()-p.watch.since)/DAY)+" days quiet)").join("; "));
    if(L.length === 1 && !c.all.open) L.push("  Nothing promised yet this week.");
    return L; }
  /* the Boardroom's door: what is late or due today, people first */
  function door(){ if(quiet()) return []; const now = Date.now();
    return open().filter(p => p.kind === "promise" && (p.late || p.due === ymd(new Date()))).map(p => ({key:"p:"+p.id, kind:"promise", project:p.project, label:p.project || (p.others ? "For "+p.for : "For you"), q:(p.late ? "Missed: " : "Due today: ")+p.title+(p.others ? " (for "+p.for+")" : ""), since:p.due ? endOf(p.due)-DAY+1 : p.created, title:p.title, promise:p.id, others:p.others}))
      .concat(triage().slice(0, 5).map(p => ({key:"p:"+p.id, kind:"triage", project:p.project, label:p.project || "Your call", q:"Promise or idea? "+p.title, since:p.created, title:p.title, promise:p.id}))).filter(d => d.since <= now); }
  /* the owner's last corrections, shown to Claude as examples so its reading improves */
  const examples = () => fixes.slice(-12).map(f => '"'+f.quote.slice(0, 160)+'" → '+(f.k === "for" ? "it is for "+f.to : f.to === "dropped" ? "not worth keeping" : f.to === "idea" ? "an idea, not a promise" : f.to === "open" ? "a promise" : f.to));

  /* ---- the phone */
  let lastList = [];
  const row = (p, k) => (k+1)+". "+p.title+(p.others ? " · for "+p.for : "")+(p.due ? " · "+show(p.due) : "")+(p.late ? " · MISSED" : "");
  function command(text){ const m = /^\/(promises|open|done|badday|goodday)(?:@\w+)?\s*([\s\S]*)$/i.exec(text || ""); if(!m) return null; const c = m[1].toLowerCase(), arg = m[2].trim();
    if(c === "badday"){ setBadDay(true); return "Got it. No promise reminders today. Tomorrow they come back. /goodday turns them on now."; }
    if(c === "goodday"){ setBadDay(false); return "Promise reminders are back on."; }
    if(c === "done"){ const p = lastList[+arg-1]; if(!p || !items.has(p.id)) return "Send /promises first, then /done with a number from that list."; act(p.id, "done"); return "Done: "+p.title; }
    const o = open(), t = triage(), c2 = metric().all; lastList = o.slice(0, 20);
    const qs = questions ? questions() : [];
    return "This week: "+line(c2)+"\n\n"+(lastList.length ? "Open:\n"+lastList.map(row).join("\n")+"\n\n/done N closes one." : "Nothing promised is open.")+(t.length ? "\n\nNeeds your call ("+t.length+"):\n"+t.slice(0, 6).map(p => "· "+p.title).join("\n")+"\nAnswer on the page, or with the buttons when they arrive." : "")+(qs.length ? "\n\nOpen questions:\n"+qs.slice(0, 6).map(q => "· "+q).join("\n") : ""); }
  function button(data){ const m = /^p:(done|snz|idea|drop|yes)(?::(\w+))?:(p[0-9a-z]{1,10})$/.exec(data || ""); if(!m) return null; const p = items.get(m[3]); if(!p) return "That one is gone.";
    try{ if(m[1] === "done"){ act(p.id, "done"); return "Done: "+p.title; } if(m[1] === "snz"){ act(p.id, "snooze", "tomorrow"); return "Hidden until tomorrow morning."+(p.due ? " Still due "+show(p.due)+"." : ""); }
      if(m[1] === "idea"){ act(p.id, "idea"); return "Kept as an idea: "+p.title; } if(m[1] === "drop"){ act(p.id, "drop"); return "Dropped: "+p.title; } act(p.id, "promise"); return "A promise: "+p.title+(p.due ? " · "+show(p.due) : ""); }catch(e){ return e.message; } }
  /* after a capture from the phone, say what was understood, with buttons when there is one thing to answer */
  function tell(made){ const s = summary(made); if(s && notify) notify(s.text, s.buttons); }
  function summary(made){ if(!made || !made.length) return null; const t = made.filter(p => p.state === "triage"), ps = made.filter(p => p.state === "open");
    const lines = made.map(p => (p.state === "triage" ? "❔ " : p.kind === "idea" ? "💡 " : p.kind === "watch" ? "👁 " : "🤝 ")+p.title+(p.others ? " · for "+p.for : "")+(p.due ? " · "+show(p.due) : ""));
    const one = made.length === 1 ? made[0] : null, btns = one ? (one.state === "triage" ? [["Promise", "p:yes:"+one.id], ["Idea", "p:idea:"+one.id], ["Not worth keeping", "p:drop:"+one.id]] : one.kind === "promise" ? [["Done", "p:done:"+one.id], ["Not yet", "p:snz:"+one.id], ["Idea", "p:idea:"+one.id], ["Drop", "p:drop:"+one.id]] : null) : null;
    return {text:(ps.length ? "Promises I took from that:" : "From that:")+"\n"+lines.join("\n")+(t.length && !one ? "\n\n"+t.length+" need your call. /promises" : ""), buttons:btns}; }
  /* an entry closed elsewhere (the page, /done in the old list) closes the promise that is the whole entry */
  function entryDone(id){ for(const p of items.values()) if(p.entry === id && p.whole && p.state === "open"){ write(p.id, {state:"done", doneAt:Date.now(), snooze:0}, "you"); } }

  /* the old to-do entries become promises once, so nothing open is lost */
  function migrate(){ let n = 0; const has = new Set([...items.values()].map(p => p.entry)); for(const e of entries.values()) if(e.type === "todo" && !e.done && !has.has(e.id)){ make(e, read(e.text, "todo", Date.parse(e.ts)).filter(i => i.kind === "promise").slice(0, 1).map(i => Object.assign(i, {unsure:false, whole:true})), "migrate"); n++; } return n; }
  const has = id => [...items.values()].some(p => p.entry === id);
  const forget = ids => { for(const id of ids) items.delete(id); };
  return { apply, fromEntry, fromClaude, wantsClaude, act, undo, setBadDay, quiet, list, metric, open, triage, briefLines, door, examples, command, button, tell, summary, entryDone, has, forget, migrate, show, read };
};
module.exports.read = read; module.exports.dueOf = dueOf; module.exports.whoFor = whoFor;
