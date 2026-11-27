import { useState } from 'react'
import { Brain, Lightbulb, CircleCheck, ArrowRight, RotateCcw, ClipboardCheck, ListChecks, Target } from 'lucide-react'
import { PageHeader, EmptyState } from '../components/ui.jsx'
import { StatusBadge } from '../components/Question.jsx'
import Asisten from '../components/Asisten.jsx'
import { useProgress } from '../ProgressContext.jsx'
import { periksaLangkah, rekapSoal } from '../utils/literasi.js'
import { navigate, toHref } from '../router.js'
import modul from '../../content/m9-literasi.json'

const PETUNJUK_INPUT = {
  ekspresi: 'Tulis bentuk aljabar. Pangkat boleh ditulis x^2 atau x².',
  angka: 'Tulis hasilnya berupa bilangan. Boleh pakai satuan.',
  manual: 'Tulis jawabanmu dengan kalimatmu sendiri.',
}

export function LiterasiList() {
  const { progress } = useProgress()
  return (
    <div className="page">
      <PageHeader title={modul.judul} subtitle={`${modul.deskripsi} Kelas ${modul.kelas}.`} back="/" buddy={2} color="peach" />

      <section className="card literasi-info">
        <h2 className="section__title"><ListChecks size={20} /> Cara mengerjakan</h2>
        <ol>
          <li>Kerjakan satu langkah dalam satu waktu.</li>
          <li>Bingung? Tekan <b>Minta Petunjuk</b>.</li>
          <li>Langkah berupa angka atau bentuk aljabar diperiksa otomatis.</li>
          <li>Langkah berupa penjelasan dan kesimpulan diperiksa guru.</li>
        </ol>
      </section>

      <div className="literasi-list">
        {modul.soal.map((s) => {
          const h = progress.literasi?.[s.id]
          return (
            <a key={s.id} href={toHref(`/literasi/${s.id}`)} className="card literasi-item">
              <span className="literasi-item__no">{s.nomor}</span>
              <div>
                <strong>Soal {s.nomor}: {s.prosesId}</strong>
                <small>{s.stimulus}</small>
                <span className="chip chip--sm chip--lavender">{s.level}</span>
                {h && <span className="chip chip--sm chip--mint">Skor otomatis {h.otomatis}/{h.maksOtomatis}</span>}
              </div>
              <ArrowRight size={20} />
            </a>
          )
        })}
      </div>
      <p className="hint">
        Skor tiap soal 0–10, total 40. Nilai = total skor ÷ 40 × 100. Kategori:{' '}
        {modul.kategori.map((k, i, a) => `${k.label} ${k.min === 0 ? `< ${a[i - 1].min}` : `${k.min}–${i === 0 ? 100 : a[i - 1].min - 1}`}`).join('; ')}. Nilai akhir ditentukan guru.
      </p>
    </div>
  )
}

