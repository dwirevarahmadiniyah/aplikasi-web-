// Pengujian otomatis DREAMIES MATH SQUAD. Jalankan: npm test
// Memeriksa kelengkapan konten, KEBENARAN MATEMATIS kunci jawaban,
// penilaian otomatis, pengacakan kuis, dan penyimpanan progres.
import assert from 'node:assert/strict'
import { materi } from '../src/data/materi.js'
import { contohSoal } from '../src/data/contohSoal.js'
import { latihan } from '../src/data/latihan.js'
import { bankPG, bankUraian, JUMLAH_PG, JUMLAH_URAIAN } from '../src/data/kuis.js'
import { buddies } from '../src/data/buddies.js'
import { parse, tryParse, equivalent, isSimplified } from '../src/utils/algebra.js'
import { gradePG, gradeUraian, summarize } from '../src/utils/grading.js'
import { shuffle, shuffleOptions, buildQuiz } from '../src/utils/quiz.js'
import { periksaLangkah, rekapSoal, memuatJawaban } from '../src/utils/literasi.js'
import { cekSoalLiterasi, auditKonten } from '../src/utils/clt.js'
import { jawabLokal, jawab as jawabAI, susunPesan, rapikanBalasan, buatPanggilGemini } from '../src/utils/asisten.js'
import { buatKasus } from './kasus-uraian.mjs'
import { FILE_SALINAN, asli, tujuan } from './salin-supabase.mjs'
import { buatHandler, validasi } from '../supabase/functions/asisten/handler.js'
import fs from 'node:fs'

const bacaJSON = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'))
const temuan = bacaJSON('../content/temuan.json')
const m9 = bacaJSON('../content/m9-literasi.json')
const kasus = bacaJSON('../tests/fixtures/mesin-kasus.json')
const kasusAsisten = bacaJSON('../tests/fixtures/asisten-kasus.json')

let passed = 0
let failed = 0
const test = (name, fn) => {
  try {
    fn()
    passed++
    console.log('  ✔', name)
  } catch (e) {
    failed++
    console.error('  ✘', name, '\n     ', e.message)
  }
}

/* -------------------------------------------------- pemeriksa kunci */
function cekEkspresiLawanJawaban(label, cek, jawaban) {
  if (typeof cek === 'string') {
    assert.ok(equivalent(cek, jawaban), `${label}: "${cek}" tidak setara dengan kunci "${jawaban}"`)
  } else {
    const v = parse(cek.ekspr).evaluate(cek.nilai)
    if ('hasil' in cek) assert.equal(v, cek.hasil, `${label}: ${cek.ekspr} = ${v}, bukan ${cek.hasil}`)
    const k = tryParse(jawaban)
    if (k) assert.ok(Math.abs(k.constantValue() - v) < 1e-6 && k.isConstant(), `${label}: kunci ${jawaban} ≠ ${v}`)
  }
}

function cekPG(label, q) {
  assert.ok(q.id, `${label}: tanpa id`)
  assert.equal(q.pilihan.length, 4, `${label}: harus 4 pilihan`)
  assert.equal(new Set(q.pilihan).size, 4, `${label}: pilihan kembar`)
  assert.ok(Number.isInteger(q.jawaban) && q.jawaban >= 0 && q.jawaban < 4, `${label}: indeks jawaban salah`)
  cekPembahasan(label, q.pembahasan)
  if (!q.cek) return
  const target = typeof q.cek === 'string' ? parse(q.cek) : parse(String(parse(q.cek.ekspr).evaluate(q.cek.nilai)))
  q.pilihan.forEach((opt, i) => {
    const p = tryParse(opt)
    const same = !!p && p.equals(target)
    if (i === q.jawaban) assert.ok(same, `${label}: kunci "${opt}" TIDAK sesuai dengan soal`)
    else assert.ok(!same, `${label}: pengecoh "${opt}" ternyata juga benar`)
  })
}

