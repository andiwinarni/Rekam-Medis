const chat = document.querySelector("#chat");
const welcome = document.querySelector("#welcome");
const form = document.querySelector("#composer");
const textarea = document.querySelector("#message");
const sendButton = document.querySelector("#sendButton");
const newChatButton = document.querySelector("#newChat");
const sidebar = document.querySelector("#sidebar");
const menuButton = document.querySelector("#menuButton");
const overlay = document.querySelector("#overlay");
const status = document.querySelector("#status");

const messages = [];
const HISTORY_KEY = "nusaAI.conversations.v1";
const MAX_SAVED_CONVERSATIONS = 30;
let conversations = loadConversations();
let activeConversationId = null;

function loadConversations() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((item) =>
      item && typeof item.id === "string" &&
      Array.isArray(item.messages)
    ) : [];
  } catch (error) {
    console.warn("Riwayat Rekam Medis AI tidak dapat dibaca:", error);
    return [];
  }
}

function saveConversations() {
  try {
    conversations.sort((a, b) => b.updatedAt - a.updatedAt);
    conversations = conversations.slice(0, MAX_SAVED_CONVERSATIONS);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(conversations));
    renderHistory();
  } catch (error) {
    console.warn("Riwayat Rekam Medis AI tidak dapat disimpan:", error);
    status.classList.add("error");
    status.querySelector("span:last-child").textContent = "Penyimpanan riwayat penuh";
  }
}

function makeConversationId() {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeConversationTitle(text) {
  const clean = String(text || "Percakapan baru").replace(/\\s+/g, " ").trim();
  return clean.length > 38 ? `${clean.slice(0, 38)}…` : clean;
}

function ensureActiveConversation(firstMessage = "") {
  if (activeConversationId) {
    const existing = conversations.find((item) => item.id === activeConversationId);
    if (existing) return existing;
  }

  const conversation = {
    id: makeConversationId(),
    title: makeConversationTitle(firstMessage),
    messages: [],
    updatedAt: Date.now()
  };
  conversations.unshift(conversation);
  activeConversationId = conversation.id;
  return conversation;
}

function persistCurrentConversation() {
  if (!activeConversationId || messages.length === 0) return;
  const conversation = conversations.find((item) => item.id === activeConversationId);
  if (!conversation) return;
  conversation.messages = messages.map((item) => ({ role: item.role, content: item.content }));
  conversation.updatedAt = Date.now();
  saveConversations();
}

function renderHistory() {
  const history = document.querySelector(".history");
  if (!history) return;

  const label = history.querySelector(".history-label");
  history.replaceChildren();
  if (label) history.appendChild(label);

  if (conversations.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "Belum ada percakapan";
    history.appendChild(empty);
    return;
  }

  conversations.forEach((conversation) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "history-item";
    if (conversation.id === activeConversationId) button.classList.add("active");
    button.title = conversation.title;

    const icon = document.createElement("span");
    icon.className = "history-icon";
    icon.textContent = "•••";

    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = conversation.title || "Percakapan baru";

    button.append(icon, title);
    button.addEventListener("click", () => openConversation(conversation.id));
    history.appendChild(button);
  });
}

function openConversation(id) {
  const conversation = conversations.find((item) => item.id === id);
  if (!conversation) return;

  activeConversationId = id;
  messages.length = 0;
  messages.push(...conversation.messages.map((item) => ({ role: item.role, content: item.content })));

  chat.replaceChildren();
  if (messages.length === 0 && welcome) {
    chat.appendChild(welcome);
    welcome.hidden = false;
  } else {
    if (welcome) welcome.hidden = true;
    messages.forEach((item) => addMessage(item.role, item.content, false));
  }

  renderHistory();
  scrollToEnd();
  sidebar.classList.remove("open");
  overlay.classList.remove("open");
}

