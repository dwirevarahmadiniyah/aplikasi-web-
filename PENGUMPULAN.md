# Pengumpulan Tugas — DREAMIES MATH SQUAD

Mata kuliah: Algoritma dan Pemrograman · Dwi Reva Rahmadiniyah (2225250070) · 3E Pendidikan Matematika
Universitas Sultan Ageng Tirtayasa · 2026

## 1. Daftar yang dikumpulkan

| No | Yang dikumpulkan | Isi / tautan |
|---|---|---|
| 1 | **Link aplikasi** (bisa dibuka di HP dan laptop, bisa dipasang sebagai PWA) | https://dwirevarahmadiniyah.github.io/aplikasi-web-/ |
| 2 | **Link kode sumber (GitHub)** | https://github.com/dwirevarahmadiniyah/aplikasi-web- |
| 3 | **Instrumen penelitian** (dari dokumen sendiri, kirim langsung ke dosen, **jangan** diunggah ke GitHub) | Kisi-kisi, Kunci Jawaban & Pedoman Penskoran; Soal Mathematical Literacy (revisi); Hasil Uji Coba & Skoring |
| 4 | **Rencana modul** (tahap Design ADDIE) | `RENCANA_MODUL.md` di GitHub |
| 5 | **Kode temuan uji coba** (tahap Analysis ADDIE) | `content/temuan.json` di GitHub |
| 6 | **Bukti bantuan AI** (kejujuran akademik) | `RIWAYAT_BANTUAN.md` di GitHub |
| 7 | **Tangkapan layar** aplikasi (opsional, untuk laporan) | Beranda, Materi, Latihan, Literasi Soal 1–4, Asisten Belajar, Hasil Belajar |

## 2. Pemetaan ADDIE (untuk laporan)

| Tahap | Yang dilakukan | Bukti |
|---|---|---|
| **Analysis** | Uji coba 4 soal Mathematical Literacy (kelas VIII, 21-11-2026), skoring dengan pedoman, analisis kesulitan dan beban kognitif → 6 kode temuan (IL01, IL02, EL01, K01, K02, GL01) | Dokumen hasil uji coba, `content/temuan.json` |
| **Design** | Rencana 9 modul; setiap modul menjawab kode temuan; aturan CLT (≤ 70 kata per layar, ≤ 6 langkah, petunjuk + pembahasan); Asisten Belajar model RMT | `RENCANA_MODUL.md`, `content/rmt.json` |
| **Development** | Aplikasi PWA: 8 bab + modul Literasi Matematika (4 soal sesuai kisi-kisi, skor 0–10 per soal), latihan, kuis, petunjuk 84 soal, Asisten Belajar (Gemini) | Link aplikasi, kode di GitHub |
| **Implementation** | Diterbitkan di GitHub Pages; Asisten online lewat Supabase; uji coba penggunaan sebagai siswa | Link aplikasi |
| **Evaluation** | Tes otomatis: 66 tes konten/mesin JavaScript, 353 tes Python (pytest), 31 uji browser — semuanya lulus; mesin JavaScript dan Python terbukti identik | `npm run check`, GitHub Actions |

## 3. Hal yang perlu disampaikan dengan jujur
- **Aplikasi dikembangkan dengan bantuan AI** (Claude Code). Materi, soal Mathematical Literacy, pedoman penskoran, dan hasil uji coba berasal dari dokumen penelitian sendiri. Riwayat lengkap ada di `RIWAYAT_BANTUAN.md`.
- **Kode temuan** diturunkan dari analisis hasil uji coba (bagian C dokumen hasil uji coba), bukan dari transkrip wawancara terpisah.
- **Nama 6 tahap RMT** adalah operasionalisasi model Kinard & Kozulin untuk aplikasi ini; perlu dicocokkan dengan referensi dosen.
- **Penilaian**: bagian berupa angka/bentuk aljabar diperiksa otomatis oleh program (bukan AI); bagian penjelasan, cerita, dan kesimpulan **diperiksa guru** dengan rubrik.
- **Privasi**: aplikasi tidak menyimpan nama lengkap, e-mail, nomor HP, atau tanggal lahir siswa. Data belajar tersimpan di perangkat siswa.
- **Asisten Belajar** memakai kuota gratis Gemini; jika sedang penuh, asisten otomatis memakai petunjuk bawaan.

## 4. Contoh pesan untuk dosen

> Assalamu'alaikum warahmatullahi wabarakatuh.
>
> Selamat [pagi/siang], Bapak/Ibu [nama dosen]. Mohon maaf mengganggu waktunya.
> Saya Dwi Reva Rahmadiniyah, NIM 2225250070, kelas 3E Pendidikan Matematika, izin mengumpulkan tugas mata kuliah Algoritma dan Pemrograman berupa aplikasi pembelajaran Bentuk Aljabar untuk siswa SMP kelas VII–VIII, yang dirancang dari hasil uji coba Mathematical Literacy dan analisis beban kognitif dengan model ADDIE.
>
> 1. Link aplikasi: https://dwirevarahmadiniyah.github.io/aplikasi-web-/
> 2. Kode sumber: https://github.com/dwirevarahmadiniyah/aplikasi-web-
> 3. Terlampir: kisi-kisi dan pedoman penskoran, soal Mathematical Literacy (revisi), serta hasil uji coba dan skoring.
>
> Aplikasi berisi 8 bab materi, modul Literasi Matematika (4 soal sesuai kisi-kisi), latihan dan kuis dengan petunjuk, serta Asisten Belajar berbasis AI dengan model RMT yang membimbing tanpa memberikan jawaban akhir. Benar/salah jawaban diperiksa oleh program, sedangkan jawaban penjelasan diperiksa guru dengan rubrik.
>
> Dalam pengembangannya saya dibantu AI (Claude Code); riwayat bantuannya saya catat di file RIWAYAT_BANTUAN.md pada repositori. Materi, soal, dan data uji coba berasal dari penelitian saya sendiri.
>
> Mohon arahan dan masukannya, Bapak/Ibu. Terima kasih.
> Wassalamu'alaikum warahmatullahi wabarakatuh.
