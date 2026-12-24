import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const port = Number(process.env.PORT || 3000);

// Load .env without an extra dependency. Existing environment variables win.
async function loadEnv() {
  try {
    const raw = await readFile(path.join(__dirname, ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const separator = trimmed.indexOf("=");
      if (separator < 1) continue;
      const key = trimmed.slice(0, separator).trim();
      let value = trimmed.slice(separator + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
await loadEnv();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error("Payload terlalu besar.");
  }
  return JSON.parse(body || "{}");
}

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(data));
}

function providerErrorMessage(status, providerMessage = "") {
  if (status === 400) return "Permintaan ke Gemini tidak valid. Periksa model dan format pesan.";
  if (status === 401 || status === 403) return "Gemini menolak API Key atau akses Free Tier untuk project ini. Periksa API Key, status project, dan ketersediaan model di Google AI Studio.";
  if (status === 404) return "Model Gemini tidak ditemukan atau tidak tersedia untuk project ini. Periksa nama model pada konfigurasi GEMINI_MODEL.";
  if (status === 429) return "Kuota gratis Gemini sedang habis atau batas permintaan tercapai. Coba lagi nanti.";
  if (status >= 500) return "Layanan Gemini sedang mengalami gangguan. Coba lagi beberapa saat.";
  return providerMessage ? `Gemini API gagal (${status}): ${providerMessage.slice(0, 240)}` : `Gemini API gagal (${status}).`;
}

async function callGemini(messages) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) return null;

  // Default model: Gemini 3.5 Flash-Lite. Change GEMINI_MODEL if AI Studio
  // shows a different model available to this project's Free tier.
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const systemPrompt = process.env.AI_SYSTEM_PROMPT ||
    "Anda adalah Nusa AI, asisten yang ramah, jelas, akurat, dan membantu. Jawab dalam bahasa Indonesia kecuali pengguna meminta bahasa lain. Jika tidak yakin, katakan dengan jujur.";

  const contents = messages.map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }]
  }));

  const result = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
      }),
      signal: AbortSignal.timeout(60000)
    }
  );

  const data = await result.json().catch(() => ({}));
  if (!result.ok) {
    const providerMessage = data?.error?.message || "";
    const error = new Error(providerErrorMessage(result.status, providerMessage));
    error.status = result.status;
    throw error;
  }

  const answer = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!answer) throw new Error("Gemini tidak mengembalikan teks. Coba kirim pertanyaan lain.");
  return answer;
}

function fallbackAnswer(question) {
  const text = question.trim();
  if (!text) return "Tulis pertanyaan terlebih dahulu.";
  if (/halo|hai|selamat pagi|selamat siang|selamat sore/i.test(text)) {
    return "Halo! Saya Nusa AI. Silakan tanyakan apa saja yang ingin Anda ketahui.";
  }
  if (/siapa kamu|nama kamu/i.test(text)) {
    return "Saya Nusa AI, asisten percakapan yang membantu menjawab pertanyaan dan menyelesaikan berbagai tugas.";
  }
  if (/terima kasih/i.test(text)) return "Sama-sama! Ada lagi yang bisa saya bantu?";
  return "Nusa AI belum terhubung ke Gemini. Pastikan GEMINI_API_KEY sudah diatur pada file .env di server, lalu jalankan ulang aplikasi.";
}

export async function createApp() {
  return http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

    if (request.method === "POST" && url.pathname === "/api/chat") {
      try {
        const payload = await readJson(request);
        const messages = Array.isArray(payload.messages)
          ? payload.messages
              .filter((item) => item && ["user", "assistant"].includes(item.role) && typeof item.content === "string")
              .slice(-20)
              .map((item) => ({ role: item.role, content: item.content.slice(0, 12000) }))
          : [];
        const question = typeof payload.message === "string" ? payload.message : messages.at(-1)?.content || "";
        if (!question.trim()) {
          sendJson(response, 400, { error: "Pesan tidak boleh kosong." });
          return;
        }
        const aiMessages = messages.length ? messages : [{ role: "user", content: question }];
        try {
          const answer = await callGemini(aiMessages);
          sendJson(response, 200, { answer: answer || fallbackAnswer(question) });
        } catch (error) {
          sendJson(response, error.status === 429 ? 429 : 502, { error: error.message });
        }
      } catch (error) {
        sendJson(response, 400, { error: error instanceof SyntaxError ? "Format JSON tidak valid." : error.message });
      }
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      sendJson(response, 200, {
        status: "ok",
        aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
        provider: "Gemini",
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
      });
      return;
    }

    if (request.method !== "GET") {
      sendJson(response, 405, { error: "Method tidak didukung." });
      return;
    }

    const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = path.resolve(publicDir, `.${requestedPath}`);
    if (!filePath.startsWith(publicDir + path.sep) || !existsSync(filePath)) {
      sendJson(response, 404, { error: "Halaman tidak ditemukan." });
      return;
    }
    try {
      const content = await readFile(filePath);
      response.writeHead(200, {
        "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
        "Cache-Control": "no-cache"
      });
      response.end(content);
    } catch {
      sendJson(response, 500, { error: "Gagal membaca berkas." });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await createApp();
  server.listen(port, "0.0.0.0", () => {
    console.log(`Nusa AI berjalan di http://localhost:${port}`);
  });
}
