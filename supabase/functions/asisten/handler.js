// =====================================================================
// Logika Edge Function "asisten" (Supabase). Ditulis sebagai JavaScript biasa
// agar bisa diuji dengan Node (scripts/test-content.mjs); index.ts hanya
// menyambungkannya ke Deno, database, dan Supabase Secrets.
//
// Memakai MESIN JAVASCRIPT YANG SAMA dengan aplikasi (salinan di ../_shared,
// dibuat oleh `npm run salin-supabase` dan diuji identik dengan src/utils).
// Aturan (sama dengan apps/api): mesin menilai, AI hanya membimbing, kunci API
// hanya dari Secrets, jawaban yang bocor dibuang, kuota harian per siswa.
// =====================================================================
import { jawab, buatPanggilGemini } from '../_shared/src/utils/asisten.js'
import modul from '../_shared/content/m9-literasi.json' with { type: 'json' }

const LANGKAH = Object.fromEntries(modul.soal.flatMap((s) => s.langkah.map((l) => [l.id, l])))
const SOAL = Object.fromEntries(modul.soal.flatMap((s) => s.langkah.map((l) => [l.id, s])))

/** Pemeriksaan isi permintaan (sama dengan PermintaanAsisten di apps/api/main.py). */
export function validasi(isi) {
  const salah = (pesan) => ({ ok: false, pesan })
  if (!isi || typeof isi !== 'object') return salah('Isi permintaan tidak sah')
  const { siswa_id, langkah_id, tahap = 1, tingkat = 1, pesan = '', jawaban = '', riwayat = [] } = isi
  if (typeof siswa_id !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(siswa_id)) return salah('siswa_id tidak sah')
  if (typeof langkah_id !== 'string' || langkah_id.length > 20) return salah('langkah_id tidak sah')
  if (!Number.isInteger(tahap) || tahap < 1 || tahap > 6) return salah('tahap harus 1–6')
  if (!Number.isInteger(tingkat) || tingkat < 1 || tingkat > 3) return salah('tingkat harus 1–3')
  if (typeof pesan !== 'string' || pesan.length > 300) return salah('pesan maksimal 300 karakter')
  if (typeof jawaban !== 'string' || jawaban.length > 300) return salah('jawaban maksimal 300 karakter')
  if (!Array.isArray(riwayat) || riwayat.length > 20) return salah('riwayat maksimal 20 pesan')
  for (const m of riwayat) {
    if (!m || !['siswa', 'asisten'].includes(m.peran) || typeof m.teks !== 'string' || m.teks.length > 600) return salah('riwayat tidak sah')
  }
  return { ok: true, data: { siswa_id, langkah_id, tahap, tingkat, pesan, jawaban, riwayat } }
}

/**
 * Membuat penangan permintaan.
 * @param env      { GEMINI_API_KEY, ALLOWED_ORIGINS, KUOTA_HARIAN, KUOTA_GLOBAL }
 * @param pakaiKuota async (siswaId, batas, batasGlobal) => sisa | -1 | -2   (database)
 * @param fetchFn  fetch untuk memanggil Gemini (bisa diganti saat pengujian)
 */
export function buatHandler({ env, pakaiKuota, fetchFn = fetch }) {
  const origins = String(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const batas = Number(env.KUOTA_HARIAN ?? 30)
  const batasGlobal = Number(env.KUOTA_GLOBAL ?? 1000)

  return async function handle(req) {
    const asal = req.headers.get('origin') ?? ''
    const cors = {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
      Vary: 'Origin',
      ...(origins.includes(asal) ? { 'Access-Control-Allow-Origin': asal } : {}),
    }
    const kirim = (status, data) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (asal && !origins.includes(asal)) return kirim(403, { detail: 'Alamat website ini belum diizinkan' })
    // Hanya memberi tahu apakah AI siap; KUNCINYA tidak pernah dikirim
    if (req.method === 'GET') return kirim(200, { status: 'ok', ai_siap: Boolean(env.GEMINI_API_KEY) })
    if (req.method !== 'POST') return kirim(405, { detail: 'Metode tidak didukung' })

    let isi
    try {
      isi = await req.json()
    } catch {
      return kirim(422, { detail: 'Isi permintaan bukan JSON' })
    }
    const v = validasi(isi)
    if (!v.ok) return kirim(422, { detail: v.pesan })
    const d = v.data
    const langkah = LANGKAH[d.langkah_id]
    if (!langkah) return kirim(404, { detail: 'Langkah tidak ditemukan' })

    let sisa = null
    let pakaiAI = Boolean(env.GEMINI_API_KEY)
    try {
      sisa = await pakaiKuota(d.siswa_id, batas, batasGlobal)
    } catch {
      pakaiAI = false // database bermasalah: tetap membimbing dengan petunjuk bawaan, tanpa AI
    }
    if (sisa === -1) return kirim(429, { detail: 'Kuota Asisten Belajar hari ini sudah habis. Coba lagi besok, ya.' })
    if (sisa === -2) return kirim(429, { detail: 'Asisten Belajar sedang ramai sekali hari ini. Coba lagi besok, ya.' })

    const hasil = await jawab({
      soal: SOAL[d.langkah_id],
      langkah,
      tahap: d.tahap,
      tingkat: d.tingkat,
      pesan: d.pesan,
      jawaban: d.jawaban,
      riwayat: d.riwayat,
      panggilAI: pakaiAI ? buatPanggilGemini({ kunci: env.GEMINI_API_KEY, fetchFn }) : null,
    })
    return kirim(200, { ...hasil, sisa_kuota: sisa })
  }
}