function cekPembahasan(label, p) {
  assert.ok(p && p.konsep && p.langkah?.length && p.alasan, `${label}: pembahasan belum lengkap (konsep/langkah/alasan)`)
}

function cekUraian(label, q) {
  assert.ok(q.id, `${label}: tanpa id`)
  assert.ok(['ekspresi', 'angka', 'manual'].includes(q.tipe), `${label}: tipe tidak dikenal`)
  assert.ok(q.kunci, `${label}: tanpa kunci`)
  cekPembahasan(label, q.pembahasan)
  if (q.tipe === 'manual') {
    assert.ok(q.rubrik?.length, `${label}: soal manual wajib punya pedoman penilaian`)
    return
  }
  if (q.tipe === 'ekspresi') {
    assert.ok(tryParse(q.kunci), `${label}: kunci tidak bisa dibaca mesin`)
    assert.ok(isSimplified(q.kunci), `${label}: kunci "${q.kunci}" belum paling sederhana`)
  }
  if (q.tipe === 'angka') assert.ok(Number.isFinite(q.nilai), `${label}: nilai angka belum diisi`)
  assert.equal(gradeUraian(q, q.kunci).status, 'benar', `${label}: kunci sendiri tidak dinilai benar`)
  if (q.cek) cekEkspresiLawanJawaban(label, q.cek, q.tipe === 'angka' ? String(q.nilai) : q.kunci)
}

/* -------------------------------------------------- MATERI */
console.log('\n📚 Materi (8 bab)')
test('ada 8 bab dengan id unik', () => {
  assert.equal(materi.length, 8)
  assert.equal(new Set(materi.map((b) => b.id)).size, 8)
})
test('setiap bab lengkap: tujuan, penjelasan, rumus, contoh+langkah, kesimpulan', () => {
  for (const b of materi) {
    assert.ok(b.tujuan?.length >= 2, `${b.id} tujuan`)
    assert.ok(b.bagian?.length >= 2 && b.bagian.every((x) => x.isi.length), `${b.id} penjelasan`)
    assert.ok(b.rumus?.length, `${b.id} rumus`)
    assert.ok(b.contoh?.length >= 2 && b.contoh.every((c) => c.langkah.length && c.jawaban), `${b.id} contoh`)
    assert.ok(b.kesimpulan?.length, `${b.id} kesimpulan`)
  }
})
test('BAB 3 memuat kesalahan yang sering terjadi', () => assert.ok(materi[2].kesalahan?.length))
test('kunci contoh di materi benar secara matematis', () => {
  for (const b of materi) b.contoh.forEach((c, i) => c.cek && cekEkspresiLawanJawaban(`${b.id} contoh ${i + 1}`, c.cek.soal ?? c.cek, c.cek.jawaban ?? c.cek.hasil + ''))
})

/* -------------------------------------------------- CONTOH SOAL */
console.log('\n💡 Contoh soal')
test('setiap bab punya ≥ 3 contoh dengan tingkat berbeda', () => {
  for (const b of materi) {
    const list = contohSoal[b.id]
    assert.ok(list?.length >= 3, b.id)
    assert.ok(new Set(list.map((c) => c.tingkat)).size >= 3, `${b.id} tingkat kesulitan`)
    list.forEach((c) => assert.ok(c.soal && c.jawaban && c.konsep && c.langkah.length, `${b.id} contoh belum lengkap`))
  }
})
test('kunci contoh soal benar secara matematis', () => {
  for (const b of materi)
    contohSoal[b.id].forEach((c, i) => {
      if (!c.cek) return
      if (c.cek.soal) cekEkspresiLawanJawaban(`${b.id} contoh ${i + 1}`, c.cek.soal, c.cek.jawaban)
      else cekEkspresiLawanJawaban(`${b.id} contoh ${i + 1}`, c.cek, String(c.cek.hasil))
    })
})

