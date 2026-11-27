// =====================================================================
// Aturan Cognitive Load Theory (CLT) untuk konten — dipakai oleh tes otomatis.
// PADANAN PYTHON: apps/api/engine/clt.py
//  1. Maks 70 kata per layar
//  2. Maks 6 langkah per contoh/soal
//  3. Setiap soal/langkah punya petunjuk (hint) dan pembahasan (explain)
// =====================================================================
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
    // Satu layar = stimulus + judul + perintah langkah yang sedang dikerjakan
    const layar = hitungKata(`${soal.stimulus} ${l.judul} ${l.perintah}`)
    if (layar > MAKS_KATA) salah.push(`${l.id}: ${layar} kata di satu layar (maks ${MAKS_KATA})`)
    for (const f of ['hint', 'explain']) {
      const n = hitungKata(l[f])
      if (n > MAKS_KATA) salah.push(`${l.id}.${f}: ${n} kata (maks ${MAKS_KATA})`)
    }
    if (l.tipe === 'manual' && !l.rubrik?.length) salah.push(`${l.id}: soal manual tanpa rubrik`)
    const totalRubrik = Math.max(0, ...(l.rubrik ?? []).map((r) => r.skor))
    if (totalRubrik !== l.maks) salah.push(`${l.id}: skor rubrik tertinggi ${totalRubrik} ≠ maks ${l.maks}`)
  }
  return salah
}
