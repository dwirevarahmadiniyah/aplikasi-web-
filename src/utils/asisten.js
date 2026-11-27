// =====================================================================
// Asisten Belajar TANPA SERVER (petunjuk bawaan, tanpa AI).
// PADANAN PYTHON: apps/api/asisten.py (tentukan_tahap, tentukan_tingkat,
// diagnosis, jawaban_bawaan). Hasil keduanya diuji SAMA PERSIS dengan
// tests/fixtures/asisten-kasus.json. Setiap perubahan WAJIB diterapkan di keduanya.
// Teks status, penutup, dan tahap RMT dibaca dari content/rmt.json (bersama).
// =====================================================================
import rmt from '../../content/rmt.json' with { type: 'json' }
import { tryParse } from './algebra.js'
import { periksaLangkah, memuatJawaban } from './literasi.js'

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

/* ------------------------------------------------------------------
 * Jalur AI (dipakai Edge Function Supabase). PADANAN PYTHON:
 * bahan_petunjuk, susun_pesan, rapikan_balasan, panggil_ai, jawab di asisten.py.
 * AI TIDAK PERNAH menerima kunci, nilai, pembahasan, atau rubrik.
 * ------------------------------------------------------------------ */
export const MAKS_BALASAN = 600
const SISTEM = rmt.sistemAI

export function bahanPetunjuk(langkah, tahap, tingkat) {
  const semua = [TAHAP[tahap].bawaan, langkah.hint, langkah.hint3, langkah.contohSerupa]
  return semua.slice(0, tingkat === 1 ? 1 : tingkat === 2 ? 2 : 4)
}

export function susunPesan(soal, langkah, tahap, tingkat, status, pesanSiswa, riwayat = [], diag = '') {
  const t = TAHAP[tahap]
  const konteks = {
    soal: soal.stimulus,
    langkah_yang_dikerjakan: `${langkah.judul}: ${langkah.perintah}`,
    tahap_RMT: `${t.id}. ${t.nama} — ${t.tujuan}`,
    tingkat_petunjuk: `${tingkat} dari 3 (makin tinggi, makin konkret)`,
    bahan_petunjuk_yang_boleh_dipakai: bahanPetunjuk(langkah, tahap, tingkat),
    hasil_pemeriksaan_mesin: STATUS_MESIN[status] ?? 'siswa belum mengirim jawaban baru untuk diperiksa',
  }
  if (diag) konteks.rincian_pemeriksaan_mesin = diag + ' Arahkan siswa HANYA ke bagian yang perlu dicek; jangan suruh mengulang bagian yang sudah tepat.'
  const pesan = [{ role: 'system', content: SISTEM + '\nKonteks: ' + JSON.stringify(konteks) }]
  for (const m of riwayat.slice(-8)) pesan.push({ role: m.peran === 'siswa' ? 'user' : 'assistant', content: m.teks })
  pesan.push({ role: 'user', content: pesanSiswa || 'Aku minta bimbingan untuk langkah ini.' })
  return pesan
}

export function rapikanBalasan(teks) {
  return String(teks).replaceAll('$', '').replaceAll('**', '').replaceAll('\cdot', '·').replaceAll('\times', '×').replace(/\s+/g, ' ').trim()
}

/**
 * Membuat fungsi pemanggil Gemini (endpoint kompatibel OpenAI). Model dicoba berurutan:
 * jika sibuk (503), dibatasi (429), error (500), atau sudah dihapus (404), pakai model berikutnya.
 */
export function buatPanggilGemini({ kunci, model = rmt.modelGemini, fetchFn = fetch, url = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions' }) {
  return async (pesan) => {
    let galat = new Error('Tidak ada model AI')
    for (const m of model) {
      const r = await fetchFn(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${kunci}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: m, messages: pesan, temperature: 0.6, max_tokens: 1024 }),
        signal: AbortSignal.timeout?.(15000),
      })
      if ([404, 429, 500, 503].includes(r.status)) {
        galat = new Error(`${m}: HTTP ${r.status}`)
        continue
      }
      if (!r.ok) throw new Error(`${m}: HTTP ${r.status}`)
      const data = await r.json()
      const teks = rapikanBalasan(data.choices?.[0]?.message?.content ?? '')
      if (teks) return teks
      galat = new Error(`${m}: balasan kosong`)
    }
    throw galat
  }
}

/** Satu giliran asisten dengan AI (sama dengan jawab() Python). Tanpa panggilAI = petunjuk bawaan. */
export async function jawab({ soal, langkah, tahap = 1, tingkat = 1, pesan = '', jawaban = '', riwayat = [], panggilAI = null }) {
  riwayat = riwayat.filter((m) => ['siswa', 'asisten'].includes(m.peran) && m.teks).slice(-20)
  const status = jawaban.trim() ? periksaLangkah(langkah, jawaban).status : null
  const diag = status === 'salah' ? diagnosis(langkah, jawaban) : ''
  const [sekarang, berikut] = tentukanTahap(tahap, status)
  tingkat = tentukanTingkat(tingkat, riwayat)
  let sumber = 'bawaan'
  let disaring = false
  let balasan = jawabanBawaan(langkah, sekarang, tingkat, status, riwayat, pesan, diag)
  if (panggilAI) {
    try {
      const teksAI = await panggilAI(susunPesan(soal, langkah, sekarang, tingkat, status, pesan, riwayat, diag))
      if ([...teksAI].length > MAKS_BALASAN || memuatJawaban(teksAI, soal) || sudahDiucapkan(teksAI, riwayat)) disaring = true
      else {
        balasan = teksAI
        sumber = 'ai'
      }
    } catch {
      // jaringan/kuota AI bermasalah: tetap pakai teks bawaan
    }
  }
  return { balasan, sumber, disaring, status, tahap: sekarang, tahap_nama: TAHAP[sekarang].nama, tahap_berikut: berikut, tingkat }
}
