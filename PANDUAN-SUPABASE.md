# Panduan Supabase — Asisten Belajar Online

> **Status 27-11-2026: SELESAI.** Project `dreamies-math-squad` (Singapore), tabel `kuota_asisten` terpasang,
> 4 secrets tersimpan, Edge Function `asisten` aktif di
> `https://axahvblcypxfoldxjfge.supabase.co/functions/v1/asisten` dan dipakai oleh link GitHub Pages.
>
> **Jika soal atau teks asisten diubah:** jalankan `npm run salin-supabase`, lalu
> `npx supabase functions deploy asisten --no-verify-jwt --use-api` (setelah login ulang jika token sudah kedaluwarsa).

Tujuan: Asisten Belajar (Gemini) bisa dipakai di link online
https://dwirevarahmadiniyah.github.io/aplikasi-web-/, termasuk dari HP siswa.

Yang dipindahkan ke Supabase:
- **Edge Function `asisten`** (TypeScript) — memakai mesin JavaScript yang sama dengan aplikasi.
- **Tabel `kuota_asisten`** (PostgreSQL, RLS aktif) — hanya kode acak perangkat + jumlah pesan per hari. Tanpa nama siswa.
- **Supabase Secrets** — tempat kunci Gemini. Kunci tidak pernah ada di kode atau GitHub.

> **Aturan aman:** token Supabase, kata sandi database, dan kunci Gemini **tidak pernah** dikirim ke chat.
> Ketik langsung di terminal. Jika terlanjur terkirim, hapus dan buat yang baru.

---

## Langkah 1 — Buat akun dan project (di browser)
1. Buka https://supabase.com → **Start your project** → **Continue with GitHub**.
   Jika muncul halaman **Your organizations**, klik **New organization** dulu:
   - **Name:** bebas, misalnya `dreamies-math`
   - **Type:** `Personal`
   - **Plan:** `Free - $0/month`
   - Klik **Create organization**.
2. Klik **New project**:
   - **Name:** `dreamies-math-squad`
   - **Database Password:** klik **Generate a password**, lalu **simpan sendiri** (misalnya di catatan pribadi). Jangan kirim ke chat.
   - **Region:** `Southeast Asia (Singapore)`
3. Klik **Create new project**, tunggu 1–2 menit.
4. Buka **Project Settings → General**. Salin **Project ID** (20 huruf kecil, misalnya `abcdefghijklmnopqrst`).
   Project ID **boleh** dikirim ke asisten (bukan rahasia).

## Langkah 2 — Buat access token (di browser)
1. Buka https://supabase.com/dashboard/account/tokens → **Generate new token**.
2. Nama: `laptop-praktikum` → **Generate token**.
3. Salin token (diawali `sbp_`). Token hanya tampil sekali.

## Langkah 3 — Login Supabase CLI (di terminal VS Code)
Ketik sendiri (ganti `sbp_xxxx` dengan tokenmu), lalu Enter:

```powershell
npx supabase login --token sbp_xxxx
```

Berhasil jika muncul tulisan *You are now logged in*.
Setelah itu, hapus tampilan terminal dengan perintah `cls`.

## Langkah 4 — Hubungkan project dan buat tabel (di terminal VS Code)
Ganti `<project-id>` dengan Project ID dari Langkah 1:

```powershell
npx supabase link --project-ref <project-id>
npx supabase db push
```

Saat diminta **Database password**, ketik kata sandi dari Langkah 1 (tulisan tidak terlihat saat diketik — itu normal), lalu Enter.
Saat ditanya *Do you want to push these migrations?*, ketik `Y` lalu Enter.

## Langkah 5 — Kabari asisten
Kirim ke asisten: **"Langkah 1–4 Supabase selesai, project ID saya: `<project-id>`"**.
Asisten lalu (setelah kamu izinkan):
1. Menyimpan kunci Gemini dari `apps/api/.env` ke **Supabase Secrets** (kunci tidak ditampilkan).
2. Mengirim Edge Function `asisten` ke Supabase.
3. Menghubungkan link GitHub Pages ke Edge Function, lalu push.

---

## Perintah yang dipakai asisten (untuk catatan)
| Perintah | Fungsi |
|---|---|
| `npm run salin-supabase` | Menyalin mesin JavaScript ke `supabase/functions/_shared` |
| `npx supabase secrets set --env-file <file>` | Menyimpan kunci Gemini dan pengaturan ke Secrets |
| `npx supabase functions deploy asisten --no-verify-jwt --use-api` | Mengirim Edge Function (tanpa Docker) |
| `npx supabase secrets list` | Melihat nama secrets (nilainya tidak ditampilkan) |

## Jika ada masalah
| Pesan | Solusi |
|---|---|
| `Access token not provided` / `Unauthorized` | Ulangi Langkah 2–3 (buat token baru) |
| `password authentication failed` | Kata sandi database salah. Reset di **Project Settings → Database → Reset database password** |
| `Cannot find project ref` | Periksa lagi Project ID (20 huruf kecil) |
| Asisten online menampilkan "Mode petunjuk bawaan" | Edge Function belum terkirim atau sedang bermasalah; aplikasi tetap bisa dipakai |