// Tambahkan gaya Markdown dari JavaScript agar tabel tetap rapi
// tanpa harus mengubah file styles.css.
function ensureMarkdownStyles() {
  if (document.querySelector("#nusa-markdown-styles")) return;

  const style = document.createElement("style");
  style.id = "nusa-markdown-styles";
  style.textContent = `
    .markdown-body { white-space: normal !important; line-height: 1.75; overflow-wrap: anywhere; }
    .markdown-body p { margin: 0 0 14px; }
    .markdown-body h1, .markdown-body h2, .markdown-body h3,
    .markdown-body h4, .markdown-body h5, .markdown-body h6 {
      line-height: 1.35; margin: 22px 0 10px; font-weight: 700;
    }
    .markdown-body h1 { font-size: 1.55em; }
    .markdown-body h2 { font-size: 1.35em; }
    .markdown-body h3 { font-size: 1.18em; }
    .markdown-body strong { font-weight: 700; color: inherit; }
    .markdown-body em { font-style: italic; }
    .markdown-body ul, .markdown-body ol { padding-left: 26px; margin: 6px 0 16px; }
    .markdown-body li { margin: 5px 0; padding-left: 3px; }
    .markdown-body blockquote {
      margin: 12px 0; padding: 8px 14px; border-left: 3px solid #8b5cf6;
      background: rgba(139,92,246,.08); border-radius: 0 8px 8px 0;
    }
    .markdown-body code {
      font-family: Consolas, monospace; padding: 2px 5px; border-radius: 5px;
      background: rgba(139,139,160,.16); font-size: .92em;
    }
    .markdown-body pre {
      overflow-x: auto; padding: 13px; border-radius: 9px;
      background: rgba(0,0,0,.25); white-space: pre;
    }
    .markdown-body pre code { padding: 0; background: transparent; }
    .nusa-table-wrap {
      width: 100%; max-width: 100%; overflow-x: auto; margin: 14px 0 20px;
      border: 1px solid #454553; border-radius: 10px;
    }
    .nusa-markdown-table {
      width: 100%; min-width: 520px; border-collapse: collapse;
      font-size: .92em; line-height: 1.55; background: rgba(120,120,140,.06);
    }
    .nusa-markdown-table th {
      text-align: left; font-weight: 700; background: rgba(139,92,246,.18);
    }
    .nusa-markdown-table th, .nusa-markdown-table td {
      padding: 10px 12px; border-right: 1px solid rgba(140,140,160,.22);
      border-bottom: 1px solid rgba(140,140,160,.22); vertical-align: top;
    }
    .nusa-markdown-table th:last-child, .nusa-markdown-table td:last-child { border-right: 0; }
    .nusa-markdown-table tr:last-child td { border-bottom: 0; }
    .nusa-markdown-table tbody tr:nth-child(even) { background: rgba(140,140,160,.07); }
    .markdown-body hr { border: 0; border-top: 1px solid rgba(140,140,160,.3); margin: 18px 0; }
    .message-row.assistant .message-content { min-width: 0; max-width: 100%; flex: 1; }
    .message-row.assistant .message-bubble.markdown-body {
      display: block; max-width: 100%; padding: 0 2px; background: transparent;
    }
    .message-actions { display: flex; margin-top: 6px; }
    .copy-button {
      border: 1px solid transparent; border-radius: 7px; padding: 5px 8px;
      background: transparent; color: #999; font-size: 11px; cursor: pointer;
    }
    .copy-button:hover { border-color: #555; background: rgba(140,140,160,.1); color: inherit; }
    @media (max-width: 760px) {
      .nusa-markdown-table { font-size: .85em; }
      .nusa-markdown-table th, .nusa-markdown-table td { padding: 8px 9px; }
    }
  `;
  document.head.appendChild(style);
}

function scrollToEnd() {
  chat.scrollTop = chat.scrollHeight;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function splitTableRow(line) {
  let cleaned = String(line).trim();
  // Hilangkan pembatas di awal/akhir, lalu rapikan sel kosong yang berlebih.
  cleaned = cleaned.replace(/^\|/, "").replace(/\|$/, "");
  return cleaned.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line) {
  const cells = splitTableRow(line);
  return cells.length >= 2 &&
    cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s/g, "")));
}