/* -------------------------------------------------- LATIHAN */
console.log('\n✏️  Latihan')
test('setiap bab: tepat 3 pilihan ganda + 3 uraian', () => {
  for (const b of materi) {
    assert.equal(latihan[b.id]?.pg.length, 3, `${b.id} pg`)
    assert.equal(latihan[b.id]?.uraian.length, 3, `${b.id} uraian`)
  }
})
test('pilihan ganda latihan valid & kunci terbukti benar', () => {
  for (const b of materi) latihan[b.id].pg.forEach((q) => cekPG(q.id, q))
})
test('uraian latihan valid & kunci terbukti benar', () => {
  for (const b of materi) latihan[b.id].uraian.forEach((q) => cekUraian(q.id, q))
})

/* -------------------------------------------------- KUIS */
console.log('\n🎮 Kuis')
test('bank soal lebih besar dari jumlah soal per sesi', () => {
  assert.ok(bankPG.length >= JUMLAH_PG * 2, 'bank PG')
  assert.ok(bankUraian.length >= JUMLAH_URAIAN * 2, 'bank uraian')
})
test('bank kuis mencakup BAB 1 sampai BAB 8', () => {
  const bab = new Set(bankPG.map((q) => q.id.slice(1, 2)))
  for (let i = 1; i <= 8; i++) assert.ok(bab.has(String(i)), `bab ${i}`)
})
test('pilihan ganda kuis valid & kunci terbukti benar', () => bankPG.forEach((q) => cekPG(q.id, q)))
test('uraian kuis valid & kunci terbukti benar', () => bankUraian.forEach((q) => cekUraian(q.id, q)))
test('semua id soal unik', () => {
  const ids = [...bankPG, ...bankUraian, ...Object.values(latihan).flatMap((l) => [...l.pg, ...l.uraian])].map((q) => q.id)
  assert.equal(new Set(ids).size, ids.length)
})
test('shuffle tidak menghilangkan elemen', () => assert.deepEqual([...shuffle([1, 2, 3, 4, 5])].sort(), [1, 2, 3, 4, 5]))
test('pengacakan pilihan tetap menunjuk jawaban yang sama', () => {
  for (let k = 0; k < 300; k++) {
    const q = bankPG[k % bankPG.length]
    const s = shuffleOptions(q)
    assert.equal(s.pilihan[s.jawaban], q.pilihan[q.jawaban])
  }
})
test('satu sesi: 10 PG + 5 uraian, tanpa soal kembar', () => {
  for (let k = 0; k < 50; k++) {
    const quiz = buildQuiz({ bankPG, bankUraian, jumlahPG: JUMLAH_PG, jumlahUraian: JUMLAH_URAIAN })
    assert.equal(quiz.filter((x) => x.kind === 'pg').length, 10)
    assert.equal(quiz.filter((x) => x.kind === 'uraian').length, 5)
    assert.equal(new Set(quiz.map((x) => x.q.id)).size, 15)
  }
})
test('sesi berikutnya tidak mengulang kumpulan soal yang sama', () => {
  for (let k = 0; k < 50; k++) {
    const a = buildQuiz({ bankPG, bankUraian, jumlahPG: JUMLAH_PG, jumlahUraian: JUMLAH_URAIAN })
    const b = buildQuiz({ bankPG, bankUraian, jumlahPG: JUMLAH_PG, jumlahUraian: JUMLAH_URAIAN, avoidIds: a.map((x) => x.q.id) })
    const overlap = b.filter((x) => a.some((y) => y.q.id === x.q.id))
    assert.equal(overlap.length, 0)
  }
})

