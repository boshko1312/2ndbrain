"use strict";
/* Grok, for outside research and for pictures and videos. This runs the Grok Build program installed on this computer (grok)
   in its headless mode, so it uses the login you already have there. Off until you switch it on.
   Research: web search and reading web pages only. Pictures and videos: Grok's image and video tools only, nothing else.
   Never allowed: running commands, editing files, starting helpers. With only those tools present, approving them by
   default cannot do anything else. It works in empty folders of its own inside the record, and an API key in the
   environment is removed so your login is used. What it is asked travels in a file (--prompt-file); the command line
   itself is fixed text. Grok keeps what it makes in its own session folder; the app copies those files into the record. */
const fs = require("fs"), path = require("path"), os = require("os"), { spawn } = require("child_process");
const CMD = (process.env.SECONDBRAIN_GROK_CMD || "grok").split(" ");
const HOME = process.env.SECONDBRAIN_GROK_HOME || path.join(os.homedir(), ".grok");
const MISSING = "Grok was not found on this computer. Install Grok Build and sign in (grok login), then try again.";
const MEDIA = /\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i, MAX = 25*1024*1024;
const MIME = {png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", webp:"image/webp", gif:"image/gif", mp4:"video/mp4", webm:"video/webm", mov:"video/quicktime"};

module.exports = function grok({root, settings, save}){
  const DIR = path.join(root, "grok"), MK = path.join(DIR, "make"), cfg = () => settings.grok || (settings.grok = {});
  let busy = false, last = "", today = "", ran = 0, pics = 0, vids = 0;
  const day = () => new Date().toDateString(), fresh = () => { if(today !== day()){ today = day(); ran = 0; pics = 0; vids = 0; } };
  const caps = () => ({cap:cfg().cap || 5, imgCap:cfg().imgCap || 10, vidCap:cfg().vidCap || 3});
  const fixed = ["--output-format", "json", "--no-auto-update", "--no-subagents", "--deny", "MCPTool"];
  const OUTSIDE = "search_tool,use_tool", NEVER = "run_terminal_cmd,search_replace,write,task,Agent,Delete,"+OUTSIDE;      /* OUTSIDE: Grok reaches connected programs through these two, even when they are not on the allowed list */
  /* a second lock: if Grok ever ignores the allowed list (it does when a name in it is unknown), these stay removed, because the blocked list always wins */
  function args(file){ return CMD.slice(1).concat(["--prompt-file", file, "--cwd", DIR, "--max-turns", "12", "--tools", "web_search,web_fetch", "--disallowed-tools", NEVER+",image_gen,image_to_video"], fixed); }
  function makeArgs(file, kind, ref){ return CMD.slice(1).concat(["--prompt-file", file, "--cwd", MK, "--max-turns", "12", "--tools", (kind === "video" ? "image_gen,image_to_video" : "image_gen")+(ref ? ",read_file,list_dir" : ""), "--disallowed-tools", NEVER+",web_search,web_fetch", "--permission-mode", "bypassPermissions"], fixed); }      /* with a starting picture it may also look at files, to find and see that picture */
  function run(cmd, a, shell, cwd, ms){ return new Promise((ok, no) => { let out = "", err = "", c;
    const env = Object.assign({}, process.env, {GROK_DISABLE_AUTOUPDATER:"1", GROK_MEMORY:"0", GROK_CLAUDE_MCPS_ENABLED:"false", GROK_CURSOR_MCPS_ENABLED:"false", GROK_CLAUDE_SKILLS_ENABLED:"false", GROK_CURSOR_SKILLS_ENABLED:"false"}); delete env.XAI_API_KEY;      /* Grok would otherwise load Claude Code's connections, this app included, and ask itself for the picture */
    /* a key in the environment would be billed instead of your login */
    try{ c = spawn(cmd, a, {cwd, env, shell, windowsHide:true}); }catch(e){ return no(e); }
    const t = setTimeout(() => { c.kill(); no(new Error("Grok took longer than "+Math.round(ms/60000)+" minutes and was stopped.")); }, ms);
    c.on("error", e => { clearTimeout(t); no(e); }); c.stdout.on("data", d => out += d); c.stderr.on("data", d => err += d); c.stdin.on("error", () => {}); c.stdin.end();
    c.on("close", code => { clearTimeout(t); if(code === 0) ok(out); else no(new Error((err || out).trim().slice(0, 300) || "Grok stopped with code "+code)); }); }); }
  async function exec(a, cwd, ms){ fs.mkdirSync(cwd, {recursive:true});
    try{ return await run(CMD[0], a, false, cwd, ms); }
    catch(e){ if(process.platform !== "win32" || (e.code !== "ENOENT" && e.code !== "EINVAL")){ if(e.code === "ENOENT") throw new Error(MISSING); throw e; }
      if(a.some(x => /["%^&|<>]/.test(x))) throw new Error("The record folder's name has a character Windows cannot pass safely to Grok.");
      try{ return await run([CMD[0]].concat(a).map(x => /^[\w.,-]+$/.test(x) ? x : '"'+x+'"').join(" "), [], true, cwd, ms); }      // Windows: grok may be a .cmd file, which needs the shell. Every argument here is fixed text or the record's own path.
      catch(e2){ throw new Error(/not recognized|ENOENT/i.test(e2.message) ? MISSING : e2.message); } } }
  function parse(out){ try{ return JSON.parse(out); }catch(e){ const lines = out.trim().split("\n"); try{ return JSON.parse(lines[lines.length-1]); }catch(x){ return null; } } }
  /* the answer's text, from whatever shape the JSON has */
  function answer(out){ const j = parse(out); if(!j) return out.trim();
    if(typeof j === "string") return j; for(const k of ["result", "text", "response", "output", "content", "message"]) if(typeof j[k] === "string" && j[k].trim()) return j[k];
    if(Array.isArray(j.messages)){ const m = j.messages.filter(x => x && x.role === "assistant").pop(); if(m) return typeof m.content === "string" ? m.content : (m.content || []).map(x => x.text || "").join("\n"); }
    return out.trim(); }
  const inside = (p, dir) => { const r = path.relative(dir, p); return !!r && !r.startsWith("..") && !path.isAbsolute(r); };
  function walk(dir, depth, acc){ let list = []; try{ list = fs.readdirSync(dir, {withFileTypes:true}); }catch(e){ return acc; }
    for(const d of list){ const p = path.join(dir, d.name); if(d.isDirectory() && depth > 0) walk(p, depth-1, acc); else if(d.isFile() && MEDIA.test(d.name)) acc.push(p); } return acc; }
  /* what Grok made: the files in its session folder for this run, and any file it names in its answer, but only inside Grok's own folders */
  function made(out, since){ const j = parse(out) || {}, sid = String(j.sessionId || j.session_id || ""), sessions = path.join(HOME, "sessions"), found = new Set();
    if(/^[\w-]{8,80}$/.test(sid)){ let dirs = []; try{ dirs = fs.readdirSync(sessions); }catch(e){} for(const d of dirs){ const p = path.join(sessions, d, sid); if(fs.existsSync(p)) walk(p, 3, []).forEach(f => found.add(f)); } }
    for(const m of answer(out).matchAll(/([A-Za-z]:\\[^`"'\n<>|*?]+?|\/[^`"'\n<>|*?]+?)\.(png|jpe?g|webp|gif|mp4|webm|mov)\b/gi)){ const p = path.resolve(m[1]+"."+m[2]); if(inside(p, HOME) || inside(p, MK)) found.add(p); }
    walk(MK, 2, []).forEach(f => found.add(f));
    return [...found].filter(f => { try{ const s = fs.statSync(f); return s.mtimeMs >= since-2000 && s.size > 0; }catch(e){ return false; } }).slice(0, 8); }
  function take(kind, what){ if(busy) throw new Error("Grok is already working on one. Wait for it to finish."); fresh(); const c = caps();
    if(kind === "ask" && ran >= c.cap) throw new Error("Today's "+c.cap+" Grok research requests are used up. More tomorrow.");
    if(kind === "image" && pics >= c.imgCap) throw new Error("Today's "+c.imgCap+" Grok images are used up. More tomorrow.");
    if(kind === "video" && vids >= c.vidCap) throw new Error("Today's "+c.vidCap+" Grok videos are used up. More tomorrow.");
    busy = true; if(kind === "ask") ran++; else if(kind === "image") pics++; else vids++; fs.mkdirSync(DIR, {recursive:true}); const file = path.join(DIR, "ask.txt"); fs.writeFileSync(file, what); return file; }
  async function ask(prompt){ const file = take("ask", prompt);
    try{ const out = await exec(args(file), DIR, 600000); last = ""; return answer(out); }
    catch(e){ last = e.message; throw e; }
    finally{ busy = false; try{ fs.unlinkSync(file); }catch(e){} } }
  /* one picture or one short video, optionally starting from a picture you sent (ref: {name, buf}); returns Grok's line about it and the files, read into memory for the record */
  async function make(kind, what, ref){ kind = kind === "video" ? "video" : "image"; const start = ref ? "start"+(/\.(png|webp)$/i.exec(ref.name || "") ? path.extname(ref.name).toLowerCase() : ".jpg") : "";
    const prompt = ref ? (kind === "video" ? "Animate the picture "+start+" in the current folder into one short video: "+what+"\n\nKeep the picture's look, people and objects the same. Use image_to_video on that picture once. Do not make extra versions." : "Edit the picture "+start+" in the current folder: "+what+"\n\nKeep everything else in the picture the same. Use the image tool once. Do not make extra versions.")+" Reply with one short line saying what you made."
      : kind === "video" ? "Make one short video: "+what+"\n\nUse your video tools. Make it once, do not make extra versions. Reply with one short line saying what you made." : "Make one image: "+what+"\n\nUse the image tool once. Do not make extra versions. Reply with one short line saying what you made.";
    const file = take(kind, prompt), since = Date.now();
    try{ fs.rmSync(MK, {recursive:true, force:true}); }catch(e){}
    const startPath = ref ? path.join(MK, start) : ""; if(ref){ fs.mkdirSync(MK, {recursive:true}); fs.writeFileSync(startPath, ref.buf); }
    try{ const out = await exec(makeArgs(file, kind, !!ref), MK, kind === "video" ? 1500000 : 600000), j = parse(out) || {};
      if(j.is_error && j.subtype !== "success") throw new Error(String(answer(out) || "Grok could not make it.").slice(0, 300));
      const files = [], skipped = [];
      for(const f of made(out, since).filter(f => path.resolve(f) !== path.resolve(startPath || "\0"))){ const s = fs.statSync(f); if(s.size > MAX){ skipped.push(path.basename(f)+" is over 25 MB"); continue; } const ext = path.extname(f).slice(1).toLowerCase(); files.push({name:path.basename(f), mime:MIME[ext] || "", buf:fs.readFileSync(f)}); }
      if(!files.length) throw new Error(skipped.length ? "What Grok made was too big to keep: "+skipped.join("; ")+"." : "Grok answered but no "+kind+" file was found. Its answer: "+String(answer(out)).slice(0, 200));
      last = ""; return {text:String(answer(out)).trim().slice(0, 1000), files, skipped}; }
    catch(e){ last = e.message; throw e; }
    finally{ busy = false; try{ fs.unlinkSync(file); }catch(e){} } }
  /* a style per project, added to every picture and video for it */
  const styles = () => cfg().styles || (cfg().styles = {});
  function style(project, words){ const k = String(project || "").trim(); if(!k) return ""; if(words === undefined) return styles()[k] || "";
    words = String(words).replace(/\s+/g, " ").trim().slice(0, 400); if(!words || /^(off|none|clear|remove)$/i.test(words)) delete styles()[k]; else styles()[k] = words; save(); return styles()[k] || ""; }
  /* a project bot run: Grok's file tools only, and edits are allowed only inside the project folder (a headless run refuses anything no rule allows), in the project folder, on the bot branch the app made for it. No commands, no web, no helpers, no pictures, no deleting.
     Without git it may only read. The task travels in a file kept in the record, never in the project folder. */
  async function work(prompt, o){ if(busy) throw new Error("Grok is already working on one. Wait for it to finish."); busy = true; fs.mkdirSync(DIR, {recursive:true}); const file = path.join(DIR, "task.txt"); fs.writeFileSync(file, prompt);
    const a = CMD.slice(1).concat(["--prompt-file", file, "--cwd", o.cwd, "--max-turns", "60", "--tools", o.edit ? "read_file,grep,list_dir,search_replace,write" : "read_file,grep,list_dir", "--disallowed-tools", "run_terminal_cmd,web_search,web_fetch,task,Agent,image_gen,image_to_video,Delete,"+OUTSIDE].concat(o.edit ? ["--allow", "Write(./**)", "--allow", "Edit(./**)"] : []), fixed);
    try{ const out = await exec(a, o.cwd, 25*60000), j = parse(out) || {}; if(j.is_error && j.subtype !== "success") throw new Error(String(answer(out) || "Grok stopped.").slice(0, 300)); last = ""; return answer(out); }
    catch(e){ last = e.message; throw e; }
    finally{ busy = false; try{ fs.unlinkSync(file); }catch(e){} } }
  return { ask, make, work, style, styles:() => Object.assign({}, styles()), on(){ return !!cfg().on; },
    set(o){ const c = cfg(), n = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Math.round(+v) || d)); if(o.on !== undefined) c.on = !!o.on; if(o.cap !== undefined) c.cap = n(o.cap, 1, 30, 5); if(o.imgCap !== undefined) c.imgCap = n(o.imgCap, 1, 50, 10); if(o.vidCap !== undefined) c.vidCap = n(o.vidCap, 1, 20, 3); if(o.style && typeof o.style.project === "string") style(o.style.project, o.style.words || ""); save(); },
    info(){ fresh(); return Object.assign({on:!!cfg().on, styles:Object.assign({}, styles()), busy, ranToday:ran, picsToday:pics, vidsToday:vids, error:last}, caps()); } };
};
