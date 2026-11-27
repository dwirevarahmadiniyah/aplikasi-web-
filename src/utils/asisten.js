// =====================================================================
// Asisten Belajar TANPA SERVER (petunjuk bawaan, tanpa AI).
// PADANAN PYTHON: apps/api/asisten.py (tentukan_tahap, tentukan_tingkat,
// diagnosis, jawaban_bawaan). Hasil keduanya diuji SAMA PERSIS dengan
// tests/fixtures/asisten-kasus.json. Setiap perubahan WAJIB diterapkan di keduanya.
// Teks status, penutup, dan tahap RMT dibaca dari content/rmt.json (bersama).
// =====================================================================
import rmt from '../../content/rmt.json' with { type: 'json' }
import { tryParse } from './algebra.js'
import { periksaLangkah } from './literasi.js'

const TAHAP = Object.fromEntries(rmt.tahap.map((t) => [t.id, t]))
const STATUS_MESIN = rmt.statusMesin
const PENUTUP = rmt.penutup

export function tentukanTahap(tahap, status) {
  tahap = Math.max(1, Math.min(6, tahap))
  let sekarang = tahap
  if (['salah', 'setara', 'format'].includes(status)) sekarang = 4
  else if (['benar', 'manual'].includes(status)) sekarang = Math.max(5, tahap)
  let berikut
  if (sekarang < 3) berikut = sekarang + 1
  else if (sekarang === 3) berikut = 4
  else if (sekarang === 4) berikut = 4 // tetap melaksanakan sampai mesin menyatakan benar
  else berikut = 6
  return [sekarang, berikut]
}

export function tentukanTingkat(tingkatDiminta, riwayat) {
  const giliranSebelumnya = riwayat.filter((m) => m.peran === 'siswa').length
  return Math.max(1, Math.min(3, Math.max(tingkatDiminta, 1 + giliranSebelumnya)))
}

function namaSuku(kunci) {
  if (kunci === '') return 'angka tanpa huruf (konstanta)'
  return 'suku ' + kunci.replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\*/g, '')
}

const urutkan = (daftar) =>
  [...daftar].sort((a, b) => {
    const ka = [a === '' ? 1 : 0, namaSuku(a)]
    const kb = [b === '' ? 1 : 0, namaSuku(b)]
    if (ka[0] !== kb[0]) return ka[0] - kb[0]
    return ka[1] < kb[1] ? -1 : ka[1] > kb[1] ? 1 : 0
  })

/** Bagian mana yang sudah tepat / perlu dicek, TANPA menyebut nilai jawabannya. */
export function diagnosis(langkah, jawaban) {
  if (langkah.tipe !== 'ekspresi') return ''
  const siswa = tryParse(jawaban)
  const kunci = tryParse(langkah.kunci)
  if (!siswa || !kunci) return ''
  const koef = (p, k) => p.terms.get(k)?.c ?? 0
  const kk = [...kunci.terms.keys()]
  const tepat = kk.filter((k) => Math.abs(koef(siswa, k) - koef(kunci, k)) < 1e-9)
  const dicek = kk.filter((k) => Math.abs(koef(siswa, k) - koef(kunci, k)) >= 1e-9)
  const lebih = [...siswa.terms.keys()].filter((k) => !kunci.terms.has(k))
  const bagian = []
  if (tepat.length && (dicek.length || lebih.length)) bagian.push('Bagian yang sudah tepat: ' + urutkan(tepat).map(namaSuku).join(', ') + '.')
  if (dicek.length) bagian.push('Bagian yang perlu dicek: ' + urutkan(dicek).map(namaSuku).join(', ') + '.')
  if (lebih.length) bagian.push('Ada bagian yang seharusnya tidak muncul: ' + urutkan(lebih).map(namaSuku).join(', ') + '.')
  return bagian.join(' ')
}

const ringkas = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '')
const sudahDiucapkan = (teks, riwayat) => {
  const r = ringkas(teks)
  return riwayat.some((m) => m.peran === 'asisten' && r && ringkas(m.teks).includes(r))
}

export function jawabanBawaan(langkah, tahap, tingkat, status, riwayat, pesan = '', diag = '') {
  const bagian = []
  if (STATUS_MESIN[status] && !sudahDiucapkan(STATUS_MESIN[status], riwayat)) bagian.push(STATUS_MESIN[status])
  if (diag) bagian.push(diag)
  const urutan = [TAHAP[tahap].bawaan, langkah.hint, langkah.hint3, langkah.contohSerupa]
  const mulai = /contoh/i.test(pesan || '') ? 3 : tingkat - 1
  const calon = [...urutan.slice(mulai), ...urutan.slice(0, mulai), ...PENUTUP]
  const pilihan = calon.find((c) => !sudahDiucapkan(c, riwayat)) ?? PENUTUP[riwayat.length % PENUTUP.length]
  bagian.push(pilihan)
  return bagian.join(' ')
}

/** Satu giliran asisten tanpa server (sama dengan jawab() Python ketika AI tidak dipakai). */
export function jawabLokal({ langkah, tahap = 1, tingkat = 1, pesan = '', jawaban = '', riwayat = [] }) {
  riwayat = riwayat.filter((m) => ['siswa', 'asisten'].includes(m.peran) && m.teks).slice(-20)
  const status = jawaban.trim() ? periksaLangkah(langkah, jawaban).status : null
  const diag = status === 'salah' ? diagnosis(langkah, jawaban) : ''
  const [sekarang, berikut] = tentukanTahap(tahap, status)
  tingkat = tentukanTingkat(tingkat, riwayat)
  return {
    balasan: jawabanBawaan(langkah, sekarang, tingkat, status, riwayat, pesan, diag),
    sumber: 'bawaan',
    disaring: false,
    status,
    tahap: sekarang,
    tahap_nama: TAHAP[sekarang].nama,
    tahap_berikut: berikut,
    tingkat,
  }
}