function renderInlineMarkdown(value) {
  let text = escapeHtml(value);
  const saved = [];

  // Simpan kode inline agar tanda Markdown di dalam kode tidak ikut diproses.
  text = text.replace(/`([^`]+)`/g, (_, code) => {
    const token = `NUSAINLINECODE${saved.length}TOKEN`;
    saved.push(`<code>${code}</code>`);
    return token;
  });

  text = text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>");

  text = text.replace(/NUSAINLINECODE(\d+)TOKEN/g, (_, index) => saved[Number(index)]);
  return text;
}

function renderTable(headers, rows) {
  const headerHtml = headers
    .map((cell) => `<th>${renderInlineMarkdown(cell)}</th>`)
    .join("");

  const bodyHtml = rows.map((row) => {
    let cells = row.slice();

    // Beberapa jawaban AI menghasilkan pipa kosong tambahan di awal baris.
    while (cells.length > headers.length && cells[0] === "") cells.shift();

    // Jika sel masih lebih banyak, gabungkan ke kolom terakhir agar tabel tidak rusak.
    if (cells.length > headers.length) {
      cells = [
        ...cells.slice(0, headers.length - 1),
        cells.slice(headers.length - 1).join(" | ")
      ];
    }

    // Isi sel yang kurang dengan string kosong.
    while (cells.length < headers.length) cells.push("");

    return `<tr>${headers.map((_, index) =>
      `<td>${renderInlineMarkdown(cells[index] ?? "")}</td>`
    ).join("")}</tr>`;
  }).join("");

  return `
    <div class="nusa-table-wrap">
      <table class="nusa-markdown-table">
        <thead><tr>${headerHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>`;
}

function renderMarkdown(markdown) {
  const source = String(markdown ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\r\n?/g, "\n");

  const lines = source.split("\n");
  const output = [];
  let paragraph = [];
  let listType = null;
  let codeLines = [];
  let inCode = false;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    output.push(`<p>${paragraph.map(renderInlineMarkdown).join("<br>")}</p>`);
    paragraph = [];
  };

  const closeList = () => {
    if (listType) {
      output.push(`</${listType}>`);
      listType = null;
    }
  };

  const closeBlocks = () => {
    flushParagraph();
    closeList();
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^```/.test(trimmed)) {
      closeBlocks();
      if (inCode) {
        output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    // Tabel Markdown: baris judul diikuti baris pemisah seperti |---|---|.
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      closeBlocks();
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows = [];

      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes("|")) break;

        // Lewati baris pemisah tambahan jika model mengirimkannya lagi.
        if (isTableSeparator(rowLine)) {
          i++;
          continue;
        }

        rows.push(splitTableRow(rowLine));
        i++;
      }

      output.push(renderTable(headers, rows));
      i--; // Sesuaikan indeks karena for-loop juga menaikkan i.
      continue;
    }

    if (!trimmed) {
      closeBlocks();
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      closeBlocks();
      const level = heading[1].length;
      output.push(`<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`);
      continue;
    }

    if (/^([-*_])\1\1+\s*$/.test(trimmed)) {
      closeBlocks();
      output.push("<hr>");
      continue;
    }

    const unordered = trimmed.match(/^[-*+]\s+(.+)$/);
    const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const nextType = unordered ? "ul" : "ol";
      if (listType !== nextType) {
        closeList();
        output.push(`<${nextType}>`);
        listType = nextType;
      }
      output.push(`<li>${renderInlineMarkdown((unordered || ordered)[1])}</li>`);
      continue;
    }

    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      closeBlocks();
      output.push(`<blockquote>${renderInlineMarkdown(quote[1])}</blockquote>`);
      continue;
    }

    closeList();
    paragraph.push(line);
  }

  if (inCode) {
    output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }

  closeBlocks();
  return output.join("");
}

