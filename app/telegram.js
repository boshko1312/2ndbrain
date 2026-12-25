"use strict";
/* Telegram: dump into the record from your phone.
   The bot belongs to you (made with @BotFather). This computer asks Telegram for new messages (long polling),
   so nothing has to be opened to the internet. Only the one chat that sent the pairing code is listened to.
   Messages you send while the computer is off wait at Telegram for up to a day and arrive when it starts. */
const path = require("path");
const API = (process.env.SECONDBRAIN_TELEGRAM_API || "https://api.telegram.org").replace(/\/+$/, "");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HELP = "Send me anything: text, photos, files, voice notes. It is saved and sorted on your computer.\nSend screenshots as a file to keep full quality.";

module.exports = function telegram({settings, save, addEntry, label, hooks}){ hooks = hooks || {};
  let gen = 0, status = "off";
  const tg = () => settings.telegram || null;
  async function call(method, params, timeout, token){ const r = await fetch(API+"/bot"+(token || tg().token)+"/"+method, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(params || {}), signal:AbortSignal.timeout(timeout || 40000)});
    const j = await r.json().catch(() => ({})); if(!j.ok) throw Object.assign(new Error(j.description || "Telegram answered "+r.status), {status:r.status}); return j.result; }
  const say = (chat, text, buttons) => call("sendMessage", Object.assign({chat_id:chat, text:String(text).slice(0, 4000)}, buttons && buttons.length ? {reply_markup:{inline_keyboard:(Array.isArray(buttons[0][0]) ? buttons : [buttons]).map(row => row.map(b => ({text:b[0], callback_data:b[1]})))}} : {})).then(r => r && r.message_id, () => null);
  async function download(id, name, mime){ const f = await call("getFile", {file_id:id}), r = await fetch(API+"/file/bot"+tg().token+"/"+f.file_path, {signal:AbortSignal.timeout(120000)}); if(!r.ok) throw new Error("download failed");
    return {name:name || path.basename(f.file_path || "file"), mime:mime || "", buf:Buffer.from(await r.arrayBuffer())}; }

  async function handle(m){ const t = tg(), chat = m.chat && m.chat.id, text = String(m.text || m.caption || "").trim();
    if(!t.chatId){                                           // not paired yet: only the pairing code, sent in a private chat, is accepted
      if(m.chat && m.chat.type === "private" && text.replace(/^\/start\s*/, "").trim() === t.pairCode){ t.chatId = chat; delete t.pairCode; save(); return say(chat, "Connected to your Second Brain.\n"+HELP); }
      return say(chat, "This bot is private. Open Second Brain on your computer, open Phone, and send the pairing code shown there."); }
    if(chat !== t.chatId) return;                            // someone else found the bot: say nothing, save nothing
    if(m.reply_to_message && text && hooks.reply){ const r = await hooks.reply(m.reply_to_message.message_id, text); if(r) return say(chat, r); }      // an answer to something a bot asked
    if(/^\/(image|video)\b/i.test(text) && hooks.command){ const src = (m.photo || m.document) ? m : m.reply_to_message && (m.reply_to_message.photo || m.reply_to_message.document) ? m.reply_to_message : null; let pic = null;      /* /image or /video with a picture: sent with it as the caption, or as a reply to it. Grok starts from that picture. */
      if(src){ const ph = src.photo && src.photo.length ? src.photo[src.photo.length-1] : null, d = src.document, ok = ph || (d && /^image\/(jpeg|png|webp)$/.test(d.mime_type || ""));
        if(!ok) return say(chat, "That is not a picture I can start from. Send a photo, or a JPG or PNG file."); const size = ph ? ph.file_size : d.file_size; if((size || 0) > 10*1024*1024) return say(chat, "That picture is over 10 MB. Send a smaller one.");
        try{ pic = await download(ph ? ph.file_id : d.file_id, ph ? "start.jpg" : d.file_name, ph ? "image/jpeg" : d.mime_type); }catch(e){ return say(chat, "Could not download that picture from Telegram. Try again."); } }
      const r = await hooks.command(text, pic); return r && typeof r === "object" ? say(chat, r.text, r.buttons) : say(chat, r || HELP); }
    if(/^\/gemini(?:@\w+)?(?!\w)/i.test(text) && hooks.command){ const media = x => x && (x.video || x.video_note || x.audio || x.voice || x.document || (x.photo && x.photo[x.photo.length-1])), own = media(m), from = own ? m : m.reply_to_message, d = media(from);      /* /gemini with a file, or as a reply to one: that file goes with the question */
      if(d){ if((d.file_size || 0) > 20*1024*1024) return say(chat, "That file is over 20 MB, which a Telegram bot cannot download. Put it in the drop folder on your computer and ask Claude Code to have Gemini look at it."); let f;
        const name = d.file_name || (from.photo ? "photo.jpg" : from.voice ? "voice.ogg" : from.audio ? "audio.mp3" : "video.mp4");
        try{ f = Object.assign(await download(d.file_id, name, d.mime_type || (from.photo ? "image/jpeg" : "")), {kept:!own}); }catch(e){ return say(chat, "Could not download that file from Telegram. Try again."); }
        const r = await hooks.command(text, f); return say(chat, r || HELP); } }
    if(/^\/\w/.test(text) && !m.photo && !m.document){ const r = hooks.command ? await hooks.command(text) : null; return r && typeof r === "object" ? say(chat, r.text, r.buttons) : say(chat, r || HELP); }
    const files = [], notes = [];
    const grab = async (id, name, mime, size) => { if((size || 0) > 20*1024*1024){ notes.push(name+" is over 20 MB, which a Telegram bot cannot download"); return; } try{ files.push(await download(id, name, mime)); }catch(e){ notes.push("could not download "+name); } };
    if(m.photo && m.photo.length){ const p = m.photo[m.photo.length-1]; await grab(p.file_id, "photo-"+m.message_id+".jpg", "image/jpeg", p.file_size); }
    if(m.document) await grab(m.document.file_id, m.document.file_name || "file-"+m.message_id, m.document.mime_type, m.document.file_size);
    if(m.voice) await grab(m.voice.file_id, "voice-"+m.message_id+".ogg", m.voice.mime_type || "audio/ogg", m.voice.file_size);
    if(m.audio) await grab(m.audio.file_id, m.audio.file_name || "audio-"+m.message_id+".mp3", m.audio.mime_type, m.audio.file_size);
    if(m.video) await grab(m.video.file_id, m.video.file_name || "video-"+m.message_id+".mp4", m.video.mime_type, m.video.file_size);
    if(m.video_note) await grab(m.video_note.file_id, "video-note-"+m.message_id+".mp4", "video/mp4", m.video_note.file_size);
    if(!text && !files.length) return say(chat, notes.length ? "Not saved: "+notes.join("; ")+"." : "I can save text, photos, files and voice notes. That message had none of those.");
    const sound = m.voice || m.audio || m.video || m.video_note; if(sound) notes.push(hooks.hears && hooks.hears() ? "I am writing out what is said in it; a second message follows" : "it is kept as a recording; what is said in it is not written out on this computer");
    const e = addEntry({text, files, tags:m.voice || m.video_note ? ["voice"] : []}, {when:new Date((m.date || Date.now()/1000)*1000), via:"telegram"});
    return say(chat, "Saved · "+label(e)+(notes.length ? "\nNote: "+notes.join("; ")+"." : "")+(e.reply ? "\n\n"+e.reply.text : ""), e.reply && e.reply.buttons); }

  async function loop(my){ status = "connecting"; let wait = 1000;
    while(my === gen && tg()){
      try{ const ups = await call("getUpdates", {offset:tg().offset || 0, timeout:25, allowed_updates:["message", "callback_query"]}); if(my !== gen || !tg()) return; status = tg().chatId ? "connected" : "waiting for the pairing code"; wait = 1000;
        for(const u of ups){ try{ if(u.message) await handle(u.message); else if(u.callback_query){ const q = u.callback_query, chat = q.message && q.message.chat && q.message.chat.id; call("answerCallbackQuery", {callback_query_id:q.id}).catch(() => {}); if(chat === tg().chatId && hooks.button){ const r = await hooks.button(q.data); if(r && typeof r === "object") await say(chat, r.text, r.buttons); else if(r) await say(chat, r); } } }catch(e){ console.error("  Telegram: a message could not be saved:", e.message); if(u.message && u.message.chat && tg() && u.message.chat.id === tg().chatId) await say(u.message.chat.id, "That one could not be saved. Try sending it again."); } if(tg()) tg().offset = u.update_id+1; }
        if(ups.length && tg()) save(); }
      catch(e){ if(my !== gen) return; if(e.status === 401 || e.status === 404){ status = "Telegram rejected the token"; return; }
        status = e.status === 409 ? "another program is already reading this bot" : "cannot reach Telegram, trying again"; await sleep(wait); wait = Math.min(wait*2, 60000); } } }

  return {
    start(){ if(tg() && tg().token){ gen++; loop(gen); if(hooks.menu) call("setMyCommands", {commands:hooks.menu}).catch(() => {}); } },
    async connect(token){ token = String(token || "").trim(); if(!/^\d{5,}:[\w-]{30,}$/.test(token)) throw new Error("That does not look like a bot token. It is the long code @BotFather gives you, like 123456:ABC...");
      let me; try{ me = await call("getMe", {}, 15000, token); }catch(e){ throw new Error(e.status === 401 || e.status === 404 ? "Telegram does not know that token. Copy it again from @BotFather." : "Could not reach Telegram to check the token."); }
      settings.telegram = {token, bot:me.username || "", pairCode:String(100000+Math.floor(Math.random()*900000)), offset:0}; save(); gen++; loop(gen); if(hooks.menu) call("setMyCommands", {commands:hooks.menu}).catch(() => {}); },
    disconnect(){ gen++; delete settings.telegram; save(); status = "off"; },
    notify(text, buttons){ const t = tg(); return t && t.chatId ? say(t.chatId, text, buttons) : Promise.resolve(null); },
    async sendFile(f, caption){ const t = tg(); if(!t || !t.chatId) return null; const video = /^video\//.test(f.mime || ""), photo = /^image\/(jpeg|png|webp)$/.test(f.mime || "") && f.buf.length < 10*1024*1024, field = photo ? "photo" : video ? "video" : "document";      /* a picture or video Grok made, to your phone; anything else goes as a file */
      const form = new FormData(); form.append("chat_id", String(t.chatId)); if(caption) form.append("caption", String(caption).slice(0, 1000)); form.append(field, new Blob([f.buf], {type:f.mime || "application/octet-stream"}), f.name || "file");
      try{ const r = await fetch(API+"/bot"+t.token+"/send"+(photo ? "Photo" : video ? "Video" : "Document"), {method:"POST", body:form, signal:AbortSignal.timeout(180000)}), j = await r.json().catch(() => ({})); return j.ok ? j.result.message_id : null; }catch(e){ return null; } },
    info(){ const t = tg(); return t ? {configured:true, bot:t.bot, paired:!!t.chatId, pairCode:t.chatId ? undefined : t.pairCode, status} : {configured:false}; }
  };
};