export function LiterasiDetail({ id }) {
  const soal = modul.soal.find((s) => s.id === id)
  const { saveLiterasi } = useProgress()
  const [idx, setIdx] = useState(0)
  const [jawaban, setJawaban] = useState({})
  const [hasil, setHasil] = useState({})
  const [hint, setHint] = useState({})
  const [selesai, setSelesai] = useState(false)

  if (!soal) {
    return (
      <div className="page">
        <EmptyState title="Soal tidak ditemukan" text="Soal ini belum tersedia." action={<a className="btn btn--primary" href={toHref('/literasi')}>Kembali</a>} />
      </div>
    )
  }

  const l = soal.langkah[idx]
  const h = hasil[l.id]
  // Terkunci setelah diperiksa; jika kosong atau format salah, siswa boleh memperbaiki
  const terkunci = !!h && !['format', 'kosong'].includes(h.status)
  const terakhir = idx === soal.langkah.length - 1

  const periksa = () => setHasil((x) => ({ ...x, [l.id]: periksaLangkah(l, jawaban[l.id]) }))
  const lanjut = () => {
    if (!terakhir) return setIdx(idx + 1)
    const r = rekapSoal(soal, hasil)
    saveLiterasi(soal.id, r)
    setSelesai(true)
  }
  const ulangi = () => {
    setIdx(0); setJawaban({}); setHasil({}); setHint({}); setSelesai(false)
  }

  if (selesai) {
    const r = rekapSoal(soal, hasil)
    return (
      <div className="page">
        <PageHeader title={`Rekap Soal ${soal.nomor}`} subtitle={soal.prosesId} back="/literasi" buddy={2} color="peach" />
        <section className="card literasi-rekap">
          <div className="stats">
            <div className="stat stat--mint"><strong>{r.otomatis}/{r.maksOtomatis}</strong><span>Skor otomatis</span></div>
            <div className="stat stat--lavender"><strong>{r.maksManual} poin</strong><span>Diperiksa guru</span></div>
          </div>
          <p className="hint">Skor akhir soal ini (maks {r.maks}) ditentukan guru setelah memeriksa langkah penjelasan memakai rubrik.</p>
          <ul className="literasi-rekap__list">
            {soal.langkah.map((x, i) => (
              <li key={x.id}>
                <span>{i + 1}. {x.judul}</span>
                <StatusBadge status={hasil[x.id]?.status ?? 'kosong'} />
              </li>
            ))}
          </ul>
          <div className="action-row">
            <button className="btn btn--ghost" onClick={ulangi}><RotateCcw size={18} /> Ulangi soal</button>
            <button className="btn btn--primary" onClick={() => navigate('/literasi')}>Daftar soal</button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader title={`Soal ${soal.nomor}`} subtitle={soal.prosesId} back="/literasi" buddy={2} color="peach" />

      <section className="card literasi-stimulus">
        <span className="chip chip--sm chip--lavender"><Target size={13} /> {soal.level}</span>
        <p className="question__text">{soal.stimulus}</p>
      </section>

      <section className={`card literasi-step ${h ? `explain--${h.status}` : ''}`}>
        <div className="literasi-step__head">
          <span className="chip">Langkah {idx + 1} dari {soal.langkah.length}</span>
          {l.tipe === 'manual' && <span className="chip chip--peach">Diperiksa guru</span>}
        </div>
        <h2>{l.judul}</h2>
        <label className="literasi-step__perintah" htmlFor={`j-${l.id}`}>{l.perintah}</label>

        {l.tipe === 'manual' ? (
          <textarea id={`j-${l.id}`} className="answer-input answer-input--long" rows={3} maxLength={500} disabled={terkunci}
            value={jawaban[l.id] ?? ''} placeholder="Tulis jawabanmu di sini..." onChange={(e) => setJawaban((x) => ({ ...x, [l.id]: e.target.value }))} />
        ) : (
          <input id={`j-${l.id}`} className="answer-input math" type="text" autoComplete="off" autoCapitalize="off" spellCheck="false" maxLength={200}
            disabled={terkunci} value={jawaban[l.id] ?? ''} placeholder={`Contoh penulisan: ${l.contohFormat}`}
            onChange={(e) => setJawaban((x) => ({ ...x, [l.id]: e.target.value }))} />
        )}
        <small className="hint">{PETUNJUK_INPUT[l.tipe]}</small>

        {hint[l.id] && (
          <div className="literasi-hint" role="note"><Lightbulb size={16} /> <span><b>Petunjuk:</b> {l.hint}</span></div>
        )}

        {h?.status === 'format' && <p className="form-error" role="alert">Tulisan belum dikenali. Contoh penulisan: {l.contohFormat}</p>}
        {h?.status === 'setara' && <p className="form-error" role="alert">Hasilmu setara, tetapi belum dijabarkan atau disederhanakan sampai akhir.</p>}
        {h?.status === 'kosong' && <p className="form-error" role="alert">Tulis jawabanmu dulu, ya.</p>}

        {terkunci && (
          <div className="literasi-feedback">
            <div className="explain__head">
              <StatusBadge status={h.status} />
              {h.skor !== null && <strong>Skor {h.skor}/{l.maks}</strong>}
            </div>
            <div className="explain__row">
              <CircleCheck size={16} />
              <div><small>Pembahasan</small><p>{l.explain}</p></div>
            </div>
            {l.tipe === 'manual' && (
              <div className="explain__row">
                <ClipboardCheck size={16} />
                <div>
                  <small>Rubrik guru (maks {l.maks})</small>
                  <ul className="explain__rubric">{l.rubrik.map((r) => <li key={r.skor}><b>{r.skor}</b>: {r.teks}</li>)}</ul>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="action-row">
          {!terkunci ? (
            <>
              {!hint[l.id] && (
                <button className="btn btn--soft" onClick={() => setHint((x) => ({ ...x, [l.id]: true }))}><Lightbulb size={18} /> Minta Petunjuk</button>
              )}
              <button className="btn btn--primary" onClick={periksa}><Brain size={18} /> Periksa</button>
            </>
          ) : (
            <button className="btn btn--primary" onClick={lanjut}>{terakhir ? 'Lihat rekap' : 'Langkah berikutnya'} <ArrowRight size={18} /></button>
          )}
        </div>
      </section>

      <Asisten key={l.id} langkah={l} jawaban={jawaban[l.id]} />
    </div>
  )
}
