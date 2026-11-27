"""Mengecek apakah kunci AI di apps/api/.env sudah bisa dipakai.

Jalankan dari folder proyek:  npm run cek-ai
Kunci TIDAK pernah ditampilkan di layar.
"""
import sys
from pathlib import Path

from dotenv import load_dotenv

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
load_dotenv(Path(__file__).resolve().parent / ".env")

import asisten  # noqa: E402  (dibaca setelah .env dimuat)

p = asisten.penyedia_aktif()
if p is None:
    print("❌ Kunci AI belum diisi.")
    print("   Buka file apps/api/.env, isi GEMINI_API_KEY= dengan kunci dari https://aistudio.google.com/apikey, lalu simpan.")
    raise SystemExit(1)

print(f"🔑 Kunci {p['nama']} ditemukan (tidak ditampilkan). Model yang dicoba: {', '.join(p['model'])}")
try:
    balasan = asisten.panggil_ai(
        [
            {"role": "system", "content": "Jawab dengan satu kalimat pendek berbahasa Indonesia."},
            {"role": "user", "content": "Sapa siswa SMP yang sedang belajar aljabar."},
        ]
    )
    print("✅ AI tersambung. Contoh balasan:", balasan[:200])
except Exception as e:  # tampilkan jenis masalah tanpa membocorkan kunci
    pesan = str(e)
    if "400" in pesan or "401" in pesan or "403" in pesan:
        print("❌ Kunci ditolak. Periksa lagi isinya (tanpa spasi atau tanda kutip).")
    elif "404" in pesan:
        print("❌ Model tidak ditemukan. Kosongkan AI_MODEL di .env agar memakai daftar model bawaan.")
    elif "429" in pesan or "503" in pesan:
        print("❌ Semua model Gemini sedang sibuk atau batas gratis habis. Coba lagi beberapa menit lagi.")
    else:
        print("❌ Gagal menghubungi AI:", type(e).__name__, "-", pesan[:150])
    raise SystemExit(1)
