"""Asisten Belajar (RMT): mesin menilai, AI hanya membimbing, jawaban tidak pernah bocor."""
import json

import pytest
from fastapi.testclient import TestClient

import asisten
import main

klien = TestClient(main.app)
ID = "siswa-uji-0001"


@pytest.fixture(autouse=True)
def bersih(monkeypatch):
    # Setiap tes mulai dengan kuota baru dan tanpa kunci AI
    monkeypatch.setattr(main, "KUOTA", asisten.Kuota())
    for k in ("GEMINI_API_KEY", "DEEPSEEK_API_KEY", "AI_PROVIDER", "AI_MODEL", "KUOTA_HARIAN"):
        monkeypatch.delenv(k, raising=False)


def tanya(**isi):
    data = {"siswa_id": ID, "langkah_id": "ml3-3", "tahap": 1, "tingkat": 1, "pesan": "", "jawaban": ""}
    data.update(isi)
    return klien.post("/api/asisten", json=data)


def pakai_ai_tiruan(monkeypatch, balasan, catat=None):
    monkeypatch.setenv("GEMINI_API_KEY", "kunci-uji-rahasia")

    def palsu(pesan):
        if catat is not None:
            catat.extend(pesan)
        return balasan

    monkeypatch.setattr(asisten, "panggil_ai", palsu)


def test_tanpa_kunci_tetap_membimbing_dengan_teks_bawaan():
    r = tanya(pesan="Aku bingung")
    assert r.status_code == 200
    j = r.json()
    assert j["sumber"] == "bawaan" and j["tahap"] == 1 and j["tahap_berikut"] == 2
    assert "diketahui" in j["balasan"]


def test_petunjuk_tiga_tingkat_tanpa_jawaban_akhir():
    soal = main.SOAL_DARI_LANGKAH["ml3-3"]
    teks = [tanya(tingkat=t).json()["balasan"] for t in (1, 2, 3)]
    assert len(set(teks)) == 3
    for t in teks:
        assert not asisten.memuat_jawaban(t, soal)


def test_mesin_yang_menilai_bukan_ai(monkeypatch):
    pakai_ai_tiruan(monkeypatch, "Bagus! Apa yang kamu pelajari dari langkah ini?")
    j = tanya(jawaban="4y + 11").json()
    assert j["status"] == "benar" and j["tahap"] == 5
    j = tanya(jawaban="4y + 5").json()
    assert j["status"] == "salah" and j["tahap"] == 4


def test_balasan_ai_yang_membocorkan_jawaban_dibuang(monkeypatch):
    pakai_ai_tiruan(monkeypatch, "Gampang, jawabannya 11 + 4y ya!")
    j = tanya(pesan="kasih tahu jawabannya dong").json()
    assert j["sumber"] == "bawaan" and j["disaring"] is True
    assert "11 + 4y" not in j["balasan"]


def test_balasan_ai_yang_aman_dipakai(monkeypatch):
    pakai_ai_tiruan(monkeypatch, "Suku mana saja yang memuat y?")
    j = tanya(pesan="mulai dari mana?").json()
    assert j["sumber"] == "ai" and j["balasan"] == "Suku mana saja yang memuat y?"


def test_ai_tidak_pernah_menerima_kunci_atau_pembahasan(monkeypatch):
    dikirim = []
    pakai_ai_tiruan(monkeypatch, "Apa yang ditanyakan soal ini?", dikirim)
    for lid, l in main.LANGKAH.items():
        tanya(langkah_id=lid, tingkat=3, pesan="tolong")
        teks = json.dumps(dikirim, ensure_ascii=False)
        assert l["explain"] not in teks
        if l["tipe"] != "manual":
            assert not any(s in teks for s in [f'"{l["kunci"]}"', l["explain"]])
        dikirim.clear()


def test_ai_gagal_tetap_ada_balasan(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "kunci-uji-rahasia")

    def gagal(pesan):
        raise RuntimeError("jaringan putus")

    monkeypatch.setattr(asisten, "panggil_ai", gagal)
    j = tanya().json()
    assert j["sumber"] == "bawaan" and j["balasan"]