/* -------------------------------------------------- PENILAIAN */
console.log('\n🧮 Penilaian otomatis')
const qEks = { tipe: 'ekspresi', kunci: '2x + 6' }
test('jawaban setara & sederhana → benar (urutan bebas)', () => {
  assert.equal(gradeUraian(qEks, '6 + 2x').status, 'benar')
  assert.equal(gradeUraian(qEks, '2x+6').status, 'benar')
})
test('jawaban setara tapi belum sederhana → tidak dihitung benar', () => assert.equal(gradeUraian(qEks, '2(x + 3)').status, 'setara'))
test('jawaban salah → salah', () => assert.equal(gradeUraian(qEks, '2x + 3').status, 'salah'))
test('tulisan tidak dikenali → format', () => assert.equal(gradeUraian(qEks, 'dua x tambah enam?').status, 'format'))
test('kosong → kosong', () => assert.equal(gradeUraian(qEks, '  ').status, 'kosong'))
test('angka dengan Rp dan titik ribuan dikenali', () => {
  const q = { tipe: 'angka', kunci: 'Rp45.000', nilai: 45000 }
  assert.equal(gradeUraian(q, 'Rp45.000').status, 'benar')
  assert.equal(gradeUraian(q, '45000').status, 'benar')
  assert.equal(gradeUraian(q, '4500').status, 'salah')
})
test('soal manual TIDAK dinilai otomatis', () => {
  const q = { tipe: 'manual', kunci: '...' }
  const r = gradeUraian(q, 'penjelasan saya')
  assert.equal(r.status, 'manual')
  const s = summarize([{ status: 'benar' }, { status: 'salah' }, r])
  assert.deepEqual(s, { total: 3, dinilai: 2, benar: 1, salah: 1, kosong: 0, manual: 1, nilai: 50 })
})
test('soal penjelasan yang kosong dihitung "kosong", tetap tidak masuk nilai', () => {
  const s = summarize([{ status: 'benar' }, gradeUraian({ tipe: 'manual', kunci: '...' }, '')])
  assert.deepEqual(s, { total: 2, dinilai: 1, benar: 1, salah: 0, kosong: 1, manual: 0, nilai: 100 })
})
test('rekap nilai: benar, salah, kosong', () => {
  const s = summarize([gradePG({ jawaban: 1 }, 1), gradePG({ jawaban: 1 }, 2), gradePG({ jawaban: 1 }, null), { status: 'benar' }])
  assert.deepEqual(s, { total: 4, dinilai: 4, benar: 2, salah: 1, kosong: 1, manual: 0, nilai: 50 })
})

/* -------------------------------------------------- PENYIMPANAN */
console.log('\n💾 localStorage')
{
  const store = {}
  globalThis.window = {
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => (store[k] = String(v)),
      removeItem: (k) => delete store[k],
    },
  }
  const { loadProgress, saveProgress, clearProgress, STORAGE_KEY } = await import('../src/utils/storage.js')
  const { hitungProgres, nilaiTertinggi } = await import('../src/utils/progress.js')
  test('progres awal kosong (0%)', () => assert.equal(hitungProgres(loadProgress()).persen, 0))
  test('data tersimpan dan terbaca kembali', () => {
    const p = loadProgress()
    p.materiDone.bab1 = true
    p.latihan.bab1 = { nilai: 80 }
    p.quizHistory.unshift({ nilai: 80 }, { nilai: 60 })
    saveProgress(p)
    const back = loadProgress()
    assert.equal(back.materiDone.bab1, true)
    assert.equal(nilaiTertinggi(back), 80)
    assert.equal(hitungProgres(back).persen, Math.round((3 / 17) * 100))
  })
  test('reset menghapus progres', () => {
    clearProgress()
    assert.equal(loadProgress().quizHistory.length, 0)
  })
  test('data rusak tidak membuat aplikasi error', () => {
    store[STORAGE_KEY] = '{rusak'
    assert.deepEqual(loadProgress().quizHistory, [])
  })
}

