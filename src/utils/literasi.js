// =====================================================================
// Pemeriksa langkah soal Literasi Matematika (modul M9).
// PADANAN PYTHON: apps/api/engine/literasi.py — setiap perubahan di sini
// WAJIB diterapkan juga di sana (diuji dengan tests/fixtures/mesin-kasus.json).
//
// Benar/salah SELALU ditentukan kode ini, bukan AI.
//  ekspresi -> benar jika SETARA dengan kunci (4(x + 2) dan 4x + 8 sama-sama benar);
//              jika langkah.sederhana = true, harus juga ditulis paling sederhana
//              (setara tetapi belum dijabarkan -> status 'setara', skor 0)
//  angka    -> benar jika bernilai sama dengan `nilai` (satuan & Rp boleh ditulis)
//  manual   -> tidak diberi skor otomatis; diperiksa guru memakai rubrik
// =====================================================================
import { tryParse, isSimplified } from './algebra.js'

export function periksaLangkah(langkah, jawaban) {
  const text = String(jawaban ?? '').trim()
  if (!text) return { status: 'kosong', skor: 0 }
  if (langkah.tipe === 'manual') return { status: 'manual', skor: null }
  const siswa = tryParse(text)
  if (!siswa) return { status: 'format', skor: 0 }
  if (langkah.tipe === 'angka') {
    const benar = siswa.isConstant() && Math.abs(siswa.constantValue() - langkah.nilai) < 1e-6
    return benar ? { status: 'benar', skor: langkah.maks } : { status: 'salah', skor: 0 }
  }
  const kunci = tryParse(langkah.kunci)
  if (kunci && siswa.equals(kunci)) {
    if (langkah.sederhana && !isSimplified(text)) return { status: 'setara', skor: 0 }
    return { status: 'benar', skor: langkah.maks }
  }
  return { status: 'salah', skor: 0 }
}

/** Rekap skor satu soal. `hasil` = { [langkahId]: hasil periksaLangkah } */
export function rekapSoal(soal, hasil) {
  let otomatis = 0
  let maksOtomatis = 0
  let maksManual = 0
  let manualTerisi = 0
  for (const l of soal.langkah) {
    const h = hasil[l.id]
    if (l.tipe === 'manual') {
      maksManual += l.maks
      if (h?.status === 'manual') manualTerisi++
    } else {
      maksOtomatis += l.maks
      otomatis += h?.skor ?? 0
    }
  }
  return { otomatis, maksOtomatis, maksManual, manualTerisi, maks: maksOtomatis + maksManual }
}

/* ------------------------------------------------------------------
 * Penyaring kebocoran jawaban (dipakai untuk petunjuk dan balasan AI).
 * PADANAN PYTHON: memuat_jawaban() di apps/api/engine/literasi.py.
 * Teks dianggap membocorkan jawaban jika:
 *  - memuat tulisan kunci salah satu langkah otomatis soal itu, atau
 *  - memuat potongan matematika yang SETARA dengan kunci dan sudah
 *    paling sederhana (mis. "11 + 4y" untuk kunci 4y + 11), atau
 *  - memuat bilangan/hitungan yang bernilai sama dengan jawaban angka.
 * ------------------------------------------------------------------ */
const ringkas = (s) => String(s ?? '').toLowerCase().replace(/[−–—]/g, '-').replace(/\s+/g, '')
const TOKEN_MAT = /^[0-9a-z().,²³^*/·×+\-−]+$/
const KATA = /^[a-z]{2,}[.,]?$/

export function potonganMatematika(teks) {
  const hasil = []
  let run = []
  const tutup = () => {
    if (run.length) {
      const c = run.join(' ').replace(/^[.,]+|[.,]+$/g, '')
      if (/[0-9]/.test(c)) hasil.push(c)
    }
    run = []
  }
  for (const tok of String(teks ?? '').toLowerCase().split(/\s+/)) {
    if (tok && TOKEN_MAT.test(tok) && !KATA.test(tok)) run.push(tok)
    else tutup()
  }
  tutup()
  return hasil
}

export function memuatJawaban(teks, soal) {
  const otomatis = soal.langkah.filter((l) => l.tipe !== 'manual')
  const t = ringkas(teks)
  for (const l of otomatis) {
    const k = ringkas(l.kunci)
    if (k.length >= 3 && t.includes(k)) return true
  }
  for (const c of potonganMatematika(teks)) {
    const p = tryParse(c)
    if (!p) continue
    for (const l of otomatis) {
      if (l.tipe === 'angka') {
        if (p.isConstant() && Math.abs(p.constantValue() - l.nilai) < 1e-6) return true
      } else {
        const k = tryParse(l.kunci)
        if (k && p.equals(k) && isSimplified(c)) return true
      }
    }
  }
  return false
}