function downloadAnswerAsPdf(content) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup diblokir browser. Izinkan pop-up untuk Rekam Medis AI, lalu coba lagi.");
    return;
  }

  const printableHtml = renderMarkdown(content);
  printWindow.document.open();
  printWindow.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Jawaban Rekam Medis AI</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      color: #202124; background: #fff;
      font: 11pt/1.6 Arial, Helvetica, sans-serif;
      overflow-wrap: anywhere;
    }
    h1,h2,h3,h4 { line-height: 1.3; margin: 20px 0 9px; }
    p { margin: 0 0 12px; }
    ul,ol { padding-left: 24px; margin: 6px 0 14px; }
    li { margin: 4px 0; }
    blockquote { border-left: 3px solid #777; padding: 6px 12px; margin: 12px 0; color: #444; }
    code { font-family: Consolas, monospace; background: #f1f1f1; padding: 2px 4px; }
    pre { white-space: pre-wrap; background: #f4f4f4; padding: 10px; }
    .nusa-table-wrap { width: 100%; overflow: visible; margin: 14px 0; }
    .nusa-markdown-table { width: 100%; border-collapse: collapse; font-size: 9pt; }
    .nusa-markdown-table th, .nusa-markdown-table td {
      border: 1px solid #777; padding: 7px; text-align: left; vertical-align: top;
    }
    .nusa-markdown-table th { background: #e9e9e9; color: #111; }
    .nusa-markdown-table tr { break-inside: avoid; }
    .pdf-note { color: #666; font-size: 9pt; border-bottom: 1px solid #ddd; padding-bottom: 8px; margin-bottom: 18px; }
    @media print { a { color: inherit; text-decoration: none; } }
  </style>
</head>
<body>
  <div class="pdf-note">Rekam Medis AI · Dokumen jawaban</div>
  <main>${printableHtml}</main>
  <script>
    window.addEventListener("load", () => {
      setTimeout(() => { window.print(); }, 250);
    });
  <\/script>
</body>
</html>`);
  printWindow.document.close();
}

function addMessage(role, content, shouldScroll = true) {
  if (welcome) welcome.hidden = true;

  const row = document.createElement("div");
  row.className = `message-row ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "N";
    row.appendChild(avatar);
  }

  const messageContent = document.createElement("div");
  messageContent.className = "message-content";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";

  if (role === "assistant") {
    bubble.classList.add("markdown-body");
    bubble.innerHTML = renderMarkdown(content);

    const actions = document.createElement("div");
    actions.className = "message-actions";

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-button";
    copyButton.textContent = "Salin jawaban";
    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(String(content));
        copyButton.textContent = "Tersalin!";
      } catch {
        copyButton.textContent = "Gagal menyalin";
      }
      setTimeout(() => { copyButton.textContent = "Salin jawaban"; }, 1600);
    });

    const pdfButton = document.createElement("button");
    pdfButton.type = "button";
    pdfButton.className = "copy-button pdf-button";
    pdfButton.textContent = "Unduh PDF";
    pdfButton.addEventListener("click", () => downloadAnswerAsPdf(content));

    actions.append(copyButton, pdfButton);
    messageContent.append(bubble, actions);
  } else {
    bubble.textContent = content;
    messageContent.appendChild(bubble);
  }

  row.appendChild(messageContent);
  chat.appendChild(row);
  scrollToEnd();
  return bubble;
}

function addTyping() {
  const row = document.createElement("div");
  row.className = "message-row assistant";
  row.innerHTML = `
    <div class="message-avatar">N</div>
    <div class="message-bubble">
      <div class="typing"><span></span><span></span><span></span></div>
    </div>
  `;
  chat.appendChild(row);
  scrollToEnd();
  return row;
}

function resizeTextarea() {
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`;
}

async function sendMessage(text) {
  const message = text.trim();
  if (!message) return;

  ensureActiveConversation(message);
  addMessage("user", message);
  messages.push({ role: "user", content: message });
  persistCurrentConversation();
  textarea.value = "";
  resizeTextarea();
  sendButton.disabled = true;
  textarea.disabled = true;

  const typing = addTyping();

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, messages })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Terjadi kesalahan.");

    typing.remove();
    addMessage("assistant", data.answer);
    messages.push({ role: "assistant", content: data.answer });
    persistCurrentConversation();
  } catch (error) {
    typing.remove();
    addMessage("assistant", `Maaf, saya tidak dapat menjawab sekarang. ${error.message}`);
  } finally {
    sendButton.disabled = false;
    textarea.disabled = false;
    textarea.focus();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(textarea.value);
});

textarea.addEventListener("input", resizeTextarea);
textarea.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage(textarea.value);
  }
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => sendMessage(button.dataset.prompt));
});

newChatButton.addEventListener("click", () => {
  messages.length = 0;
  activeConversationId = null;
  chat.replaceChildren(welcome);
  welcome.hidden = false;
  renderHistory();
  textarea.focus();
  sidebar.classList.remove("open");
  overlay.classList.remove("open");
});

menuButton.addEventListener("click", () => {
  sidebar.classList.toggle("open");
  overlay.classList.toggle("open");
});

overlay.addEventListener("click", () => {
  sidebar.classList.remove("open");
  overlay.classList.remove("open");
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    newChatButton.click();
  }
});

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();
    status.classList.toggle("online", data.aiConfigured);
    status.classList.toggle("error", !data.aiConfigured);
    status.querySelector("span:last-child").textContent =
      data.aiConfigured ? "AI terhubung" : "Mode demo aktif";
  } catch {
    status.classList.add("error");
    status.querySelector("span:last-child").textContent = "Server tidak terhubung";
  }
}

ensureMarkdownStyles();
renderHistory();
if (conversations.length > 0) {
  openConversation(conversations[0].id);
}
checkHealth();
