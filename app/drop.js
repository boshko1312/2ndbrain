"use strict";
/* The drop folder: anything put in it becomes an entry, once. The original is then moved into drop/added/<day>/,
   never deleted, so the folder empties itself and nothing is lost.
   New files in Downloads can be picked up too, only when switched on, only from the moment it was switched on, and only
   copied: Downloads itself is never changed. Program files, archives and half-finished downloads are skipped there. */
const fs = require("fs"), path = require("path"), os = require("os");
const MIME = {txt:"text/plain", md:"text/markdown", markdown:"text/markdown", csv:"text/csv", json:"application/json", log:"text/plain", pdf:"application/pdf", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", gif:"image/gif", webp:"image/webp", heic:"image/heic",
  mp3:"audio/mpeg", m4a:"audio/mp4", ogg:"audio/ogg", oga:"audio/ogg", opus:"audio/ogg", wav:"audio/wav", flac:"audio/flac", mp4:"video/mp4", mov:"video/quicktime", webm:"video/webm",
  docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation", html:"text/html", htm:"text/html"};
const TEXT = new Set(["txt", "md", "markdown", "csv", "json", "log"]);
const SKIP = /^(~\$|\.|desktop\.ini$|thumbs\.db$)|\.(crdownload|part|partial|tmp|download|opdownload)$/i;
const ext = n => (path.extname(n).slice(1) || "").toLowerCase();
const day = () => { const d = new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2, "0")+"-"+String(d.getDate()).padStart(2, "0"); };

module.exports = function drop({root, settings, save, addEntry, maxFile}){
  const DIR = path.join(root, "drop"), STATE = path.join(root, "drop.json");
  const DL = process.env.SECONDBRAIN_DOWNLOADS || path.join(os.homedir(), "Downloads");
  let st = {seen:{}, added:0, fromDownloads:0}; try{ Object.assign(st, JSON.parse(fs.readFileSync(STATE, "utf8"))); }catch(e){}
  const keep = () => { try{ fs.writeFileSync(STATE+".tmp", JSON.stringify(st)); fs.renameSync(STATE+".tmp", STATE); }catch(e){} };
  const cfg = () => settings.drop || (settings.drop = {});
  const sizes = new Map(), left = new Map(); let problem = "", busy = false;
  try{ fs.mkdirSync(DIR, {recursive:true}); fs.writeFileSync(path.join(DIR, "READ ME.txt"), "Put anything in this folder: notes, screenshots, PDFs, voice memos.\r\nSecond Brain reads each file once, files it as an entry, and moves the original into the \"added\" folder here.\r\nNothing is deleted.\r\n", {flag:"wx"}); }catch(e){}

  /* a file is taken only once its size has stopped changing, so half-copied files wait */
  function settled(full, s){ const k = full, was = sizes.get(k); sizes.set(k, s.size+":"+s.mtimeMs); return was === s.size+":"+s.mtimeMs && Date.now()-s.mtimeMs > 3000; }
  function take(full, name, via){ const s = fs.statSync(full);
    if(s.size > maxFile){ problem = name+" is over 25 MB, so it was left where it is."; return false; }
    if(!s.size) return false;
    const buf = fs.readFileSync(full), e = ext(name), text = TEXT.has(e) && s.size < 200000 ? buf.toString("utf8").replace(/^\uFEFF/, "").trim() : "";
    addEntry({text:text || "", files:[{name, mime:MIME[e] || "application/octet-stream", buf}]}, {via, when:new Date(Math.min(Date.now(), s.mtimeMs))}); return true; }
  function moveAside(full, name){ const to = path.join(DIR, "added", day()); fs.mkdirSync(to, {recursive:true}); let dest = path.join(to, name), n = 1;
    while(fs.existsSync(dest)){ dest = path.join(to, path.basename(name, path.extname(name))+" ("+(++n)+")"+path.extname(name)); }
    fs.renameSync(full, dest); }

  function scanDrop(){ let names; try{ names = fs.readdirSync(DIR, {withFileTypes:true}); }catch(e){ return; }
    for(const d of names){ if(!d.isFile() || SKIP.test(d.name) || d.name === "READ ME.txt") continue; const full = path.join(DIR, d.name);
      try{ const s = fs.statSync(full), k = s.size+":"+s.mtimeMs; if(left.get(full) === k || !settled(full, s)) continue;
        if(take(full, d.name, "drop")){ st.added++; keep(); moveAside(full, d.name); sizes.delete(full); } else left.set(full, k); }      // a file that cannot be taken (empty, too big) stays put until it changes
      catch(e){ problem = d.name+": "+e.message; } } }
  const PICK = new Set(["pdf", "png", "jpg", "jpeg", "gif", "webp", "txt", "md", "markdown", "csv", "docx", "xlsx", "pptx", "mp3", "m4a", "ogg", "opus", "wav", "mp4", "mov"]);
  function scanDownloads(){ const c = cfg(); if(!c.downloads || !c.downloadsFrom) return; let names; try{ names = fs.readdirSync(DL, {withFileTypes:true}); }catch(e){ problem = "Could not read "+DL+"."; return; }
    for(const d of names){ if(!d.isFile() || SKIP.test(d.name) || !PICK.has(ext(d.name))) continue; const full = path.join(DL, d.name);
      try{ const s = fs.statSync(full), key = d.name+"|"+s.size+"|"+Math.round(s.mtimeMs); if(s.mtimeMs < c.downloadsFrom || st.seen[key] || !settled(full, s)) continue;
        st.seen[key] = Date.now(); if(take(full, d.name, "downloads")) st.fromDownloads++; keep(); }
      catch(e){ problem = d.name+": "+e.message; } }
    const old = Date.now()-90*864e5; for(const k of Object.keys(st.seen)) if(st.seen[k] < old) delete st.seen[k]; }
  function tick(){ if(busy || cfg().off) return; busy = true; try{ scanDrop(); scanDownloads(); }finally{ busy = false; } }

  return {
    start(){ setTimeout(tick, 2000); setInterval(tick, 10000); },
    tick, dir:DIR,
    set(o){ const c = cfg(); if(o.downloads !== undefined){ c.downloads = !!o.downloads; c.downloadsFrom = c.downloads ? Date.now() : 0; } if(o.off !== undefined) c.off = !!o.off; save(); problem = ""; },
    info(){ const c = cfg(); return {dir:DIR, on:!c.off, added:st.added, downloads:!!c.downloads, downloadsDir:DL, fromDownloads:st.fromDownloads, problem}; } };
};
