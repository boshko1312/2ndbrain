"use strict";
/* Claude on your subscription. This runs the Claude Code program installed on this computer in its
   non-interactive mode (claude -p), so it uses the login you already have there, not an API key.
   What Claude is asked travels on standard input; the command line itself is fixed text. */
const { spawn } = require("child_process");
const CMD = (process.env.SECONDBRAIN_CLAUDE_CMD || "claude").split(" ");
const INSTR = "Follow the instructions given on standard input.";
const MISSING = "Claude Code was not found on this computer. Install it and sign in, then try again.";

function run(cmd, args, input, cwd, shell, timeout){ return new Promise((ok, no) => { let out = "", err = "", c;
  const env = Object.assign({}, process.env); delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN;      // an API key in the environment would be used instead of the subscription
  try{ c = spawn(cmd, args, {cwd, env, shell, windowsHide:true}); }catch(e){ return no(e); }
  const t = setTimeout(() => { c.kill(); no(new Error("Claude took longer than "+Math.round(timeout/60000)+" minutes and was stopped.")); }, timeout);
  c.on("error", e => { clearTimeout(t); no(e); }); c.stdout.on("data", d => out += d); c.stderr.on("data", d => err += d);
  c.on("close", code => { clearTimeout(t); if(code === 0) ok(out); else no(new Error((err || out).trim().slice(0, 300) || "Claude Code stopped with code "+code)); });
  c.stdin.on("error", () => {}); c.stdin.end(input); }); }

/* exec: one run of Claude Code. o = {cwd, model, tools, allowed, permission, maxTurns, timeout}. Resolves with the text of its final answer. */
async function exec(prompt, o){ const args = CMD.slice(1).concat(["-p", INSTR, "--output-format", "json", "--max-turns", String(o.maxTurns || 1), "--no-session-persistence", "--tools", o.tools || ""]);
  if(/^[\w.-]{1,40}$/.test(o.model || "")) args.push("--model", o.model); if(o.allowed) args.push("--allowedTools", o.allowed); if(o.permission) args.push("--permission-mode", o.permission);
  const timeout = o.timeout || 180000; let out;
  try{ out = await run(CMD[0], args, prompt, o.cwd, false, timeout); }
  catch(e){ if(process.platform !== "win32" || (e.code !== "ENOENT" && e.code !== "EINVAL")){ if(e.code === "ENOENT") throw new Error(MISSING); throw e; }
    try{ out = await run(CMD.concat(args.slice(CMD.length-1)).map(a => /^[\w.-]+$/.test(a) ? a : '"'+a+'"').join(" "), [], prompt, o.cwd, true, timeout); }      // Windows: the command may be a .cmd file, which needs the shell. Every argument here is fixed text.
    catch(e2){ throw new Error(/not recognized|ENOENT/i.test(e2.message) ? MISSING : e2.message); } }
  let j; try{ j = JSON.parse(out); }catch(e){ return out; }
  if(typeof j.result !== "string") throw new Error("Claude Code stopped without an answer"+(j.subtype ? " ("+j.subtype+")" : "")+".");
  return j.result; }

/* ask: a short question answered with one JSON object. */
async function ask(prompt, {cwd, model, images}){ const text = await exec(prompt, {cwd, model:model || "haiku", tools:images ? "Read" : "", allowed:images ? "Read" : "", maxTurns:images ? 6 : 1});
  const m = /\{[\s\S]*\}/.exec(text); if(!m) throw new Error("Claude did not answer in the expected form: "+text.trim().slice(0, 160));
  try{ return JSON.parse(m[0]); }catch(e){ throw new Error("Claude's answer could not be read."); } }

module.exports = { ask, exec };
