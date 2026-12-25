"use strict";
/* The record, opened to the person's AI programs (Claude Code, Grok, later Codex and Gemini) through app/mcp.js.
   Each AI has its own key; the app keeps only a fingerprint of it. Every AI may search, read and add notes.
   One AI, the master, may also edit, mark done and delete. Every change an AI makes is listed with Undo, and a
   delete goes to a bin for 7 days first. Keys and the list live in <record>/ai.json, never in the repository. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");

const KINDS = {claude:"Claude Code", grok:"Grok", codex:"Codex", gemini:"Gemini", other:"Other"};
const TYPES = ["note", "idea", "thought", "todo", "question", "decision"];
const BIN_DAYS = 7, CAP = 20000;
const S = (desc, props, req) => ({type:"object", properties:props || {}, required:req || [], additionalProperties:false});
const TOOLS = [
  {name:"search_record", master:false, description:"Search the owner's Second Brain record (notes, ideas, to-dos, decisions, screenshots' text). Every word must match. Newest first.", inputSchema:S("", {query:{type:"string", description:"Words to look for"}, limit:{type:"integer", minimum:1, maximum:50, description:"How many to return, 10 if left out"}}, ["query"])},
  {name:"recent_entries", master:false, description:"The newest entries in the record.", inputSchema:S("", {days:{type:"integer", minimum:1, maximum:90, description:"How many days back, 7 if left out"}, limit:{type:"integer", minimum:1, maximum:100, description:"How many at most, 20 if left out"}})},
  {name:"read_entry", master:false, description:"One entry in full, by its id (from search_record or recent_entries).", inputSchema:S("", {id:{type:"string"}}, ["id"])},
  {name:"list_projects", master:false, description:"The owner's projects: how many entries each has, when it last moved, open promises.", inputSchema:S("", {})},
  {name:"open_promises", master:false, description:"What the owner promised (to someone, to work or to themself) and has not done yet, with due dates; plus open ideas.", inputSchema:S("", {})},
  {name:"add_note", master:false, description:"Add a note to the record. It is marked as added by you and sorted like any other entry. Write it for the owner, in plain words.", inputSchema:S("", {text:{type:"string", description:"The note"}, project:{type:"string", description:"Project name, if it belongs to one"}, type:{type:"string", enum:TYPES}, tags:{type:"array", items:{type:"string"}, maxItems:10}}, ["text"])},
  {name:"grok_image", master:false, description:"Make a picture (you cannot make pictures yourself; this asks Gemini, or Grok when Gemini is off). Use it whenever the owner needs an image: illustrations, icons, mock-ups, product or social images, lesson pictures. It uses the owner's Google or Grok plan, not their Claude limits, and has a daily limit. Takes about half a minute. The picture is saved in the record and sent to the owner's phone; the reply gives its file path, which you may copy into a project if the owner wants it there. The project's saved style is added by itself. To change or keep an existing picture consistent, give it as start_file.", inputSchema:S("", {prompt:{type:"string", description:"What the picture shows, in plain words"}, project:{type:"string", description:"Project name, so it is filed there and gets that project's style"}, start_file:{type:"string", description:"Optional: full path of a JPG, PNG or WebP picture (in the owner's projects folder or the record) to edit instead of starting from nothing"}}, ["prompt"])},
  {name:"grok_video", master:false, description:"Make a short video with Grok. Best: give start_file, a picture to animate, so the video keeps its look. Uses the owner's Grok plan (a small daily limit) and takes a few minutes. Saved in the record and sent to the owner's phone; the reply gives the file path.", inputSchema:S("", {prompt:{type:"string", description:"What happens in the video"}, project:{type:"string"}, start_file:{type:"string", description:"Optional: full path of a picture to animate"}}, ["prompt"])},
  {name:"gemini_look", master:false, description:"Have Gemini watch, listen to or read one file and answer a question about it: a video or screen recording (picture and sound), a sound file, a long PDF, a Word, Excel or PowerPoint file, a picture. Use it for video and sound, which you cannot take in yourself, and for very long documents. Uses the owner's Google plan, not their Claude limits. At most 45 MB. Takes up to a few minutes; the answer comes back to you and is not saved.", inputSchema:S("", {file:{type:"string", description:"Full path, in the owner's projects folder or the record's files"}, question:{type:"string", description:"What you want to know, for example: list what happens with timestamps"}}, ["file", "question"])},
  {name:"grok_research", master:false, description:"Have something researched on the web (by Gemini, or Grok when Gemini is off), or on X (x.com) with on_x (needs Grok), to hear what people are saying right now. Use it for fresh news, reactions, trends and competitors, and to save the owner's Claude limits on long web research. Takes a few minutes. The brief is filed in the record and returned to you.", inputSchema:S("", {topic:{type:"string"}, on_x:{type:"boolean", description:"Look at posts on X"}}, ["topic"])},
  {name:"edit_entry", master:true, description:"Change an entry: its text, project, area, type or tags. Leave out what stays the same. The owner can undo it.", inputSchema:S("", {id:{type:"string"}, text:{type:"string"}, project:{type:"string"}, area:{type:"string"}, type:{type:"string", enum:TYPES}, tags:{type:"array", items:{type:"string"}, maxItems:20}}, ["id"])},
  {name:"mark_done", master:true, description:"Mark an entry or a promise as done, by its id. The owner can undo it.", inputSchema:S("", {id:{type:"string"}}, ["id"])},
  {name:"delete_entry", master:true, description:"Move an entry to the bin. It is kept there for 7 days and the owner can bring it back.", inputSchema:S("", {id:{type:"string"}}, ["id"])},
  {name:"restore_entry", master:true, description:"Bring an entry back from the bin, by its id.", inputSchema:S("", {id:{type:"string"}}, ["id"])}
];
const forAI = master => TOOLS.filter(t => master || !t.master).map(t => ({name:t.name, description:t.description, inputSchema:t.inputSchema}));

module.exports = function vault(o){
  const FILE = path.join(o.root, "ai.json"), BIN = path.join(o.root, "bin");
  let st = {agents:[], acts:[], n:0}; try{ st = Object.assign(st, JSON.parse(fs.readFileSync(FILE, "utf8"))); }catch(e){}
  const save = () => { fs.writeFileSync(FILE+".tmp", JSON.stringify(st, null, 1)); fs.renameSync(FILE+".tmp", FILE); };
  const hash = k => crypto.createHash("sha256").update(String(k)).digest("hex");
  const day = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); };
  const who = key => { if(typeof key !== "string" || key.length < 20) return null; const h = hash(key); return st.agents.find(a => a.hash === h) || null; };
  const count = (a, k) => { const d = day(); a.days = a.days || {}; const x = a.days[d] = a.days[d] || {reads:0, adds:0, changes:0}; x[k]++; for(const old of Object.keys(a.days)) if(old < new Date(Date.now()-31*864e5).toISOString().slice(0, 10)) delete a.days[old]; };
  const cut = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n)+"…" : s; };
  const line1 = s => cut(String(s || "").split("\n").find(l => l.trim()) || "(no text)", 90);
  const when = ts => new Date(ts).toLocaleString("en-GB", {day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"});
  const row = e => e.id+" · "+when(e.ts)+" · "+e.type+(e.project ? " · "+e.project : "")+(e.area && e.area !== "Unsorted" ? " · "+e.area : "")+(e.done ? " · done" : "")+"\n  "+cut(e.text.replace(/\s+/g, " "), 300)+(e.files.length ? "\n  files: "+e.files.map(f => f.name).join(", ") : "");
  const listed = () => [...o.entries.values()].sort((a, b) => a.ts < b.ts ? 1 : -1);
  const log = (a, tool, id, what, undo) => { st.n++; st.acts.unshift({n:st.n, at:Date.now(), agent:a.name, tool, id, what, undo}); st.acts = st.acts.slice(0, 100); };
  const need = (v, name) => { if(typeof v !== "string" || !v.trim()) throw new Error("Give the "+name+"."); return v.trim(); };

  /* the bin: an entry's words and files are copied out before it leaves the record, and come back as they were */
  function toBin(e, by){ const dir = path.join(BIN, e.id); fs.mkdirSync(path.join(dir, "files"), {recursive:true});
    e.files.forEach((f, i) => { const from = path.join(o.root, f.file); if(fs.existsSync(from)) fs.copyFileSync(from, path.join(dir, "files", String(i))); });
    const keep = {id:e.id, ts:e.ts, type:e.type, text:e.text, project:e.project, area:e.area, tags:e.tags, files:e.files, auto:e.auto, done:e.done, via:e.via};
    fs.writeFileSync(path.join(dir, "entry.json"), JSON.stringify({entry:keep, binned:Date.now(), by})); }
  function fromBin(id){ const dir = path.join(BIN, path.basename(String(id))), f = path.join(dir, "entry.json"); if(!/^[\w-]{1,40}$/.test(String(id)) || !fs.existsSync(f)) throw new Error("That entry is not in the bin.");
    if(o.entries.has(id)) throw new Error("That entry is already back.");
    const b = JSON.parse(fs.readFileSync(f, "utf8")), e = b.entry;
    e.files.forEach((x, i) => { const to = path.resolve(o.root, x.file), src = path.join(dir, "files", String(i)); if(to.startsWith(path.join(o.root, "files")+path.sep) && fs.existsSync(src)){ fs.mkdirSync(path.dirname(to), {recursive:true}); fs.copyFileSync(src, to); } });
    o.append(Object.assign({op:"add"}, e, {restored:new Date().toISOString()})); fs.rmSync(dir, {recursive:true, force:true}); for(const x of st.acts) if(x.undo && x.undo.restore === e.id) x.undone = true; save(); return e; }
  function bin(){ let ids = []; try{ ids = fs.readdirSync(BIN); }catch(e){ return []; }
    return ids.map(id => { try{ const b = JSON.parse(fs.readFileSync(path.join(BIN, id, "entry.json"), "utf8")); return {id, title:line1(b.entry.text), by:b.by, binned:b.binned, left:Math.max(0, Math.ceil((b.binned+BIN_DAYS*864e5-Date.now())/864e5))}; }catch(e){ return null; } }).filter(Boolean).sort((a, b) => b.binned-a.binned); }
  function sweep(){ for(const b of bin()) if(Date.now()-b.binned > BIN_DAYS*864e5) fs.rmSync(path.join(BIN, b.id), {recursive:true, force:true}); }

  /* a picture or video from Gemini or Grok, for an AI program; the server checks the start picture's place and kind */
  async function media(a, kind, x){ const g = o.grok; if(!g || !g.on(kind)) throw new Error(kind === "video" ? "Videos need Grok, which is switched off in Second Brain (/grok on from the phone)." : "Pictures are switched off in Second Brain. The owner can switch Gemini or Grok on in Settings, or with /gemini on from the phone.");
    const who = g.who(kind), r = await g.media(kind, need(x.prompt, "prompt").slice(0, 2000), typeof x.project === "string" ? x.project.trim().slice(0, 120) : "", typeof x.start_file === "string" ? x.start_file : "", a.name);
    count(a, "adds"); log(a, "grok_"+kind, r.e.id, "Asked "+who+" for a "+(kind === "video" ? "video" : "picture")+": "+cut(x.prompt, 80), {remove:r.e.id}); save();
    return "Made and saved as "+r.e.id+(r.e.project ? " in "+r.e.project : "")+". The owner's phone got it too.\nFile"+(r.paths.length > 1 ? "s" : "")+": "+r.paths.join(", ")+"\nShow it to the owner or copy it where they want it; to make a matching one, pass this file as start_file."; }
  /* what each tool does */
  const run = {
    search_record(a, x){ const words = need(x.query, "words to search for").toLowerCase().split(/\s+/).filter(Boolean), n = Math.min(50, Math.max(1, x.limit | 0 || 10));
      const hay = e => (e.text+" "+e.project+" "+e.area+" "+e.type+" "+e.tags.map(t => "#"+t).join(" ")+" "+e.files.map(f => f.name).join(" ")).toLowerCase();
      const hits = listed().filter(e => words.every(w => hay(e).includes(w))); count(a, "reads");
      return hits.length ? hits.length+" found"+(hits.length > n ? ", newest "+n+" shown" : "")+":\n\n"+hits.slice(0, n).map(row).join("\n\n") : "Nothing in the record matches that."; },
    recent_entries(a, x){ const days = Math.min(90, Math.max(1, x.days | 0 || 7)), n = Math.min(100, Math.max(1, x.limit | 0 || 20)), since = new Date(Date.now()-days*864e5).toISOString();
      const list = listed().filter(e => e.ts >= since); count(a, "reads");
      return list.length ? list.length+" in the last "+days+" days"+(list.length > n ? ", newest "+n+" shown" : "")+":\n\n"+list.slice(0, n).map(row).join("\n\n") : "Nothing new in the last "+days+" days."; },
    read_entry(a, x){ const e = o.entries.get(need(x.id, "id")); if(!e) throw new Error("No entry has that id. It may have been deleted."); count(a, "reads");
      const ps = o.promises.list().filter(p => p.entry === e.id);
      return "id: "+e.id+"\nsaved: "+when(e.ts)+"\ntype: "+e.type+"\nproject: "+(e.project || "none")+"\narea: "+e.area+"\ntags: "+(e.tags.join(", ") || "none")+"\ndone: "+(e.done ? "yes" : "no")+"\nfrom: "+(e.via || "capture")+(e.files.length ? "\nfiles: "+e.files.map(f => f.name+" ("+f.mime+")").join(", ") : "")+(ps.length ? "\npromises in it: "+ps.map(p => p.id+" "+p.title+" ["+p.state+"]").join("; ") : "")+"\n\n"+cut(e.text, CAP); },
    list_projects(a){ const m = new Map(); for(const e of o.entries.values()){ if(!e.project) continue; const k = e.project.toLowerCase(), p = m.get(k) || {name:e.project, n:0, last:""}; p.n++; if(e.ts > p.last) p.last = e.ts; m.set(k, p); }
      for(const f of o.folders()) if(!m.has(f.toLowerCase())) m.set(f.toLowerCase(), {name:f, n:0, last:""});
      const open = o.promises.list().filter(p => p.state === "open"); count(a, "reads");
      return [...m.values()].sort((x, y) => x.last < y.last ? 1 : -1).map(p => p.name+": "+p.n+" entr"+(p.n === 1 ? "y" : "ies")+(p.last ? ", last "+when(p.last) : ", a folder with no entries yet")+(open.filter(q => (q.project || "").toLowerCase() === p.name.toLowerCase()).length ? ", "+open.filter(q => (q.project || "").toLowerCase() === p.name.toLowerCase()).length+" open promise(s)" : "")).join("\n") || "No projects yet."; },
    open_promises(a){ const list = o.promises.list().filter(p => p.state === "open" && p.kind !== "watch"); count(a, "reads");
      return list.length ? list.map(p => p.id+" · "+(p.kind === "idea" ? "idea" : "promise")+" · "+p.title+(p.for && p.for !== "me" ? " · for "+p.for : "")+(p.dueText ? " · due "+p.dueText : "")+(p.project ? " · "+p.project : "")).join("\n") : "Nothing open."; },
    add_note(a, x){ const text = need(x.text, "text"); if(text.length > 50000) throw new Error("That note is too long (50,000 characters at most).");
      const e = o.addEntry({text, project:typeof x.project === "string" ? x.project : "", type:TYPES.includes(x.type) ? x.type : undefined, tags:Array.isArray(x.tags) ? x.tags.slice(0, 10) : []}, {via:"ai:"+a.name});
      count(a, "adds"); log(a, "add_note", e.id, "Added: "+line1(text), {remove:e.id}); save();
      return "Saved as "+e.id+": "+e.type+(e.project ? " · "+e.project : "")+" · "+e.area+"."; },
    edit_entry(a, x){ const e = o.entries.get(need(x.id, "id")); if(!e) throw new Error("No entry has that id.");
      const set = o.fields(x, true), was = {}; delete set.done; if(set.text === "" && !e.files.length) throw new Error("An entry needs some text or a file.");
      for(const k of Object.keys(set)) if(JSON.stringify(set[k]) === JSON.stringify(e[k])) delete set[k]; if(!Object.keys(set).length) return "Nothing to change: it already reads that way.";
      for(const k of Object.keys(set)) was[k] = e[k]; set.auto = e.auto.filter(k => !(k in set)); was.auto = e.auto;
      o.append({op:"edit", id:e.id, ts:new Date().toISOString(), set, who:a.name}); count(a, "changes");
      log(a, "edit_entry", e.id, "Changed "+Object.keys(set).filter(k => k !== "auto").join(", ")+" of: "+line1(e.text), {set:was}); save(); return "Changed. The owner can undo it on the Settings page."; },
    mark_done(a, x){ const id = need(x.id, "id"), e = o.entries.get(id);
      if(e){ if(e.done) return "It was already done."; o.markDone(id); count(a, "changes"); log(a, "mark_done", id, "Marked done: "+line1(e.text), {set:{done:false}}); save(); return "Marked done."; }
      const p = o.promises.list().find(q => q.id === id); if(!p) throw new Error("No entry or promise has that id.");
      if(p.state === "done") return "It was already done."; const u = o.promises.act(id, "done"); count(a, "changes"); log(a, "mark_done", id, "Marked done: "+p.title, {promise:u}); save(); return "Marked done."; },
    async grok_image(a, x){ return media(a, "image", x); },
    async grok_video(a, x){ return media(a, "video", x); },
    async gemini_look(a, x){ const t = await o.grok.look(need(x.file, "file"), need(x.question, "question").slice(0, 2000)); save(); return cut(t, CAP); },
    async grok_research(a, x){ const g = o.grok; if(!g || !g.on("ask")) throw new Error("Research is switched off in Second Brain. The owner can switch Gemini or Grok on in Settings, or with /gemini on from the phone.");
      const who = g.who("ask"), r = await g.brief(need(x.topic, "topic"), !!x.on_x, a.name); count(a, "adds"); log(a, "grok_research", r.e.id, "Asked "+who+" to research: "+cut(x.topic, 80), {remove:r.e.id}); save(); return "Filed as "+r.e.id+".\n\n"+cut(r.text, CAP); },
    delete_entry(a, x){ const e = o.entries.get(need(x.id, "id")); if(!e) throw new Error("No entry has that id.");
      toBin(e, a.name); o.removeEntry(e.id); count(a, "changes"); log(a, "delete_entry", e.id, "Moved to the bin: "+line1(e.text), {restore:e.id}); save();
      return "Moved to the bin. It stays there for "+BIN_DAYS+" days; restore_entry or the owner can bring it back."; },
    restore_entry(a, x){ const e = fromBin(need(x.id, "id")); count(a, "changes"); log(a, "restore_entry", e.id, "Brought back: "+line1(e.text), null); save(); return "Back in the record."; }
  };

  return {
    TOOLS,
    tools(key){ const a = who(key); if(!a) throw Object.assign(new Error("This key is not known. Make a new one on the Settings page."), {code:401}); return forAI(a.master); },
    call(key, tool, args){ const a = who(key); if(!a) throw Object.assign(new Error("This key is not known. Make a new one on the Settings page."), {code:401});
      if(!a.on) throw Object.assign(new Error(a.name+" is switched off on the Settings page."), {code:403});
      const t = TOOLS.find(x => x.name === tool); if(!t || !run[tool]) throw new Error("Unknown tool.");
      if(t.master && !a.master) throw Object.assign(new Error("Only the master AI may do that. "+a.name+" may search, read and add notes."), {code:403});
      a.last = Date.now(); save(); return run[tool](a, args && typeof args === "object" ? args : {}); },      /* a Grok tool answers later, as a promise */
    info(){ const d = day(); return {kinds:KINDS, mcp:path.join(__dirname, "mcp.js"), port:o.port, binDays:BIN_DAYS,
      agents:st.agents.map(a => ({id:a.id, name:a.name, kind:a.kind, master:!!a.master, on:!!a.on, made:a.made, last:a.last || 0, today:(a.days || {})[d] || {reads:0, adds:0, changes:0}})),
      acts:st.acts.slice(0, 30).map(x => ({n:x.n, at:x.at, agent:x.agent, what:x.what, undone:!!x.undone, can:!!x.undo && !x.undone})), bin:bin()}; },
    act(b){ b = b || {}; const a = st.agents.find(x => x.id === b.id);
      if(b.act === "add"){ const kind = KINDS[b.kind] ? b.kind : "other", name = String(b.name || KINDS[kind]).replace(/\s+/g, " ").trim().slice(0, 40) || KINDS[kind];
        if(st.agents.some(x => x.name.toLowerCase() === name.toLowerCase())) throw new Error("There is already one called "+name+".");
        const key = "sb_"+crypto.randomBytes(24).toString("hex"), master = !!b.master && !st.agents.some(x => x.master);
        st.agents.push({id:crypto.randomBytes(4).toString("hex"), name, kind, master, on:true, hash:hash(key), made:Date.now(), days:{}}); save(); return {key, name}; }
      if(b.act === "undo"){ const x = st.acts.find(y => y.n === b.n); if(!x || !x.undo || x.undone) throw new Error("That cannot be undone any more.");
        if(x.undo.restore) fromBin(x.undo.restore);
        else if(x.undo.remove){ const e = o.entries.get(x.undo.remove); if(e){ toBin(e, "you (undo)"); o.removeEntry(e.id); } }
        else if(x.undo.promise) o.promises.undo(x.undo.promise);
        else if(x.undo.set){ if(!o.entries.has(x.id)) throw new Error("That entry is gone."); o.append({op:"edit", id:x.id, ts:new Date().toISOString(), set:Object.assign({}, x.undo.set, {changedBy:""})}); }
        x.undone = true; save(); return {}; }
      if(b.act === "restore"){ fromBin(b.entry); return {}; }
      if(!a) throw new Error("That AI is not on the list any more.");
      if(b.act === "on"){ a.on = !!b.on; save(); return {}; }
      if(b.act === "master"){ for(const x of st.agents) x.master = x === a ? !!b.on : (b.on ? false : x.master); save(); return {}; }
      if(b.act === "remove"){ st.agents = st.agents.filter(x => x !== a); save(); return {}; }
      throw new Error("Unknown action."); },
    sweep, has:() => st.agents.length > 0
  };
};
module.exports.TOOLS = TOOLS;
module.exports.forAI = forAI;
