# Rencana Modul — DREAMIES MATH SQUAD (CLT + ADDIE)

Status: **DISETUJUI 27-11-2026** · Tahap 1–6 dan 8 selesai (Tahap 7 Netlify dilewati, memakai GitHub Pages) · Disusun 27-11-2026
Sumber data: Kisi-kisi & Pedoman Penskoran, Soal Mathematical Literacy (revisi), Hasil Uji Coba & Skoring (21-11-2026).

## 1. Kode temuan (usulan, diturunkan dari "Hasil Uji Coba" bagian C)

Dokumen penelitian tidak memuat daftar kode wawancara, jadi kode di bawah ini adalah **usulan**
yang diturunkan langsung dari analisis hasil uji coba. Nama kode boleh diganti sesuai laporanmu.

| Kode | Jenis | Temuan (dari dokumen) | Sumber |
|---|---|---|---|
| IL01 | Beban intrinsik | Siswa belum merinci unsur suku (koefisien, variabel, pangkat) dan belum menyatakan syarat formal suku sejenis | Soal 1 · C.1, C.2 |
| IL02 | Beban intrinsik | Titik rawan tanda negatif saat membuka kurung, misalnya −2(y − 4) = −2y + 8 (sudah dikuasai, perlu dipertahankan) | Soal 3 · C.1, C.2 |
| EL01 | Beban ekstrinsik | Redaksi soal tanpa kalimat perintah eksplisit membuat siswa hanya menjawab "benar" | Soal 2 · C.2 |
| K01 | Kesulitan pemodelan | Siswa tidak mendefinisikan arti variabel x dan tidak menyusun model sendiri dari cerita | Soal 2 · C.1, C.3 |
| K02 | Kesulitan pemodelan | Siswa langsung menghitung angka tanpa menulis model umum K = 4(x + 2) dan tanpa memeriksa kewajaran (s > 0) | Soal 4 · C.1 |
| GL01 | Beban germane (kebiasaan) | Siswa tidak menulis "diketahui", definisi variabel, dan kalimat kesimpulan dengan satuan | Soal 3 & 4 · C.3 |

## 2. Rencana modul

Aplikasi yang sudah ada dikembangkan (8 bab tetap), ditambah 1 modul baru.

| Modul | Judul | Tujuan (siswa dapat …) | Kode |
|---|---|---|---|
| M1 | Pengenalan Bentuk Aljabar | menjelaskan arti variabel dalam konteks sehari-hari ("x = harga 1 pensil") | K01 |
| M2 | Unsur-Unsur & Suku Sejenis | merinci koefisien, variabel, pangkat tiap suku, lalu memutuskan sejenis/tidak dengan alasan | IL01 |
| M3 | Penjumlahan Bentuk Aljabar | menjumlahkan suku sejenis dan menulis hasil paling sederhana | IL01 |
| M4 | Pengurangan Bentuk Aljabar | mengurangkan bentuk aljabar dengan aturan tanda yang benar | IL02 |
| M5 | Perkalian Bentuk Aljabar | membuka kurung dengan sifat distributif, termasuk pengali negatif | IL02 |
| M6 | Pembagian Bentuk Aljabar | membagi suku dengan suku (materi prasyarat; tidak menjawab kode khusus) | — |
| M7 | Menyederhanakan Bentuk Aljabar | menyederhanakan secara runtut dan menutup dengan kalimat kesimpulan | IL02, GL01 |
| M8 | Penerapan dalam Kehidupan Sehari-hari | menyusun model dari cerita, menulis rumus umum sebelum substitusi, memeriksa kewajaran | K01, K02, EL01, GL01 |
| **M9 (baru)** | **Literasi Matematika** | mengerjakan 4 soal ML (Reasoning, Formulating, Employing, Interpreting) langkah demi langkah sesuai pedoman penskoran | semua |

Semua kode tercakup: IL01 (M2, M3), IL02 (M4, M5, M7), EL01 (M8), K01 (M1, M8), K02 (M8), GL01 (M7, M8).

### M9 — cara penilaian 4 soal ML
Setiap soal dipecah sesuai langkah di pedoman penskoran (skor 0–10, total 40, nilai = total ÷ 40 × 100).
- Bagian yang bisa diperiksa mesin (bentuk aljabar, angka) → diperiksa otomatis oleh kode, **bukan AI**.
  Contoh Soal 4: model `4(x + 2)` ✓, hasil `28` ✓.
- Bagian narasi (alasan, cerita, kesimpulan) → siswa mencentang daftar periksa dari rubrik, lalu **diperiksa guru**.
  Aplikasi tidak memberi skor palsu untuk bagian ini.
- Soal 2 ditulis dengan kalimat perintah eksplisit: *"Buatlah soal cerita … Tuliskan arti x!"* (menjawab EL01).

## 3. Fitur dari PDF (disesuaikan dengan aplikasi yang ada)

| Fitur | Rencana |
|---|---|
| Aturan CLT + tes otomatis | Maks 70 kata per layar, maks 6 langkah per contoh, setiap soal punya **petunjuk (hint)** dan **pembahasan**, kunci diterima pemeriksa |
| Kode temuan per modul | Ditampilkan di data materi dan diuji: semua kode harus tercakup |
| Petunjuk bertahap | Tombol "Minta Petunjuk" sebelum pembahasan (menjawab C.4: pemandu elaborasi, scaffolding model, pengingat kesimpulan) |
| Poin, streak, sasaran harian | Disimpan di perangkat |
| Glosarium | Istilah: variabel, koefisien, konstanta, suku, suku sejenis, distributif, … |
| Alat bantu | "Cek Suku Sejenis" dan "Kalkulator Substitusi" |
| Privasi | Login diubah menjadi **nama panggilan** + kelas (tanpa nama lengkap). Dokumen penelitian berisi nama siswa disimpan di folder `data-penelitian/` yang **tidak** diunggah ke GitHub |
| Asisten Belajar AI (RMT) | Tahap 4: backend kecil Python FastAPI di `apps/api`, Gemini, kunci hanya di `.env`. Mesin memeriksa jawaban; AI hanya menyusun kalimat bimbingan dan tidak pernah memberi jawaban akhir |
| Mesin penilai Python | Padanan Python (SymPy) dari mesin JavaScript, diuji dengan pytest agar hasil keduanya identik |
| CLAUDE.md, start.bat | Tahap 1 |

## 4. Keputusan (dikonfirmasi 27-11-2026)
1. **Kelas: VII dan VIII SMP.** Aplikasi ditujukan untuk kelas VII–VIII.
2. **Kode temuan** di bagian 1 **disetujui**.
3. **Tanpa dashboard guru.** Siswa cukup mengisi nama panggilan dan kelas. Data siswa tetap di perangkat,
   tidak ada database siswa. Akibatnya **papan peringkat bersama tidak dibuat** (butuh database);
   poin, streak, dan sasaran harian tetap ada untuk siswa sendiri.
4. **AI: Gemini**, kunci dari **Google AI Studio** (https://aistudio.google.com/apikey).
   Backend `apps/api` hanya untuk chatbot; kunci hanya di `.env` server.
