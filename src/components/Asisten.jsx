// Asisten Belajar (model RMT). Penilaian benar/salah tetap oleh MESIN di server;
// AI hanya menyusun kalimat bimbingan dan tidak pernah memberi jawaban akhir.
// Riwayat percakapan dikirim agar asisten tidak mengulang kalimat yang sama.
// TANPA SERVER (GitHub Pages / server mati): memakai petunjuk bawaan dari src/utils/asisten.js,
// yang identik dengan mesin Python ketika AI tidak dipakai.
import { useState } from 'react'
import { MessageCircle, Send, Lightbulb, Sparkles, X } from 'lucide-react'
import Chibi from './Chibi.jsx'
import { StatusBadge } from './Question.jsx'
import { buddies } from '../data/buddies.js'
import rmt from '../../content/rmt.json'
import { jawabLokal } from '../utils/asisten.js'

// Alamat server Asisten:
//  - npm run dev  -> /api/asisten diteruskan ke server Python di laptop (vite.config.js)
//  - versi online -> VITE_ASISTEN_URL = alamat Supabase Edge Function (file .env.production)
//  - tidak ada    -> petunjuk bawaan tanpa server (src/utils/asisten.js)
export const ASISTEN_URL = import.meta.env.VITE_ASISTEN_URL || (import.meta.env.DEV ? '/api/asisten' : null)

// Pertanyaan cepat agar siswa tidak perlu mengetik
const PERTANYAAN_CEPAT = ['Aku bingung mulai dari mana', 'Apa arti istilah di soal ini?', 'Beri contoh soal lain', 'Cek jawabanku di kotak']

