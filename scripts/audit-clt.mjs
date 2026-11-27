// Laporan aturan CLT untuk konten bab 1–8 (daftar pekerjaan Tahap 2).
// Jalankan: npm run audit-clt
// Laporan ini TIDAK menggagalkan tes. Setelah Tahap 2 selesai, aturan yang sama
// dipindahkan ke `npm test` sebagai tes wajib.
import { materi } from '../src/data/materi.js'
import { contohSoal } from '../src/data/contohSoal.js'
import { latihan } from '../src/data/latihan.js'
import { bankPG, bankUraian } from '../src/data/kuis.js'
import { hitungKata, MAKS_KATA, MAKS_LANGKAH } from '../src/utils/clt.js'

const temuan = []
const catat = (lokasi, masalah) => temuan.push({ lokasi, masalah })

for (const b of materi) {
  for (const bag of b.bagian) {
    const n = hitungKata(`${bag.judul} ${bag.isi.join(' ')}`)
    if (n > MAKS_KATA) catat(`${b.id} › ${bag.judul}`, `${n} kata per layar (maks ${MAKS_KATA})`)
  }
  b.contoh.forEach((c, i) => {
    if (c.langkah.length > MAKS_LANGKAH) catat(`${b.id} › contoh ${i + 1}`, `${c.langkah.length} langkah (maks ${MAKS_LANGKAH})`)
  })
}
for (const [babId, daftar] of Object.entries(contohSoal)) {
  daftar.forEach((c, i) => {
    if (c.langkah.length > MAKS_LANGKAH) catat(`contoh ${babId} no ${i + 1}`, `${c.langkah.length} langkah (maks ${MAKS_LANGKAH})`)
  })
}
const soal = [...Object.values(latihan).flatMap((l) => [...l.pg, ...l.uraian]), ...bankPG, ...bankUraian]
const tanpaHint = soal.filter((q) => !q.hint).map((q) => q.id)
const tanpaKode = materi.filter((b) => !b.kode?.length).map((b) => b.id)

console.log('\n📋 Audit aturan CLT — bab 1–8\n')
for (const t of temuan) console.log(`  • ${t.lokasi}: ${t.masalah}`)
console.log(`\n  • ${tanpaHint.length} dari ${soal.length} soal latihan/kuis belum punya petunjuk (hint)`)
if (tanpaKode.length) console.log(`  • Bab tanpa kode temuan (materi prasyarat): ${tanpaKode.join(', ')}`)
console.log(`\nTotal: ${temuan.length} layar/contoh perlu dipecah, ${tanpaHint.length} soal perlu hint.\n`)
