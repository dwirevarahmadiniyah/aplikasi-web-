// Membuat tests/fixtures/uraian-kasus.json dari SEMUA soal latihan dan kuis.
// Hasil penilaian dihitung mesin JavaScript (src/utils/grading.js);
// mesin Python (apps/api/engine/penilaian.py) diuji harus memberi status yang sama.
// Jalankan: npm run kasus-uraian   (npm test akan gagal jika file ini belum diperbarui)
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { latihan } from '../src/data/latihan.js'
import { bankPG, bankUraian } from '../src/data/kuis.js'
import { gradePG, gradeUraian, summarize } from '../src/utils/grading.js'

export function buatKasus() {
  const uraian = [...Object.values(latihan).flatMap((l) => l.uraian), ...bankUraian]
  const pg = [...Object.values(latihan).flatMap((l) => l.pg), ...bankPG]
  const kasusUraian = []
  for (const q of uraian) {
    const jawaban =
      q.tipe === 'manual'
        ? ['Menurut saya karena pangkatnya berbeda.', '']
        : q.tipe === 'angka'
          ? [q.kunci, String(q.nilai), `${q.nilai} + 1`, 'x', '', '??']
          : [q.kunci, q.kunci.replace(/\s+/g, ''), `(${q.kunci}) * 1`, `${q.kunci} + 1`, '', '??']
    for (const j of jawaban) {
      const soal = { id: q.id, tipe: q.tipe, kunci: q.kunci, ...(q.tipe === 'angka' ? { nilai: q.nilai } : {}) }
      kasusUraian.push({ soal, jawaban: j, status: gradeUraian(q, j).status })
    }
  }
  const kasusPG = pg.flatMap((q) => [null, 0, 1, 2, 3].map((p) => ({ soal: { id: q.id, jawaban: q.jawaban }, pilihan: p, status: gradePG(q, p).status })))
  const contohRekap = [
    ['benar', 'benar', 'salah', 'kosong', 'manual'],
    ['benar', 'setara', 'format', 'kosong'],
    ['kosong', 'kosong'],
    ['manual'],
  ].map((daftar) => {
    const hasil = daftar.map((status) => (status === 'manual' ? { status, manual: true } : { status }))
    return { hasil, rekap: summarize(hasil) }
  })
  return {
    keterangan: 'Dibuat oleh scripts/kasus-uraian.mjs dari semua soal latihan dan kuis. Mesin Python harus memberi hasil yang sama.',
    uraian: kasusUraian,
    pg: kasusPG,
    rekap: contohRekap,
  }
}

export const LOKASI = new URL('../tests/fixtures/uraian-kasus.json', import.meta.url)

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = buatKasus()
  fs.writeFileSync(LOKASI, JSON.stringify(data, null, 2) + '\n')
  console.log(`Tersimpan: ${data.uraian.length} kasus uraian, ${data.pg.length} kasus PG, ${data.rekap.length} contoh rekap`)
}