function idPerangkat() {
  // Kode acak (bukan nama siswa), hanya untuk kuota harian
  try {
    let id = localStorage.getItem('dms-anon-id')
    if (!id) {
      id = crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`
      localStorage.setItem('dms-anon-id', id)
    }
    return id
  } catch {
    return `sesi-${Math.random().toString(36).slice(2, 12)}`
  }
}

export default function Asisten({ langkah, jawaban }) {
  const [buka, setBuka] = useState(false)
  const [pesan, setPesan] = useState([])
  const [input, setInput] = useState('')
  const [tahap, setTahap] = useState(1)
  const [tingkat, setTingkat] = useState(1)
  const [diperiksa, setDiperiksa] = useState('') // jawaban terakhir yang sudah diperiksa mesin
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  const [mode, setMode] = useState(ASISTEN_URL === null ? 'lokal' : 'server') // 'server' = dengan AI bila tersedia
  const buddy = buddies[2]

  if (!buka) {
    return (
      <button type="button" className="btn btn--ghost asisten-buka" onClick={() => setBuka(true)}>
        <MessageCircle size={18} /> Tanya Asisten Belajar
      </button>
    )
  }

  const kirim = async ({ teks = input.trim(), tingkatDiminta = tingkat } = {}) => {
    setGalat('')
    setSibuk(true)
    // Jawaban di kotak hanya dikirim jika berubah, agar mesin tidak mengulang komentar yang sama
    const jawabanBaru = (jawaban ?? '').trim() && jawaban !== diperiksa ? jawaban : ''
    const riwayat = pesan.slice(-20).map((m) => ({ peran: m.dari, teks: m.teks.slice(0, 600) }))
    if (teks) setPesan((p) => [...p, { dari: 'siswa', teks }])
    setInput('')
    const isi = { langkah, tahap, tingkat: tingkatDiminta, pesan: teks, jawaban: jawabanBaru, riwayat }
    try {
      let data
      if (mode === 'lokal') {
        data = jawabLokal(isi)
      } else {
        let r
        try {
          r = await fetch(ASISTEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ siswa_id: idPerangkat(), langkah_id: langkah.id, tahap, tingkat: tingkatDiminta, pesan: teks, jawaban: jawabanBaru, riwayat }),
          })
        } catch {
          r = null // server tidak tersambung
        }
        if (!r || r.status === 404 || r.status >= 500) {
          setMode('lokal') // pindah ke petunjuk bawaan tanpa server
          data = jawabLokal(isi)
        } else {
          data = await r.json().catch(() => ({}))
          if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Asisten sedang tidak bisa dipakai.')
        }
      }
      if (jawabanBaru) setDiperiksa(jawabanBaru)
      setPesan((p) => [...p, { dari: 'asisten', teks: data.balasan, tahap: data.tahap_nama, status: data.status }])
      setTahap(data.tahap_berikut)
      setTingkat(data.tingkat)
    } catch (e) {
      setGalat(e.message || 'Asisten sedang tidak bisa dipakai.')
    } finally {
      setSibuk(false)
    }
  }

  return (
    <section className="card asisten" aria-label="Asisten Belajar">
      <div className="asisten__head">
        <Chibi buddy={buddy} size={40} />
        <div>
          <strong>Asisten Belajar</strong>
          <small>Membimbing langkah demi langkah, tanpa memberi jawaban akhir.</small>
        </div>
        <button type="button" className="asisten__tutup" aria-label="Tutup asisten" onClick={() => setBuka(false)}><X size={18} /></button>
      </div>

      <ol className="asisten__tahap" aria-label="Tahap berpikir">
        {rmt.tahap.map((t) => (
          <li key={t.id} className={t.id === tahap ? 'is-aktif' : t.id < tahap ? 'is-lewat' : ''} title={t.tujuan}>
            <span>{t.id}</span> {t.nama}
          </li>
        ))}
      </ol>

      {mode === 'lokal' && <p className="hint asisten__mode">Mode petunjuk bawaan (tanpa AI). Benar/salah tetap diperiksa mesin.</p>}
      <>
          <div className="asisten__pesan" aria-live="polite">
            {pesan.length === 0 && <p className="hint">Pilih pertanyaan di bawah, atau tulis sendiri apa yang membuatmu bingung.</p>}
            {pesan.map((m, i) => (
              <div key={i} className={`asisten__bubble asisten__bubble--${m.dari}`}>
                {m.tahap && <small><Sparkles size={12} /> {m.tahap}</small>}
                {m.status && m.status !== 'manual' && <div className="asisten__status">Jawaban di kotak: <StatusBadge status={m.status} /></div>}
                <p>{m.teks}</p>
              </div>
            ))}
            {sibuk && <p className="hint">Asisten sedang menulis...</p>}
          </div>
          {galat && <p className="form-error" role="alert">{galat}</p>}

          <div className="asisten__cepat" aria-label="Pertanyaan cepat">
            {PERTANYAAN_CEPAT.map((q) => (
              <button key={q} type="button" className="chip asisten__chip" disabled={sibuk} onClick={() => kirim({ teks: q })}>{q}</button>
            ))}
          </div>
          <form className="asisten__form" onSubmit={(e) => { e.preventDefault(); kirim() }}>
            <label className="sr-only" htmlFor={`tanya-${langkah.id}`}>Pesan untuk asisten</label>
            <input id={`tanya-${langkah.id}`} className="answer-input" maxLength={300} value={input} disabled={sibuk}
              placeholder="Tulis pertanyaanmu sendiri..." onChange={(e) => setInput(e.target.value)} />
            <button type="submit" className="btn btn--primary" disabled={sibuk}><Send size={16} /> {input.trim() ? 'Kirim' : 'Minta bimbingan'}</button>
          </form>
          <div className="asisten__aksi">
            <button type="button" className="btn btn--soft btn--sm" disabled={sibuk || tingkat >= 3} onClick={() => kirim({ teks: 'Tolong beri petunjuk yang lebih jelas', tingkatDiminta: Math.min(3, tingkat + 1) })}>
              <Lightbulb size={16} /> Petunjuk lebih jelas
            </button>
            <small>Petunjuk tingkat {tingkat} dari 3. Jawabanmu di kotak atas ikut diperiksa mesin jika kamu mengubahnya.</small>
          </div>
      </>
    </section>
  )
}
