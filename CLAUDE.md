# CLAUDE.md — DREAMIES MATH SQUAD

Aplikasi belajar (PWA) **Bentuk Aljabar** untuk siswa SMP kelas **VII–VIII**, dirancang dari hasil
uji coba Mathematical Literacy dan analisis beban kognitif (Cognitive Load Theory) dengan model ADDIE.
Pembuat: mahasiswa Pendidikan Matematika (tugas kuliah). Pengguna adalah pemula di terminal Windows:
jelaskan dengan bahasa sederhana dan tulis perintah lengkap yang tinggal disalin.

## Struktur
- `src/` — frontend React + Vite (PWA). Data bab 1–8 di `src/data/`, mesin penilai JS di `src/utils/`.
- `content/` — konten JSON: `temuan.json` (kode temuan), `m9-literasi.json` (modul Literasi Matematika).
- `apps/api/` — backend Python FastAPI. Mesin penilai Python di `apps/api/engine/`, tes pytest di `apps/api/tests/`.
- `tests/fixtures/mesin-kasus.json` — kasus uji BERSAMA untuk mesin JS dan Python.
- `RENCANA_MODUL.md` — rencana modul yang disetujui · `RIWAYAT_BANTUAN.md` — log permintaan & jawaban.

## Perintah
| Perintah | Fungsi |
|---|---|
| `start.bat` (klik dua kali) | Menjalankan aplikasi di http://localhost:5173 |
| `npm test` | Tes konten, kunci jawaban, aturan CLT, kode temuan, kasus bersama mesin JS |
| `npm run test:api` | pytest backend + mesin Python (kasus bersama yang sama) |
| `npm run audit-clt` | Laporan aturan CLT untuk bab 1–8 (aturan yang sama juga tes wajib di `npm test`) |
| `npm run check` | Semua tes + build + uji browser |
| `npm run kasus-uraian` | Membuat ulang kasus penilaian latihan/kuis untuk mesin Python (wajib setelah mengubah soal) |
| `npm run kasus-asisten` | Membuat ulang skenario asisten tanpa AI dari mesin Python (wajib setelah mengubah teks asisten) |
| `npm run cek-ai` | Mengecek kunci Gemini di `apps/api/.env` (kunci tidak ditampilkan) |
| Backend | `cd apps\api` lalu `.venv\Scripts\python -m uvicorn main:app --reload --port 8000` |

Pertama kali menyiapkan backend: `cd apps\api`, `py -3 -m venv .venv`, `.venv\Scripts\python -m pip install -r requirements.txt`.

## ATURAN WAJIB
1. Benar/salah SELALU diperiksa kode deterministik (JS `src/utils/` dan Python `apps/api/engine/` dengan SymPy), BUKAN oleh AI.
2. Kunci jawaban tidak boleh terkirim ke peramban sebelum siswa menjawab. Kolom rahasia: `kunci`, `nilai`, `cek`, `explain`, `rubrik` (`KOLOM_RAHASIA` di `apps/api/main.py`). `contohFormat` tidak boleh sama dengan kunci (diuji).
3. Masukan rumus lewat parser dengan daftar karakter yang diizinkan; dilarang `eval`/`sympify` langsung.
4. Aturan CLT, divalidasi tes: maks 70 kata per layar, maks 6 langkah per contoh/soal, setiap soal punya `hint` dan `explain`, kunci harus diterima pemeriksa.
5. Setiap modul mencantumkan kode temuan (`kode`) yang dijawabnya; semua kode di `content/temuan.json` harus tercakup.
6. Privasi anak: tidak menyimpan e-mail, nomor HP, tanggal lahir, atau nama lengkap. Login = nama panggilan + kelas, disimpan di perangkat. Dokumen penelitian (berisi nama siswa) hanya di `data-penelitian/` (di-.gitignore).
7. Bahasa Indonesia sederhana untuk siswa 13–14 tahun; angka format Indonesia (koma desimal, titik ribuan); status benar/salah selalu ikon + teks, bukan warna saja.
8. Dua mesin (Python dan JavaScript) harus identik; setiap perubahan diterapkan di keduanya. Pasangan: algebra.js↔aljabar.py, literasi.js↔literasi.py, grading.js↔penilaian.py, clt.js↔clt.py, asisten.js↔asisten.py (tanpa AI). Fixture: `tests/fixtures/` (mesin-kasus, uraian-kasus, asisten-kasus). Teks asisten bersama di `content/rmt.json`.
9. Jangan mengarang data penelitian. Soal manual (penjelasan) tidak diberi skor otomatis palsu; diperiksa guru dengan rubrik.

## Asisten Belajar AI (Tahap 4) — `apps/api/asisten.py`, `src/components/Asisten.jsx`, `content/rmt.json`
Model RMT (Kinard & Kozulin): 6 tahap, satu langkah per giliran, petunjuk 3 tingkat, tidak pernah memberi jawaban akhir.
Gemini lewat endpoint kompatibel OpenAI; kunci HANYA dari `apps/api/.env` (`GEMINI_API_KEY`), tidak pernah di frontend atau GitHub.
Mesin memeriksa jawaban tiap langkah; AI hanya menyusun kalimat bimbingan. Balasan AI yang membocorkan jawaban dibuang
(`memuat_jawaban` / `memuatJawaban`, kasus `bocor` di fixture). Kuota harian per siswa (`KUOTA_HARIAN`, siswa_id = kode acak perangkat).
AI tidak pernah menerima kunci, nilai, pembahasan, atau rubrik. Tanpa kunci/AI gagal → teks bawaan (3 tingkat: tahap RMT, `hint`, `hint3`).
Anti-pengulangan: riwayat percakapan dikirim (maks 20 pesan, AI menerima 8 terakhir), tingkat petunjuk naik otomatis tiap giliran,
balasan yang sudah pernah diucapkan dibuang, `contohSerupa` per langkah, `diagnosis()` menunjuk bagian jawaban yang perlu dicek tanpa nilainya.
Cek kunci: `npm run cek-ai`. Saat `npm run dev`, `/api` diteruskan ke port 8000 (vite.config.js); versi online memakai `VITE_ASISTEN_URL` dari `.env.production` (Supabase Edge Function).

## Supabase (Tahap 6) — `supabase/`, panduan di `PANDUAN-SUPABASE.md`
- `functions/asisten/index.ts` (Deno) menyambungkan `handler.js` (logika, diuji Node) ke Secrets dan database.
- `functions/_shared/` = SALINAN mesin JS + content (`npm run salin-supabase`; `npm test` gagal jika berbeda).
- `migrations/…_kuota_asisten.sql`: tabel `kuota_asisten` (RLS aktif tanpa policy, revoke anon/authenticated), fungsi `pakai_kuota()` hanya untuk service_role.
- Secrets: `GEMINI_API_KEY`, `ALLOWED_ORIGINS`, `KUOTA_HARIAN`, `KUOTA_GLOBAL`. Deploy: `npx supabase functions deploy asisten --no-verify-jwt --use-api`.
- Frontend online membaca `VITE_ASISTEN_URL` (file `.env.production`); tanpa itu → petunjuk bawaan.

## Cara kerja
- Satu tahap per pesan; setiap tahap: kode + tes yang 100% lolos (`npm run check`).
- Minta izin sebelum push ke GitHub, deploy, atau mengubah layanan online.
- Catat setiap permintaan dan ringkasan jawaban di `RIWAYAT_BANTUAN.md`.