console.log('\n🧠 Kode temuan & aturan CLT')
const semuaKode = temuan.kode.map((k) => k.kode)
test('kode temuan unik dan lengkap', () => {
  assert.equal(new Set(semuaKode).size, semuaKode.length)
  temuan.kode.forEach((k) => assert.ok(k.jenis && k.temuan, `${k.kode}: belum lengkap`))
})
test('setiap modul mencantumkan kode temuan yang valid', () => {
  for (const m of [...materi, m9]) {
    assert.ok(Array.isArray(m.kode), `${m.id}: field kode belum ada`)
    m.kode.forEach((k) => assert.ok(semuaKode.includes(k), `${m.id}: kode ${k} tidak dikenal`))
  }
  m9.soal.forEach((s) => s.kode.forEach((k) => assert.ok(semuaKode.includes(k), `${s.id}: kode ${k} tidak dikenal`)))
})
test('semua kode temuan tercakup oleh bab 1–8', () => {
  const tercakup = new Set(materi.flatMap((m) => m.kode))
  const belum = semuaKode.filter((k) => !tercakup.has(k))
  assert.deepEqual(belum, [], `belum tercakup: ${belum.join(', ')}`)
})
test('M9: aturan CLT (≤ 70 kata per layar, ≤ 6 langkah, ada hint & explain, rubrik sesuai skor)', () => {
  const salah = m9.soal.flatMap(cekSoalLiterasi)
  assert.deepEqual(salah, [], salah.join('; '))
})
test('bab 1–8: aturan CLT (≤ 70 kata per layar, ≤ 6 langkah, hint & pembahasan, hint tidak membocorkan jawaban)', () => {
  const soal = [...Object.values(latihan).flatMap((l) => [...l.pg, ...l.uraian]), ...bankPG, ...bankUraian]
  const salah = auditKonten({ materi, contohSoal, soal })
  assert.deepEqual(salah, [], salah.join('; '))
})
test('M9: berisi 4 soal (satu untuk tiap proses literasi), total skor 40', () => {
  assert.deepEqual(m9.soal.map((s) => s.nomor), [1, 2, 3, 4])
  assert.equal(m9.soal.reduce((t, s) => t + rekapSoal(s, {}).maks, 0), 40)
})
test('M9: skor maksimal tiap soal = 10', () => {
  m9.soal.forEach((s) => assert.equal(rekapSoal(s, {}).maks, m9.skorMaksPerSoal, s.id))
})
test('M9: kunci setiap langkah otomatis diterima pemeriksa', () => {
  for (const s of m9.soal)
    for (const l of s.langkah.filter((x) => x.tipe !== 'manual')) {
      const r = periksaLangkah(l, l.kunci)
      assert.equal(r.status, 'benar', `${l.id}: kunci "${l.kunci}" ditolak pemeriksa`)
      if (l.cek) assert.equal(parse(l.cek.ekspr).evaluate(l.cek.nilai), l.nilai, `${l.id}: cek tidak cocok`)
    }
})

