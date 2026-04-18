const {
default: makeWASocket,
useMultiFileAuthState,
fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys");

const axios = require("axios");
const qrcode = require("qrcode-terminal");
const ytdl = require("@distube/ytdl-core");
const fs = require("fs");
const yts = require("yt-search");
const path = require("path");
let antiLinkGroups = new Set();
let mutedGroups = new Set();

global.messageStore = new Map();
let antiDeleteEnabled = true;

const startTime = Date.now();


// ================= COOKIES (ADD THIS) =================
let agent;

try {
    const cookieFile = fs.readFileSync("./cookies.txt", "utf8");

    // convert Netscape cookies to proper format
    const cookie = cookieFile
        .split("\n")
        .filter(line => line && !line.startsWith("#"))
        .map(line => {
            const parts = line.split("\t");
            return {
                domain: parts[0],
                flag: parts[1],
                path: parts[2],
                secure: parts[3] === "TRUE",
                expiration: parts[4],
                name: parts[5],
                value: parts[6]
            };
        });

    agent = ytdl.createAgent(cookie);

    console.log("🍪 Cookies loaded successfully");

} catch (e) {
    console.log("❌ Cookies not loaded:", e.message);
}

// ================= OWNER =================
const OWNER_NUMBER = "263776072260@s.whatsapp.net";

// ================= AI =================
const OPENROUTER_KEY = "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";
const AI_MODEL = "openai/gpt-4o-mini";

// ================= ANTI-SPAM =================
const spamMap = new Map();

function isSpamming(user) {
const now = Date.now();
if (!spamMap.has(user)) spamMap.set(user, []);

let arr = spamMap.get(user).filter(t => now - t < 5000);
arr.push(now);

spamMap.set(user, arr);

return arr.length > 5;
}

// ================= AI =================
async function askAI(prompt) {
try {
const res = await axios.post(
"https://openrouter.ai/api/v1/chat/completions",
{
model: AI_MODEL,
messages: [
{ role: "system", content: "You are Flame AI WhatsApp assistant." },
{ role: "user", content: prompt }
]
},
{
headers: {
Authorization: `Bearer ${OPENROUTER_KEY}`,
"Content-Type": "application/json"
}
}
);

return res.data.choices[0].message.content;
} catch {
return "❌ AI error";
}
}

// ================= MENU (YOUR DESIGN FIXED) =================
function mainMenu(user) {
const now = new Date();

return `
🌍⃝⃘━━━⋆─⋆──❂
┊ ┊ ┊ ┊ ┊
┊ ┊ ✫ ˚㋛ ⋆｡ ❀
┊ 🔥
✧  ${user}✍︎
╰────────────────❂

┏━━━━━━━━━━━━━❥❥❥
┃ 🤖 FLAME AI MAIN MENU
┗━━━━━━━━━━━━━❥❥❥

┏━━━━━━━━━━━━━❥❥❥
┃ 👑 OWNER - Flame AI
┃ ⚡ VERSION - 1.0.0
┃ 📌 PREFIX - [ . ]
┃ 🌐 MODE - Public
┗━━━━━━━━━━━━━❥❥❥

┏━「 Reply Number ⤵️ 」
┃ 1️⃣ AI MENU
┃ 2️⃣ GROUP MENU
┃ 3️⃣ BOT STATUS
┃ 4️⃣ PING
┃ 5️⃣ MUSIC MENU 🎵
┃ 6️⃣ VIDEO MENU 🎥
┗━━━━━━━━━━━━━❥❥❥

📅 ${now.toLocaleDateString()} │ 🕐 ${now.toLocaleTimeString()}
`;
}

// ================= STATUS =================
function statusMenu() {
const uptime = Math.floor((Date.now() - startTime) / 1000);
return `📊 BOT STATUS\n🔥 Online\n⏱ Uptime: ${uptime}s`;
}

// ================= HELPER =================
function getUser(context, sender) {
return context?.mentionedJid?.[0] || sender;
}

// ================= BOT =================
async function startBot() {
const { state, saveCreds } = await useMultiFileAuthState("auth");
const { version } = await fetchLatestBaileysVersion();

const sock = makeWASocket({
version,
auth: state,
printQRInTerminal: true
});

sock.ev.on("connection.update", (u) => {
const { connection, qr } = u;
if (qr) qrcode.generate(qr, { small: true });
if (connection === "open") console.log("🔥 BOT ONLINE");
if (connection === "close") startBot();
});

sock.ev.on("creds.update", saveCreds);

// ================= MESSAGE HANDLER =================

sock.ev.on("messages.upsert", async (m) => {
    const msg = m.messages[0];
    if (!msg?.message) return;

    // ===== ANTI-DELETE: SAVE EVERY MESSAGE =====
    if (msg.key.id && !msg.key.fromMe) {

        const id = `${msg.key.remoteJid}:${msg.key.id}`;
        const sender = msg.key.participant || msg.key.remoteJid;
        const isGroup = msg.key.remoteJid.endsWith('@g.us');

        let chatName = 'Private Chat';

        if (isGroup) {
            try {
                const metadata = await sock.groupMetadata(msg.key.remoteJid);
                chatName = metadata.subject;
            } catch {
                chatName = 'Group';
            }
        }

        let content = '';
        const mtype = Object.keys(msg.message)[0];

        if (mtype === 'conversation') content = msg.message.conversation;
        else if (mtype === 'extendedTextMessage') content = msg.message.extendedTextMessage?.text;
        else if (mtype === 'imageMessage') content = '[Image]';
        else if (mtype === 'videoMessage') content = '[Video]';
        else if (mtype === 'stickerMessage') content = '[Sticker]';
        else if (mtype === 'audioMessage') content = '[Audio]';
        else if (mtype === 'documentMessage') content = `[Document: ${msg.message.documentMessage.fileName}]`;
        else content = '[Unsupported Message]';

        global.messageStore.set(id, {
            text: content,
            sender: sender,
            chatJid: msg.key.remoteJid,
            groupName: chatName,
            message: msg.message,
            mtype: mtype
        });

        if (global.messageStore.size > 500) {
            const firstKey = global.messageStore.keys().next().value;
            global.messageStore.delete(firstKey);
        }
    }
    // ===== END ANTI-DELETE SAVE =====


    const from = msg.key.remoteJid;

    let body =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        "";

    const text = body.toLowerCase();

    const isGroup = from.endsWith("@g.us");
    const sender = msg.key.participant || from;
    const isOwner = sender === OWNER_NUMBER;

    const context = msg.message?.extendedTextMessage?.contextInfo;

    // ================= MESSAGE STORE =================
    global.messageStore.set(`${from}:${msg.key.id}`, {
        text: body,
        sender,
        time: Date.now()
    });


    // ================= AUTO REACT =================
    if (text.startsWith(".")) {
        await sock.sendMessage(from, {
            react: { text: "🔥", key: msg.key }
        });
    }

    // ================= MENU =================
    if (text === ".menu") {
        return sock.sendMessage(from, {
            text: mainMenu(msg.pushName || "User")
        });
    }

    const clean = text.replace(/\D/g, "");

    // ===== 1 AI MENU =====
    if (clean === "1") {
        return sock.sendMessage(from, {
            text: `
╔═━─━──❂ ⋆ FLAME AI CORE ⋆ ❂──━─━═╗
║ 🤖 AI INTELLIGENCE CENTER
╠══════════════════════════════╣
║ 💬 .ai <text>
║ 🧠 .gpt <question>
║ 🖼️ .img <prompt>
║ 🌍 .translate <text>
║ 📝 .summarize
╚══════════════════════════════╝
`
        }, { quoted: msg });
    }

    // ===== 2 GROUP MENU =====
    if (clean === "2") {
        return sock.sendMessage(from, {
            text: `
┏━━━━ GROUP CONTROL CENTER ━━━━┓
┃ 🔨 .kick @user
┃ 👑 .promote
┃ 🥉 .demote
┃ 📊 .groupinfo
┃ 🔗 .antilink on
┃ 🔇 .mute
┃ 🔊 .unmute
┃ 🗑️ .tagall
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
`
        }, { quoted: msg });
    }

// ===== 3 STATUS =====
if (clean === "3") {
    const uptime = process.uptime();

    return sock.sendMessage(from, {
        text: `
╭─❖ FLAME STATUS ❖─╮
🟢 Online
⏱ Uptime: ${uptime}s
💾 RAM: ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)} MB
╰────────────────╯
`
    }, { quoted: msg });
}

// ===== 4 PING =====
if (clean === "4") {
    const start = Date.now();

    await sock.sendMessage(from, {
        text: "🏓 Pong test..."
    }, { quoted: msg });

    const end = Date.now();

    return sock.sendMessage(from, {
        text: `⚡ Speed: ${end - start}ms`
    }, { quoted: msg });
}

// ===== 5 MUSIC MENU =====
if (clean === "5") {
    return sock.sendMessage(from, {
        text: `
╔════ MUSIC SYSTEM ════╗
🎧 .play <song>
🎤 .lyrics <song>
🔊 .bass <song>
📀 .playlist
╚══════════════════════╝
`
    }, { quoted: msg });
}

// ===== 6 VIDEO MENU =====
if (clean === "6") {
    return sock.sendMessage(from, {
        text: `
┏━━ VIDEO CENTER ━━┓
▶ .video <name>
🎧 .play <name>
⚡ HD downloads
┗━━━━━━━━━━━━━━━┛
`
    }, { quoted: msg });
}

    // ================= 🔥 GROUP COMMANDS (ADDED HERE) =================

    if (text === ".groupinfo" && isGroup) {
        const meta = await sock.groupMetadata(from);

        return sock.sendMessage(from, {
            text: `
📊 GROUP INFO

📛 Name: ${meta.subject}
👥 Members: ${meta.participants.length}
👑 Owner: ${meta.owner || "Unknown"}
🆔 ID: ${from}
`
        }, { quoted: msg });
    }

    if (text.startsWith(".kick") && isGroup) {
        const user = context?.mentionedJid?.[0];
        if (!user) return sock.sendMessage(from, { text: "❌ Mention user" }, { quoted: msg });

        await sock.groupParticipantsUpdate(from, [user], "remove");
        return sock.sendMessage(from, { text: "👢 User kicked" }, { quoted: msg });
    }

    if (text.startsWith(".promote") && isGroup) {
        const user = context?.mentionedJid?.[0];
        if (!user) return sock.sendMessage(from, { text: "❌ Mention user" }, { quoted: msg });

        await sock.groupParticipantsUpdate(from, [user], "promote");
        return sock.sendMessage(from, { text: "👑 User promoted" }, { quoted: msg });
    }

    if (text.startsWith(".demote") && isGroup) {
        const user = context?.mentionedJid?.[0];
        if (!user) return sock.sendMessage(from, { text: "❌ Mention user" }, { quoted: msg });

        await sock.groupParticipantsUpdate(from, [user], "demote");
        return sock.sendMessage(from, { text: "🥉 User demoted" }, { quoted: msg });
    }

    global.antiLinkGroups = global.antiLinkGroups || new Set();

    if (text === ".antilink on") {
        antiLinkGroups.add(from);
        return sock.sendMessage(from, { text: "🔗 Anti-link ON" }, { quoted: msg });
    }

    if (text === ".antilink off") {
        antiLinkGroups.delete(from);
        return sock.sendMessage(from, { text: "🔓 Anti-link OFF" }, { quoted: msg });
    }

    global.mutedGroups = global.mutedGroups || new Set();

    if (text === ".mute") {
        mutedGroups.add(from);
        return sock.sendMessage(from, { text: "🔇 Group muted" }, { quoted: msg });
    }

    if (text === ".unmute") {
        mutedGroups.delete(from);
        return sock.sendMessage(from, { text: "🔊 Group unmuted" }, { quoted: msg });
    }

    if (isGroup && antiLinkGroups.has(from) && text.includes("http")) {
        await sock.sendMessage(from, { text: "🚫 Links not allowed!" }, { quoted: msg });

        await sock.sendMessage(from, {
            delete: msg.key
        });
    }

    if (isGroup && mutedGroups.has(from) && !isOwner) {
        return;
    }

    if (text.startsWith(".tagall") && isGroup) {
    const meta = await sock.groupMetadata(from);

    const customMsg = body.replace(".tagall", "").trim();

    let mentions = meta.participants.map(p => p.id);

    let textMsg = `📢 TAG ALL\n\n${customMsg ? "💬 " + customMsg + "\n\n" : ""}`;

    for (let id of mentions) {
        textMsg += `@${id.split("@")[0]}\n`;
    }

    return sock.sendMessage(from, {
        text: textMsg,
        mentions
    }, { quoted: msg });
}

// ================= ANTI DELETE + ANTI EDIT =================
sock.ev.on("messages.update", async (updates) => {
    for (const { key, update } of updates) {
        const id = `${key.remoteJid}:${key.id}`;
        const data = global.messageStore?.get(id);
        if (!data) continue;

        // 1. ANTI-DELETE: messageStubType 1 = DELETE FOR EVERYONE
        if (update?.messageStubType === 1 && !key.fromMe) {
            const time = new Date().toLocaleTimeString('en-ZW', { timeZone: 'Africa/Harare' });
            const date = new Date().toLocaleDateString('en-ZW', { timeZone: 'Africa/Harare' });

            const caption = `╭─❖ 『 MESSAGE DELETED 』 ❖─╮
│
│ 🚨 User: @${data.sender.split('@')[0]}
│ 📍 Chat: ${data.groupName}
│ 🕐 Time: ${time} - ${date}
│
├─❖ DELETED CONTENT ❖─┤
│ ${data.text}
│
╰────────────────────────╯`;

            if (data.mtype === 'imageMessage') {
                await sock.sendMessage(data.chatJid, { image: data.message.imageMessage, caption, mentions: [data.sender] });
            } else if (data.mtype === 'videoMessage') {
                await sock.sendMessage(data.chatJid, { video: data.message.videoMessage, caption, mentions: [data.sender] });
            } else if (data.mtype === 'stickerMessage') {
                await sock.sendMessage(data.chatJid, { sticker: data.message.stickerMessage });
                await sock.sendMessage(data.chatJid, { text: caption, mentions: [data.sender] });
            } else if (data.mtype === 'audioMessage') {
                await sock.sendMessage(data.chatJid, { audio: data.message.audioMessage, mimetype: 'audio/mp4', ptt: data.message.audioMessage.ptt || false });
                await sock.sendMessage(data.chatJid, { text: caption, mentions: [data.sender] });
            } else if (data.mtype === 'documentMessage') {
                await sock.sendMessage(data.chatJid, { document: data.message.documentMessage, caption, mimetype: data.message.documentMessage.mimetype, fileName: data.message.documentMessage.fileName, mentions: [data.sender] });
            } else {
                await sock.sendMessage(data.chatJid, { text: caption, mentions: [data.sender] });
            }

            global.messageStore.delete(id);
            continue; // skip edit check for deletes
        }

        // 2. ANTI-EDIT: update.message exists = EDIT
        const newMsg = update.message?.conversation || update.message?.extendedTextMessage?.text;
        if (newMsg && newMsg !== data.text && !key.fromMe) {
            await sock.sendMessage(key.remoteJid, {
                text: `✏️ 『 MESSAGE EDITED 』
│
│ 🚨 User: @${data.sender.split('@')[0]}
│
├─❖ OLD ❖─┤
│ ${data.text}
│
├─❖ NEW ❖─┤
│ ${newMsg}
│
╰────────────────╯`,
                mentions: [data.sender]
            });

            // Update stored msg so it doesn't spam
            data.text = newMsg;
            global.messageStore.set(id, data);
        }
    }
});

// ===== VIEW ONCE FIXED V3 =====
if (text === ".viewonce" || text === ".vv") {
    const context = msg.message?.extendedTextMessage?.contextInfo;
    const quoted = context?.quotedMessage;

    if (!quoted) {
        return sock.sendMessage(from, { text: "❌ Reply to a view once message" }, { quoted: msg });
    }

    // 🔥 Check wrapped viewonce first
    let message = null;
    let type = null;

    const viewOnce =
        quoted.viewOnceMessageV2Extension ||
        quoted.viewOnceMessageV2 ||
        quoted.viewOnceMessage ||
        quoted.ephemeralMessage?.message?.viewOnceMessageV2Extension ||
        quoted.ephemeralMessage?.message?.viewOnceMessageV2 ||
        quoted.ephemeralMessage?.message?.viewOnceMessage;

    if (viewOnce) {
        message = viewOnce.message || viewOnce;
        type = Object.keys(message)[0];
    } else {
        // 🔥 NEW: Check if imageMessage/videoMessage has viewOnce: true flag
        const directType = Object.keys(quoted)[0];
        const directMedia = quoted[directType];

        if (directMedia?.viewOnce === true && ['imageMessage', 'videoMessage', 'audioMessage'].includes(directType)) {
            message = quoted;
            type = directType;
        }
    }

    if (!message ||!type) {
        return sock.sendMessage(from, {
            text: `❌ Not a viewonce\nKeys: ${Object.keys(quoted).join(', ')}`
        }, { quoted: msg });
    }

    const media = message[type];
    if (!media) return sock.sendMessage(from, { text: "❌ Media not found" }, { quoted: msg });

    const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

    try {
        await sock.sendMessage(from, { react: { text: '⏳', key: msg.key } });

        const stream = await downloadContentFromMessage(media, type.replace("Message", ""));
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

        const sendObj = { quoted: msg };
        if (type === "imageMessage") sendObj.image = buffer;
        else if (type === "videoMessage") sendObj.video = buffer;
        else if (type === "audioMessage") {
            sendObj.audio = buffer;
            sendObj.ptt = media.ptt || false;
        }

        if (media.caption) sendObj.caption = media.caption || '✅ View once revealed';

        await sock.sendMessage(from, sendObj);
        await sock.sendMessage(from, { react: { text: '✅', key: msg.key } });

    } catch (e) {
        console.log('VV Error:', e);
        await sock.sendMessage(from, { text: "❌ Failed - already viewed or expired" }, { quoted: msg });
    }
}

if (text === ".vvdebug") {
    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    
    if (!quoted) return reply("Reply to viewonce");
    
    console.log('QUOTED STRUCTURE:', JSON.stringify(quoted, null, 2));
    reply("Check console - I logged the full structure");
}
});
}

startBot();