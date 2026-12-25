
import { createApp } from "../server.js";

const appPromise = createApp();

export default async function handler(req, res) {
  try {
    const app = await appPromise;
    app.emit("request", req, res);
  } catch (error) {
    console.error("Vercel function error:", error);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      error: "Terjadi kesalahan pada server."
    }));
  }
}