console.log('\n⚖️  Kasus bersama: mesin JS = mesin Python (tests/fixtures/mesin-kasus.json)')
const langkahById = Object.fromEntries(m9.soal.flatMap((s) => s.langkah).map((l) => [l.id, l]))
test('kesetaraan bentuk aljabar', () => kasus.setara.forEach(([a, b, e]) => assert.equal(equivalent(a, b), e, `${a} ~ ${b}`)))
test('bentuk paling sederhana', () => kasus.sederhana.forEach(([a, e]) => assert.equal(isSimplified(a), e, a)))
test('tulisan tidak sah ditolak parser (tanpa eval)', () => kasus.gagal.forEach((a) => assert.equal(tryParse(a), null, a)))
test('substitusi nilai', () => kasus.nilai.forEach(([a, v, e]) => assert.equal(parse(a).evaluate(v), e, a)))
test('penyaring kebocoran jawaban', () => {
  const soalById = Object.fromEntries(m9.soal.map((x) => [x.id, x]))
  kasus.bocor.forEach(([id, t, e]) => assert.equal(memuatJawaban(t, soalById[id]), e, `${id} "${t}"`))
})
test('asisten tanpa server: balasan sama persis dengan Python (tests/fixtures/asisten-kasus.json)', () => {
  for (const sk of kasusAsisten.skenario) {
    let riwayat = [], tahap = 1, tingkat = 1
    for (const g of sk.giliran) {
      const j = jawabLokal({ langkah: langkahById[sk.langkah_id], tahap, tingkat, pesan: g.pesan, jawaban: g.jawaban, riwayat })
      for (const k of Object.keys(g.harapan)) assert.deepEqual(j[k], g.harapan[k], `${sk.langkah_id} "${g.pesan || g.jawaban}" ${k}`)
      if (g.pesan) riwayat.push({ peran: 'siswa', teks: g.pesan })
      riwayat.push({ peran: 'asisten', teks: j.balasan })
      tahap = j.tahap_berikut
      tingkat = j.tingkat
    }
  }
})
test('pesan untuk AI sama persis dengan Python (tanpa kunci, nilai, pembahasan, rubrik)', () => {
  const soalDariLangkah = Object.fromEntries(m9.soal.flatMap((x) => x.langkah.map((l) => [l.id, x])))
  for (const k of kasusAsisten.pesan_ai) {
    const l = langkahById[k.langkah_id]
    const pesan = susunPesan(soalDariLangkah[k.langkah_id], l, k.tahap, k.tingkat, k.status, k.pesan, k.riwayat, k.diag)
    assert.deepEqual(pesan, k.harapan, k.langkah_id)
    const teks = JSON.stringify(pesan)
    assert.ok(!teks.includes(l.explain), `${l.id}: pembahasan terkirim ke AI`)
    if (l.kunci) assert.ok(!teks.includes(`"${l.kunci}"`), `${l.id}: kunci terkirim ke AI`)
  }
})
test('asisten tanpa server: tidak pernah membocorkan jawaban', () => {
  const soalDariLangkah = Object.fromEntries(m9.soal.flatMap((x) => x.langkah.map((l) => [l.id, x])))
  for (const sk of kasusAsisten.skenario)
    for (const g of sk.giliran) assert.ok(!memuatJawaban(g.harapan.balasan, soalDariLangkah[sk.langkah_id]), `${sk.langkah_id}: ${g.harapan.balasan}`)
})
test('kasus penilaian latihan/kuis untuk mesin Python sudah diperbarui (npm run kasus-uraian)', () => {
  const tersimpan = bacaJSON('../tests/fixtures/uraian-kasus.json')
  assert.deepEqual(buatKasus(), tersimpan, 'Soal berubah: jalankan "npm run kasus-uraian" lalu "npm run test:api"')
})
test('pemeriksaan langkah M9', () =>
  kasus.langkah.forEach(([id, j, st, sk]) => {
    const r = periksaLangkah(langkahById[id], j)
    assert.deepEqual([r.status, r.skor], [st, sk], `${id} "${j}"`)
  }))

