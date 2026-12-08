"use strict";
/* The sorter: decides what a dumped entry is, which area of life it belongs to, which project, and its tags.
   It runs on this computer with no model: rules for what kind of thing it is, word lists for the area,
   and it learns projects and areas from every entry the person has sorted or corrected themselves.
   sort(text, files, entries, extraProjectNames) -> {type, area, project, tags, sure}. A model can replace this function later. */

const AREA_WORDS = {
  "Work":             "client clients meeting meetings invoice invoices deadline boss customer customers shopify store order orders sales marketing launch product products revenue business contract pricing ads campaign supplier suppliers shipping ecommerce conversion landing funnel b2b pitch proposal",
  "Money":            "bank budget tax taxes salary invest investing investment stock stocks crypto btc eth rent loan savings payment bill bills expense expenses income profit eur usd rsd dinars accountant portfolio dividend",
  "Health":           "gym workout run running sleep doctor diet protein weight calories pain meds supplement supplements training kg cardio dentist stretch fasting steps injury",
  "Homelab & tech":   "server docker nas linux proxmox ssh router vpn gpu drive drives backup backups homelab raspberry network dns container containers port ports ubuntu windows driver firmware ssd nvme ram cpu plex jellyfin tailscale",
  "Learning":         "learn learning course courses book books read reading study tutorial lesson chapter research paper lecture exam practice vocabulary",
  "Passion projects": "brain 2ndbrain particle particles game music video videos youtube tiktok channel design side prototype shader mockup dashboard bot bots agent agents grok claude chatgpt prompt prompts",
  "Personal life":    "family mom dad mother father brother sister friend friends birthday trip travel flight apartment girlfriend wife gift dinner weekend holiday wedding party kids dog cat"
};
const STOP = new Set("the and for that this with have from not but are was were you your our they them its his her has had can could should would will just about into over than then when what which who how why all any out get got one two too very also need want make made like more some there here been being does did done use used using try maybe really thing things stuff today tomorrow yesterday".split(" "));
const AREA_SETS = Object.keys(AREA_WORDS).map(a => [a, new Set(AREA_WORDS[a].split(" "))]);

