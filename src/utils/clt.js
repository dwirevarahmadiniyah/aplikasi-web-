// =====================================================================
// Aturan Cognitive Load Theory (CLT) untuk konten — dipakai oleh tes otomatis.
// PADANAN PYTHON: apps/api/engine/clt.py
//  1. Maks 70 kata per layar
//  2. Maks 6 langkah per contoh/soal
//  3. Setiap soal/langkah punya petunjuk (hint) dan pembahasan (explain)
// =====================================================================
import { memuatJawaban } from './literasi.js'

export const MAKS_KATA = 70
export const MAKS_LANGKAH = 6

export const hitungKata = (teks) => String(teks ?? '').trim().split(/\s+/).filter(Boolean).length

/** Memeriksa satu soal modul literasi. Mengembalikan daftar pelanggaran (kosong = lolos). */
export function cekSoalLiterasi(soal) {
  const salah = []
  if (!soal.langkah?.length) salah.push(`${soal.id}: belum punya langkah`)
  if (soal.langkah?.length > MAKS_LANGKAH) salah.push(`${soal.id}: ${soal.langkah.length} langkah (maks ${MAKS_LANGKAH})`)
  for (const l of soal.langkah ?? []) {
    if (!l.hint) salah.push(`${l.id}: tanpa petunjuk (hint)`)
    if (!l.explain) salah.push(`${l.id}: tanpa pembahasan (explain)`)
    if (!l.hint3) salah.push(`${l.id}: tanpa petunjuk tingkat 3 (hint3)`)
    if (!l.contohSerupa) salah.push(`${l.id}: tanpa contoh soal serupa (contohSerupa)`)
    for (const f of ['hint', 'hint3', 'contohSerupa', 'contohFormat']) if (l[f] && memuatJawaban(l[f], soal)) salah.push(`${l.id}.${f}: membocorkan jawaban`)
    // Satu layar = stimulus + judul + perintah langkah yang sedang dikerjakan
    const layar = hitungKata(`${soal.stimulus} ${l.judul} ${l.perintah}`)
    if (layar > MAKS_KATA) salah.push(`${l.id}: ${layar} kata di satu layar (maks ${MAKS_KATA})`)
    for (const f of ['hint', 'hint3', 'contohSerupa', 'explain']) {
      const n = hitungKata(l[f])
      if (n > MAKS_KATA) salah.push(`${l.id}.${f}: ${n} kata (maks ${MAKS_KATA})`)
    }
    if (l.tipe === 'manual' && !l.rubrik?.length) salah.push(`${l.id}: soal manual tanpa rubrik`)
    const totalRubrik = Math.max(0, ...(l.rubrik ?? []).map((r) => r.skor))
    if (totalRubrik !== l.maks) salah.push(`${l.id}: skor rubrik tertinggi ${totalRubrik} ≠ maks ${l.maks}`)
  }
  return salah
}

const ringkas = (s) => String(s ?? '').toLowerCase().replace(/[−–—]/g, '-').replace(/[\s.]/g, '')

/**
 * Audit konten bab 1–8: layar materi, contoh, soal latihan/kuis.
 * Mengembalikan daftar pelanggaran (kosong = lolos). Dipakai `npm test` dan `npm run audit-clt`.
 */
export function auditKonten({ materi, contohSoal, soal }) {
  const salah = []
  for (const b of materi) {
    for (const bag of b.bagian) {
      const n = hitungKata(`${bag.judul} ${bag.isi.join(' ')}`)
      if (n > MAKS_KATA) salah.push(`${b.id} › ${bag.judul}: ${n} kata per layar`)
    }
    b.contoh.forEach((c, i) => {
      if (c.langkah.length > MAKS_LANGKAH) salah.push(`${b.id} › contoh ${i + 1}: ${c.langkah.length} langkah`)
      const n = hitungKata(c.langkah.map((l) => `${l.teks} ${l.hasil ?? ''} ${l.alasan ?? ''}`).join(' '))
      if (n > MAKS_KATA) salah.push(`${b.id} › contoh ${i + 1}: ${n} kata`)
    })
  }
  for (const [babId, daftar] of Object.entries(contohSoal)) {
    daftar.forEach((c, i) => {
      if (c.langkah.length > MAKS_LANGKAH) salah.push(`contoh ${babId} no ${i + 1}: ${c.langkah.length} langkah`)
      const n = hitungKata(c.langkah.map((l) => `${l.teks} ${l.alasan ?? ''}`).join(' '))
      if (n > MAKS_KATA) salah.push(`contoh ${babId} no ${i + 1}: ${n} kata`)
    })
  }
  for (const q of soal) {
    if (!q.hint) salah.push(`${q.id}: tanpa petunjuk (hint)`)
    if (!q.pembahasan) salah.push(`${q.id}: tanpa pembahasan (explain)`)
    if (hitungKata(q.hint) > MAKS_KATA) salah.push(`${q.id}: petunjuk terlalu panjang`)
    if (hitungKata(`${q.soal} ${(q.pilihan ?? []).join(' ')}`) > MAKS_KATA) salah.push(`${q.id}: soal terlalu panjang`)
    const p = q.pembahasan
    if (p && hitungKata([p.konsep, ...p.langkah, p.alasan].join(' ')) > MAKS_KATA) salah.push(`${q.id}: pembahasan terlalu panjang`)
    if (p && p.langkah.length > MAKS_LANGKAH) salah.push(`${q.id}: pembahasan lebih dari ${MAKS_LANGKAH} langkah`)
    // Petunjuk tidak boleh memuat jawaban akhir
    const kunci = q.pilihan ? q.pilihan[q.jawaban] : q.tipe !== 'manual' ? q.kunci : null
    if (kunci && ringkas(kunci).length >= 3 && ringkas(q.hint).includes(ringkas(kunci))) salah.push(`${q.id}: petunjuk membocorkan jawaban "${kunci}"`)
  }
  return salah
}