console.log('\n🤖 Asisten dengan AI (versi JavaScript untuk Supabase)')
{
  const soal3 = m9.soal.find((x) => x.id === 'ml3')
  const l33 = langkahById['ml3-3']
  const aiTiruan = (teks) => async () => teks
  const tungguSemua = []
  const ujiAsync = (nama, fn) => tungguSemua.push(fn().then(() => { passed++; console.log('  ✔', nama) }, (e) => { failed++; console.error('  ✘', nama, '\n     ', e.message) }))
  ujiAsync('balasan AI yang aman dipakai', async () => {
    const j = await jawabAI({ soal: soal3, langkah: l33, pesan: 'mulai dari mana?', panggilAI: aiTiruan('Suku mana saja yang memuat y?') })
    assert.equal(j.sumber, 'ai')
  })
  ujiAsync('balasan AI yang membocorkan jawaban dibuang', async () => {
    const j = await jawabAI({ soal: soal3, langkah: l33, panggilAI: aiTiruan('Jawabannya 11 + 4y ya!') })
    assert.ok(j.sumber === 'bawaan' && j.disaring && !j.balasan.includes('11 + 4y'))
  })
  ujiAsync('balasan AI yang mengulang dibuang', async () => {
    const riwayat = [{ peran: 'siswa', teks: 'bingung' }, { peran: 'asisten', teks: 'Coba kelompokkan suku y dulu.' }]
    const j = await jawabAI({ soal: soal3, langkah: l33, riwayat, panggilAI: aiTiruan('Coba kelompokkan suku y dulu.') })
    assert.ok(j.sumber === 'bawaan' && j.balasan !== 'Coba kelompokkan suku y dulu.')
  })
  ujiAsync('AI gagal tetap ada balasan bawaan', async () => {
    const j = await jawabAI({ soal: soal3, langkah: l33, panggilAI: async () => { throw new Error('putus') } })
    assert.ok(j.sumber === 'bawaan' && j.balasan)
  })
  ujiAsync('model Gemini sibuk: pindah ke model berikutnya', async () => {
    const dicoba = []
    const fetchFn = async (url, opsi) => {
      dicoba.push(JSON.parse(opsi.body).model)
      return dicoba.length === 1 ? { status: 503, ok: false } : { status: 200, ok: true, json: async () => ({ choices: [{ message: { content: 'Apa yang **ditanyakan** $x$?' } }] }) }
    }
    const teks = await buatPanggilGemini({ kunci: 'uji', fetchFn })([])
    assert.equal(teks, 'Apa yang ditanyakan x?')
    assert.equal(dicoba.length, 2)
  })
  test('format LaTeX dibuang dari balasan AI', () => assert.equal(rapikanBalasan('Hitung $3 \times 2y$\n\n**ya**'), 'Hitung 3 × 2y ya'))
  await Promise.all(tungguSemua)
}

