// Laporan aturan CLT untuk konten bab 1–8. Jalankan: npm run audit-clt
// Aturan yang sama dijalankan sebagai tes wajib di `npm test`.
import { materi } from '../src/data/materi.js'
import { contohSoal } from '../src/data/contohSoal.js'
import { latihan } from '../src/data/latihan.js'
import { bankPG, bankUraian } from '../src/data/kuis.js'
import { auditKonten } from '../src/utils/clt.js'

const soal = [...Object.values(latihan).flatMap((l) => [...l.pg, ...l.uraian]), ...bankPG, ...bankUraian]
const salah = auditKonten({ materi, contohSoal, soal })
console.log('\n📋 Audit aturan CLT — bab 1–8\n')
salah.forEach((s) => console.log('  •', s))
console.log(salah.length ? `\n${salah.length} pelanggaran.\n` : `  ✅ Lolos: ${materi.length} bab, ${soal.length} soal latihan/kuis, semua punya petunjuk dan pembahasan.\n`)
const tanpaKode = materi.filter((b) => !b.kode?.length).map((b) => b.id)
if (tanpaKode.length) console.log(`  Catatan: bab tanpa kode temuan (materi prasyarat): ${tanpaKode.join(', ')}\n`)