def test_kuota_harian(monkeypatch):
    monkeypatch.setenv("KUOTA_HARIAN", "2")
    assert tanya().json()["sisa_kuota"] == 1
    assert tanya().json()["sisa_kuota"] == 0
    r = tanya()
    assert r.status_code == 429 and "habis" in r.json()["detail"]
    # siswa lain punya kuota sendiri
    assert klien.post("/api/asisten", json={"siswa_id": "siswa-lain-0002", "langkah_id": "ml3-3"}).status_code == 200


def test_kunci_api_tidak_pernah_dikirim_ke_peramban(monkeypatch):
    pakai_ai_tiruan(monkeypatch, "Apa yang diketahui?")
    for r in (tanya(), klien.get("/api/kesehatan"), klien.get("/api/literasi")):
        assert "kunci-uji-rahasia" not in r.text


@pytest.mark.parametrize(
    "isi,kode",
    [({"pesan": "x" * 301}, 422), ({"siswa_id": "nama saya"}, 422), ({"tahap": 7}, 422), ({"langkah_id": "zzz"}, 404)],
)
def test_masukan_tidak_sah_ditolak(isi, kode):
    assert tanya(**isi).status_code == kode


@pytest.mark.parametrize(
    "tahap,status,harapan",
    [(1, None, (1, 2)), (2, None, (2, 3)), (3, None, (3, 4)), (1, "salah", (4, 4)), (4, "benar", (5, 6)), (6, None, (6, 6)), (2, "manual", (5, 6))],
)
def test_alur_enam_tahap(tahap, status, harapan):
    assert asisten.tentukan_tahap(tahap, status) == harapan


class _Jawaban:
    def __init__(self, kode, teks=""):
        self.status_code = kode
        self._teks = teks

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")

    def json(self):
        return {"choices": [{"message": {"content": self._teks}}]}


def test_model_sibuk_atau_dihapus_pindah_ke_model_berikutnya(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "kunci-uji-rahasia")
    dicoba = []

    def post(url, headers, json, timeout):
        dicoba.append(json["model"])
        return _Jawaban(503) if len(dicoba) == 1 else _Jawaban(200, "Apa yang ditanyakan?")

    monkeypatch.setattr(asisten.httpx, "post", post)
    assert asisten.panggil_ai([{"role": "user", "content": "halo"}]) == "Apa yang ditanyakan?"
    assert len(dicoba) == 2 and dicoba[0] != dicoba[1]


def test_ai_model_kosong_memakai_daftar_bawaan(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "kunci-uji-rahasia")
    monkeypatch.setenv("AI_MODEL", "")
    assert asisten.penyedia_aktif()["model"] == asisten.PENYEDIA["gemini"]["model"]
    monkeypatch.setenv("AI_MODEL", "gemini-pilihan-saya")
    assert asisten.penyedia_aktif()["model"] == ["gemini-pilihan-saya"]


def test_format_latex_dibuang():
    assert asisten.rapikan_balasan("Suku mana yang memuat $y$?\n\n**Coba** lagi.") == "Suku mana yang memuat y? Coba lagi."
    assert asisten.rapikan_balasan("Hitung $3 " + chr(92) + "times 2y$") == "Hitung 3 × 2y"


def percakapan(n, pesan_siswa="aku bingung", **isi):
    """Simulasi siswa yang bertanya n kali pada langkah yang sama (riwayat dikirim seperti di aplikasi)."""
    riwayat, balasan = [], []
    for _ in range(n):
        j = tanya(pesan=pesan_siswa, riwayat=riwayat, **isi).json()
        balasan.append(j)
        riwayat += [{"peran": "siswa", "teks": pesan_siswa}, {"peran": "asisten", "teks": j["balasan"]}]
    return balasan


def test_tanpa_ai_tidak_pernah_mengulang_kalimat_yang_sama():
    hasil = percakapan(8)
    teks = [j["balasan"] for j in hasil]
    assert len(set(teks)) == len(teks), teks


def test_petunjuk_makin_jelas_saat_siswa_masih_bingung():
    tingkat = [j["tingkat"] for j in percakapan(4)]
    assert tingkat == [1, 2, 3, 3]


def test_minta_contoh_langsung_diberi_contoh_soal_serupa():
    j = tanya(pesan="beri contoh lain dong").json()
    assert j["balasan"] == main.LANGKAH["ml3-3"]["contohSerupa"]