console.log('\n☁️  Supabase Edge Function "asisten"')
test('salinan mesin di supabase/functions/_shared identik dengan aslinya (npm run salin-supabase)', () => {
  for (const f of FILE_SALINAN) assert.equal(fs.readFileSync(tujuan(f), 'utf8'), fs.readFileSync(asli(f), 'utf8'), `${f} berbeda: jalankan "npm run salin-supabase"`)
})
test('migrasi database: RLS aktif, tabel tertutup untuk publik, tanpa kolom data pribadi', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261127000000_kuota_asisten.sql', import.meta.url), 'utf8')
  assert.match(sql, /enable row level security/)
  assert.match(sql, /revoke all on table public\.kuota_asisten from anon, authenticated/)
  assert.match(sql, /grant execute on function public\.pakai_kuota\(text, integer, integer\) to service_role/)
  assert.ok(!/\b(nama|email|telepon|hp|tanggal_lahir)\b\s+text/i.test(sql), 'ada kolom data pribadi')
})
test('Edge Function: tidak ada kunci API tertulis di kode', () => {
  for (const f of ['../supabase/functions/asisten/index.ts', '../supabase/functions/asisten/handler.js']) {
    const kode = fs.readFileSync(new URL(f, import.meta.url), 'utf8')
    assert.ok(!/AIza[0-9A-Za-z_-]{20,}|sbp_[0-9a-f]{20,}/.test(kode), `${f} memuat kunci`)
  }
})
test('Edge Function: validasi masukan sama dengan backend Python', () => {
  const dasar = { siswa_id: 'siswa-uji-0001', langkah_id: 'ml3-3' }
  assert.ok(validasi(dasar).ok)
  for (const buruk of [{ siswa_id: 'nama saya' }, { tahap: 7 }, { tingkat: 0 }, { pesan: 'x'.repeat(301) }, { riwayat: Array(21).fill({ peran: 'siswa', teks: 'a' }) }, { riwayat: [{ peran: 'guru', teks: 'a' }] }])
    assert.ok(!validasi({ ...dasar, ...buruk }).ok, JSON.stringify(buruk).slice(0, 40))
})
{
  const ASAL = 'https://dwirevarahmadiniyah.github.io'
  const minta = (isi, asal = ASAL, method = 'POST') =>
    new Request('https://contoh.supabase.co/functions/v1/asisten', { method, headers: { origin: asal, 'content-type': 'application/json' }, body: method === 'POST' ? JSON.stringify(isi) : undefined })
  const gemini = (teks) => async () => ({ status: 200, ok: true, json: async () => ({ choices: [{ message: { content: teks } }] }) })
  const kuotaMem = () => { const n = {}; return async (id, batas) => { n[id] = (n[id] ?? 0) + 1; return n[id] > batas ? -1 : batas - n[id] } }
  const env = { GEMINI_API_KEY: 'kunci-uji-rahasia', ALLOWED_ORIGINS: ASAL, KUOTA_HARIAN: '2', KUOTA_GLOBAL: '100' }
  const tunggu = []
  const ujiAsync = (nama, fn) => tunggu.push(fn().then(() => { passed++; console.log('  ✔', nama) }, (e) => { failed++; console.error('  ✘', nama, '\n     ', e.message) }))
  const isi = { siswa_id: 'siswa-uji-0001', langkah_id: 'ml3-3', pesan: 'bingung' }
  ujiAsync('Edge Function: membimbing dengan Gemini, kunci tidak pernah dikirim balik', async () => {
    const r = await buatHandler({ env, pakaiKuota: kuotaMem(), fetchFn: gemini('Suku mana yang memuat y?') })(minta(isi))
    const teks = await r.text()
    assert.equal(r.status, 200)
    assert.equal(JSON.parse(teks).sumber, 'ai')
    assert.equal(r.headers.get('access-control-allow-origin'), ASAL)
    assert.ok(!teks.includes('kunci-uji-rahasia'))
  })
  ujiAsync('Edge Function: balasan Gemini yang bocor dibuang', async () => {
    const r = await buatHandler({ env, pakaiKuota: kuotaMem(), fetchFn: gemini('Jawabannya 4y + 11') })(minta(isi))
    const j = await r.json()
    assert.ok(j.sumber === 'bawaan' && j.disaring)
  })
  ujiAsync('Edge Function: kuota harian habis → 429', async () => {
    const h = buatHandler({ env, pakaiKuota: kuotaMem(), fetchFn: gemini('Apa yang ditanyakan?') })
    assert.equal((await h(minta(isi))).status, 200)
    assert.equal((await h(minta(isi))).status, 200)
    assert.equal((await h(minta(isi))).status, 429)
  })
  ujiAsync('Edge Function: website lain ditolak (403), GET tidak membocorkan kunci', async () => {
    const h = buatHandler({ env, pakaiKuota: kuotaMem() })
    assert.equal((await h(minta(isi, 'https://situs-lain.com'))).status, 403)
    const g = await h(minta(null, ASAL, 'GET'))
    assert.deepEqual(await g.json(), { status: 'ok', ai_siap: true })
  })
  ujiAsync('Edge Function: database bermasalah → tetap membimbing tanpa AI', async () => {
    let dipanggil = false
    const h = buatHandler({ env, pakaiKuota: async () => { throw new Error('db') }, fetchFn: async () => { dipanggil = true } })
    const j = await (await h(minta(isi))).json()
    assert.ok(j.sumber === 'bawaan' && !dipanggil)
  })
  ujiAsync('Edge Function: langkah tidak dikenal → 404, masukan buruk → 422', async () => {
    const h = buatHandler({ env, pakaiKuota: kuotaMem() })
    assert.equal((await h(minta({ ...isi, langkah_id: 'zzz' }))).status, 404)
    assert.equal((await h(minta({ ...isi, tahap: 9 }))).status, 422)
  })
  await Promise.all(tunggu)
}

console.log('\n🧸 Karakter')
test('ada 7 karakter chibi', () => assert.equal(buddies.length, 7))

console.log(`\n${failed ? `❌ ${failed} tes gagal` : '✅ Semua tes lulus'} (${passed} lulus)\n`)
if (failed) process.exitCode = 1
