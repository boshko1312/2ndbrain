"use strict";
/* Grok, for outside research. This runs the Grok Build program installed on this computer (grok) in its headless mode,
   so it uses the login you already have there. Off until you switch it on.
   What it is allowed: web search and reading web pages. Not allowed: running commands, editing files, starting helpers.
   It works in an empty folder of its own inside the record, and an API key in the environment is removed so your login is used.
   What it is asked travels in a file (--prompt-file); the command line itself is fixed text. */
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const CMD = (process.env.SECONDBRAIN_GROK_CMD || "grok").split(" ");
const MISSING = "Grok was not found on this computer. Install Grok Build and sign in (grok login), then try again.";

module.exports = function grok({root, settings, save}){
  const DIR = path.join(root, "grok"), cfg = () => settings.grok || (settings.grok = {});
  let busy = false, last = "", today = "", ran = 0;
  const day = () => new Date().toDateString();
  function args(file){ return CMD.slice(1).concat(["--prompt-file", file, "--cwd", DIR, "--output-format", "json", "--max-turns", "12",
    "--tools", "web_search,web_fetch", "--disallowed-tools", "run_terminal_cmd,search_replace,Agent", "--no-auto-update", "--no-subagents"]); }
  function run(cmd, a, shell){ return new Promise((ok, no) => { let out = "", err = "", c;
    const env = Object.assign({}, process.env, {GROK_DISABLE_AUTOUPDATER:"1", GROK_MEMORY:"0"}); delete env.XAI_API_KEY;      // a key in the environment would be billed instead of your login
    try{ c = spawn(cmd, a, {cwd:DIR, env, shell, windowsHide:true}); }catch(e){ return no(e); }
    const t = setTimeout(() => { c.kill(); no(new Error("Grok took longer than 10 minutes and was stopped.")); }, 600000);
    c.on("error", e => { clearTimeout(t); no(e); }); c.stdout.on("data", d => out += d); c.stderr.on("data", d => err += d); c.stdin.on("error", () => {}); c.stdin.end();
    c.on("close", code => { clearTimeout(t); if(code === 0) ok(out); else no(new Error((err || out).trim().slice(0, 300) || "Grok stopped with code "+code)); }); }); }
  /* the answer's text, from whatever shape the JSON has */
  function answer(out){ let j; try{ j = JSON.parse(out); }catch(e){ const lines = out.trim().split("\n"); try{ j = JSON.parse(lines[lines.length-1]); }catch(x){ return out.trim(); } }
    if(typeof j === "string") return j; for(const k of ["result", "text", "response", "output", "content", "message"]) if(typeof j[k] === "string" && j[k].trim()) return j[k];
    if(Array.isArray(j.messages)){ const m = j.messages.filter(x => x && x.role === "assistant").pop(); if(m) return typeof m.content === "string" ? m.content : (m.content || []).map(x => x.text || "").join("\n"); }
    return out.trim(); }
  async function ask(prompt){ if(busy) throw new Error("Grok is already working on one. Wait for it to finish.");
    if(today !== day()){ today = day(); ran = 0; } const cap = cfg().cap || 5; if(ran >= cap) throw new Error("Today's "+cap+" Grok requests are used up. More tomorrow.");
    busy = true; ran++; fs.mkdirSync(DIR, {recursive:true}); const file = path.join(DIR, "ask.txt"); fs.writeFileSync(file, prompt);
    try{ let out;
      try{ out = await run(CMD[0], args(file), false); }
      catch(e){ if(process.platform !== "win32" || (e.code !== "ENOENT" && e.code !== "EINVAL")){ if(e.code === "ENOENT") throw new Error(MISSING); throw e; }
        if(/["%^&|<>]/.test(file)) throw new Error("The record folder's name has a character Windows cannot pass safely to Grok.");
        try{ out = await run([CMD[0]].concat(args(file)).map(a => /^[\w.,-]+$/.test(a) ? a : '"'+a+'"').join(" "), [], true); }      // Windows: grok may be a .cmd file, which needs the shell. Every argument here is fixed text or the record's own path.
        catch(e2){ throw new Error(/not recognized|ENOENT/i.test(e2.message) ? MISSING : e2.message); } }
      last = ""; return answer(out); }
    catch(e){ last = e.message; throw e; }
    finally{ busy = false; try{ fs.unlinkSync(file); }catch(e){} } }
  return { ask, on(){ return !!cfg().on; }, set(o){ const c = cfg(); if(o.on !== undefined) c.on = !!o.on; if(o.cap !== undefined) c.cap = Math.max(1, Math.min(30, Math.round(+o.cap) || 5)); save(); },
    info(){ return {on:!!cfg().on, busy, cap:cfg().cap || 5, ranToday:today === day() ? ran : 0, error:last}; } };
};
