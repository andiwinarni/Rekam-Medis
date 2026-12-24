# Nusa AI – Gemini Free Tier

Versi ini mempertahankan tampilan HTML/CSS/JavaScript Nusa AI dan mengganti backend OpenAI menjadi Gemini API.

## Persyaratan
- Node.js 18 atau lebih baru
- API Key Gemini dari Google AI Studio
- Project Google AI Studio yang memang memenuhi syarat Free Tier

## Menjalankan di komputer
1. Ekstrak folder proyek.
2. Salin `.env.example` menjadi `.env`.
3. Buka `.env`, ganti nilai `GEMINI_API_KEY` dengan API Key Gemini Anda. Jangan kirim atau unggah `.env` ke GitHub.
4. Jika model `gemini-3.5-flash-lite` tidak tersedia untuk project Anda, ubah `GEMINI_MODEL` ke nama model yang tercantum tersedia pada halaman Rate limits/Models di AI Studio.
5. Buka terminal pada folder proyek, jalankan `npm start`.
6. Buka `http://localhost:3000`.

## Tes
Jalankan `npm test` untuk menguji homepage, health endpoint, dan validasi pesan kosong.

## Penting
- GitHub Pages hanya menyajikan file statis; ia tidak menjalankan `server.js`. Untuk chat AI, deploy seluruh aplikasi ke hosting yang mendukung Node.js (atau jalankan lokal).
- API Key hanya disimpan di `.env` pada server. Jangan menaruhnya di `public/app.js`, HTML, CSS, atau repository publik.
- Free Tier bukan jaminan pemakaian tanpa batas. Kuota, model yang tersedia, dan kelayakan gratis ditentukan Google. Jika API mengembalikan 403/429, ikuti pesan error dan cek status Free Tier/limit di AI Studio; jangan aktifkan billing jika memang tidak ingin membayar.