def test_ai_menerima_riwayat_percakapan(monkeypatch):
    dikirim = []
    pakai_ai_tiruan(monkeypatch, "Bagian mana yang membuatmu bingung?", dikirim)
    riwayat = [{"peran": "siswa", "teks": "apa itu suku sejenis?"}, {"peran": "asisten", "teks": "Suku sejenis punya variabel dan pangkat sama."}]
    tanya(pesan="masih bingung", riwayat=riwayat)
    peran = [m["role"] for m in dikirim]
    assert peran == ["system", "user", "assistant", "user"]
    assert dikirim[-1]["content"] == "masih bingung"


def test_balasan_ai_yang_mengulang_diganti(monkeypatch):
    pakai_ai_tiruan(monkeypatch, "Coba kelompokkan suku y dulu.")
    riwayat = [{"peran": "siswa", "teks": "bingung"}, {"peran": "asisten", "teks": "Coba kelompokkan suku y dulu."}]
    j = tanya(pesan="bingung", riwayat=riwayat).json()
    assert j["sumber"] == "bawaan" and j["balasan"] != "Coba kelompokkan suku y dulu."


def test_riwayat_terlalu_panjang_ditolak():
    r = tanya(riwayat=[{"peran": "siswa", "teks": "a"}] * 21)
    assert r.status_code == 422


@pytest.mark.parametrize(
    "langkah_id,jawaban,harapan",
    [
        ("ml3-1", "6y + 1", "Bagian yang sudah tepat: suku y. Bagian yang perlu dicek: angka tanpa huruf (konstanta)."),
        ("ml3-2", "-2y - 8", "Bagian yang sudah tepat: suku y. Bagian yang perlu dicek: angka tanpa huruf (konstanta)."),
        ("ml3-3", "4y + 11 + x", "Bagian yang sudah tepat: suku y, angka tanpa huruf (konstanta). Ada bagian yang seharusnya tidak muncul: suku x."),
    ],
)
def test_diagnosis_menunjuk_bagian_yang_salah_tanpa_menyebut_jawaban(langkah_id, jawaban, harapan):
    l = main.LANGKAH[langkah_id]
    d = asisten.diagnosis(l, jawaban)
    assert d == harapan
    assert not asisten.memuat_jawaban(d, main.SOAL_DARI_LANGKAH[langkah_id])


def test_diagnosis_dikirim_ke_ai(monkeypatch):
    dikirim = []
    pakai_ai_tiruan(monkeypatch, "Coba cek lagi 3 dikali 1.", dikirim)
    tanya(langkah_id="ml3-1", jawaban="6y + 1", pesan="ini benar?")
    assert "Bagian yang perlu dicek: angka tanpa huruf" in dikirim[0]["content"]


KASUS_ASISTEN = json.loads((main.DIR_KONTEN.parent / "tests" / "fixtures" / "asisten-kasus.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("sk", KASUS_ASISTEN["skenario"], ids=lambda sk: sk["langkah_id"])
def test_asisten_tanpa_ai_sama_dengan_kasus_bersama(sk):
    l, soal = main.LANGKAH[sk["langkah_id"]], main.SOAL_DARI_LANGKAH[sk["langkah_id"]]
    riwayat, tahap, tingkat = [], 1, 1
    for g in sk["giliran"]:
        j = asisten.jawab(soal, l, tahap, tingkat, g["pesan"], g["jawaban"], riwayat)
        assert {k: j[k] for k in g["harapan"]} == g["harapan"]
        assert not asisten.memuat_jawaban(j["balasan"], soal)
        if g["pesan"]:
            riwayat.append({"peran": "siswa", "teks": g["pesan"]})
        riwayat.append({"peran": "asisten", "teks": j["balasan"]})
        tahap, tingkat = j["tahap_berikut"], j["tingkat"]


@pytest.mark.parametrize("k", KASUS_ASISTEN["pesan_ai"], ids=lambda k: k["langkah_id"])
def test_pesan_ai_sama_dengan_kasus_bersama(k):
    l, soal = main.LANGKAH[k["langkah_id"]], main.SOAL_DARI_LANGKAH[k["langkah_id"]]
    assert asisten.susun_pesan(soal, l, k["tahap"], k["tingkat"], k["status"], k["pesan"], k["riwayat"], k["diag"]) == k["harapan"]

