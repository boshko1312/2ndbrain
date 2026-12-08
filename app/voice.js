"use strict";
/* Voice: turns voice notes, audio and short videos into text with the faster-whisper Python package
   installed on this computer. Nothing is sent anywhere. If a run on the graphics card crashes, it is
   tried again on the processor. */
const { spawn } = require("child_process"), path = require("path");
const SCRIPT = path.join(__dirname, "transcribe.py");
const CANDS = process.env.SECONDBRAIN_PYTHON ? [process.env.SECONDBRAIN_PYTHON.split(" ")] : process.platform === "win32" ? [["py", "-3"], ["python"]] : [["python3"], ["python"]];

function run(cmd, args, timeout){ return new Promise((ok, no) => { let out = "", err = "", c;
  try{ c = spawn(cmd[0], cmd.slice(1).concat(args), {windowsHide:true, env:Object.assign({}, process.env, {PYTHONIOENCODING:"utf-8"})}); }catch(e){ return no(e); }
  const t = setTimeout(() => { c.kill(); no(new Error("It took longer than "+Math.round(timeout/60000)+" minutes and was stopped.")); }, timeout);
  c.on("error", e => { clearTimeout(t); no(e); }); c.stdout.on("data", d => out += d); c.stderr.on("data", d => err += d); c.on("close", code => { clearTimeout(t); ok({code, out, err}); }); }); }
const lastJson = out => { const l = out.trim().split("\n").pop() || ""; try{ return JSON.parse(l); }catch(e){ return null; } };

async function check(){ for(const cmd of CANDS){ try{ const r = await run(cmd, ["-c", "import faster_whisper; print(faster_whisper.__version__)"], 60000); if(r.code === 0) return {ok:true, version:r.out.trim().split("\n").pop()}; }catch(e){} }
  return {ok:false, error:"The faster-whisper package was not found for Python on this computer."}; }
async function transcribe(file, model){ let problem = "Python was not found on this computer.";
  for(const cmd of CANDS) for(const dev of ["auto", "cpu"]){ let r; try{ r = await run(cmd, [SCRIPT, file, /^[\w.-]{1,40}$/.test(model || "") ? model : "small", dev], 20*60000); }catch(e){ if(e.code === "ENOENT") break; problem = e.message; continue; }
    const j = lastJson(r.out); if(j && typeof j.text === "string") return j;
    problem = j && j.error ? j.error : (r.err.trim().split("\n").pop() || "The speech-to-text program stopped unexpectedly.").slice(0, 300); if(j && /not installed/.test(j.error || "")) break; }
  throw new Error(problem); }

module.exports = { check, transcribe };
