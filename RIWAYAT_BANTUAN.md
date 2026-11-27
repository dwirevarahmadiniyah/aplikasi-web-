# Riwayat Bantuan AI (Claude Code)

Catatan setiap permintaan dan ringkasan jawaban asisten AI selama pengembangan
DREAMIES MATH SQUAD. Dibuat untuk kejujuran akademik: aplikasi ini dikembangkan
dengan bantuan AI (Claude Code).

| No | Tanggal | Permintaan | Ringkasan jawaban / hasil |
|---|---|---|---|
| 1 | s.d. 13-11-2026 | Membuat aplikasi belajar Bentuk Aljabar (React + Vite, PWA), 7 karakter chibi, halaman Materi, Contoh, Latihan, Kuis, Hasil, Profil | Aplikasi dibuat lengkap: 8 bab, contoh soal, latihan 3 PG + 3 uraian per bab, kuis 10 PG + 5 uraian acak, pemeriksa jawaban aljabar otomatis, tes konten dan uji browser |
| 2 | 13-11-2026 | Beri jarak antara progress bar dan kotak angka | Jarak ditambahkan di halaman Hasil dan Profil |
| 3 | 13-11-2026 | Ganti login Google dengan login nama dan kelas | Login Google (Firebase) dihapus; diganti formulir nama + kelas yang disimpan di perangkat |
| 4 | 13-11-2026 | Unggah ke GitHub | Proyek diunggah ke github.com/dwirevarahmadiniyah/aplikasi-web- |
| 5 | 13-11-2026 | Minta link aplikasi web | Ditambahkan deploy otomatis GitHub Pages; pengaturan Source perlu diubah ke "GitHub Actions" oleh pemilik repo |
| 6 | 27-11-2026 | Ikuti cara kerja PDF "Prompt Membuat Aplikasi Belajar Matematika Berbasis Beban Kognitif + Asisten AI" | Dipilih: kembangkan aplikasi yang ada (tidak membuat ulang), Asisten Belajar AI (RMT) wajib. Menunggu data penelitian (kode wawancara, soal Mathematical Literacy, arahan dosen) sebelum menyusun rencana modul |
| 7 | 27-11-2026 | Minta urutan langkah selanjutnya | Disusun daftar langkah sesuai tahapan PDF; link GitHub Pages dicek dan sudah tampil benar |
| 8 | 27-11-2026 | Mengirim data penelitian (kisi-kisi, soal ML revisi, hasil uji coba) | Disusun draf RENCANA_MODUL.md: 6 kode temuan usulan dari hasil uji coba, 9 modul (8 bab + modul Literasi Matematika), fitur dari PDF. Menunggu persetujuan dan konfirmasi 4 hal |
| 9 | 27-11-2026 | Menjawab 4 konfirmasi: kelas VII dan VIII, kode temuan setuju, tanpa dashboard guru, AI Gemini (Google AI Studio) | RENCANA_MODUL.md diperbarui; papan peringkat bersama dihapus dari rencana karena tanpa database |
| 10 | 27-11-2026 | "Rencana modul saya setujui." — Tahap 1 (Kerangka) | Dibuat: kode temuan (content/temuan.json) dan field `kode` di bab 1–8; modul M9 Literasi Matematika dengan Soal 4 sebagai contoh (4 langkah, petunjuk, pembahasan, rubrik); mesin pemeriksa langkah JS + padanan Python (SymPy, parser tanpa eval) dengan kasus uji bersama; backend FastAPI (kolom rahasia tidak dikirim sebelum menjawab); aturan CLT diuji; login menjadi nama panggilan; CLAUDE.md, start.bat, audit CLT. Tes: 43 JS, 72 pytest, 27 uji browser lulus |
| 11 | 27-11-2026 | Minta urutan langkah dan penjelasan login yang dipakai | Dijelaskan urutan: coba Tahap 1, izin push, Tahap 2–8; login aplikasi = nama panggilan + kelas; akun lain: GitHub (push), Google (AI Studio, Tahap 4), Supabase/Netlify (Tahap 6–7) |
| 12 | 27-11-2026 | "boleh push" | Hasil Tahap 1 diunggah ke GitHub; GitHub Pages diperbarui otomatis |