const norm = s => String(s || "").toLowerCase();
const tokens = s => (norm(s).match(/[a-z0-9À-ɏ][a-z0-9À-ɏ'-]{2,}/g) || []).filter(w => !STOP.has(w));

function typeOf(text, files){ const t = norm(text).trim(), first = t.split("\n")[0];
  if(!t) return "note";
  if(/^(todo|to do|to-do|task)\b[:\- ]/.test(first) || /^[-*] ?\[ ?\]/.test(first) || /^(need to|i need to|we need to|have to|i have to|must|i must|remind me to|remember to|don't forget|dont forget|buy|call|email|send|fix|book|pay|order|renew|cancel|schedule|finish|check|ask)\b/.test(first)) return "todo";
  if(/^(decided|decision|going with|we will go with|i will go with|final:|settled)\b/.test(first) || /\b(decided to|i've decided|ive decided|going with)\b/.test(t)) return "decision";
  if(/^(idea|what if|how about|could we|we could|imagine|concept)\b/.test(first) || /\bwhat if\b/.test(t)) return "idea";
  if(/\?\s*$/.test(first) || /^(why|how|what|when|where|who|which|should|can|could|does|do|is|are|will)\b.*\?/.test(t)) return "question";
  if(/^(i think|i feel|i wonder|i noticed|i realized|i realised|feels like|thinking about|thought)\b/.test(first)) return "thought";
  return "note"; }

/* evidence from the record: only entries the person sorted or corrected themselves teach the sorter */
function learn(entries){ const proj = new Map(), area = new Map(), df = new Map(); let n = 0;
  for(const e of entries){ const auto = e.auto || [], ws = new Set(tokens(e.text)); if(!ws.size) continue; n++; for(const w of ws) df.set(w, (df.get(w) || 0)+1);
    if(e.project && !auto.includes("project")){ let p = proj.get(e.project); if(!p) proj.set(e.project, p = {n:0, tf:new Map(), areas:new Map()}); p.n++; for(const w of ws) p.tf.set(w, (p.tf.get(w) || 0)+1); p.areas.set(e.area, (p.areas.get(e.area) || 0)+1); }
    if(e.area && e.area !== "Unsorted" && !auto.includes("area")){ let a = area.get(e.area); if(!a) area.set(e.area, a = {n:0, tf:new Map()}); a.n++; for(const w of ws) a.tf.set(w, (a.tf.get(w) || 0)+1); } }
  return {proj, area, df, n}; }
const top = m => [...m].sort((a, b) => b[1]-a[1])[0][0];

function projectOf(text, ws, L, names){ const t = " "+norm(text).replace(/[^a-z0-9À-ɏ]+/g, " ")+" "; let best = "", len = 0;
  for(const nm of names){ const k = " "+norm(nm).replace(/[^a-z0-9À-ɏ]+/g, " ").trim()+" "; if(k.length > 4 && t.includes(k) && k.length > len){ best = nm; len = k.length; } }      // the text names a project
  if(best) return best;
  const scores = []; for(const [nm, p] of L.proj){ let s = 0, hits = 0; for(const w of ws){ const f = p.tf.get(w); if(!f) continue; const idf = Math.log(1+L.n/(L.df.get(w) || 1)); if(idf > 0.9){ s += idf*f/p.n; hits++; } } if(hits >= 2) scores.push([nm, s]); }
  scores.sort((a, b) => b[1]-a[1]);                         // otherwise: the project whose entries share the most distinctive words, if it clearly leads
  return scores.length && scores[0][1] > 1.1 && (scores.length < 2 || scores[0][1] > scores[1][1]*1.35) ? scores[0][0] : ""; }

function areaOf(ws, L){ const s = new Map(); for(const [a, set] of AREA_SETS){ let k = 0; for(const w of ws) if(set.has(w)) k++; if(k) s.set(a, k); }
  for(const [a, d] of L.area){ let k = 0; for(const w of ws){ const f = d.tf.get(w); if(f) k += 1.5*f/d.n*Math.min(1, Math.log(1+L.n/(L.df.get(w) || 1))); } if(k) s.set(a, (s.get(a) || 0)+k); }
  if(!s.size) return ["Unsorted", 0]; const a = top(s); return [a, s.get(a)]; }      // the area and how strong the evidence for it is

function sort(text, files, entries, extra){ const ws = [...new Set(tokens(text))], L = learn(entries), names = [...new Set(entries.map(e => e.project).filter(Boolean).concat(extra || []))], A = areaOf(ws, L);
  const tags = new Set((String(text || "").match(/(^|\s)#([a-zA-Z0-9_À-ɏ-]{2,40})/g) || []).map(x => x.trim().slice(1).toLowerCase()));
  const known = new Set(); for(const e of entries) for(const g of e.tags || []) known.add(g); for(const w of ws) if(known.has(w)) tags.add(w);      // a word that is already one of your tags becomes a tag here too
  const hasImg = (files || []).some(f => /^image\//.test(f.mime || "")); if(hasImg) tags.add("screenshot"); if(/https?:\/\//.test(text || "")) tags.add("link");
  const project = projectOf(text, ws, L, names);
  const area = project && L.proj.has(project) ? top(L.proj.get(project).areas) : project ? (() => { const m = new Map(); for(const e of entries) if(e.project === project) m.set(e.area, (m.get(e.area) || 0)+1); return m.size ? top(m) : A[0]; })() : A[0];
  return {type:typeOf(text, files), area, project, tags:[...tags].slice(0, 20), sure:!!project || A[1] >= 2}; }      // sure: a project was recognised, or two or more words point at the same area

module.exports = { sort };
