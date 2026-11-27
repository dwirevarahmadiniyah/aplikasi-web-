"""Aturan konten: kode temuan dan Cognitive Load Theory (CLT)."""
import json
from pathlib import Path

from engine.aljabar import evaluate, parse
from engine.clt import cek_soal_literasi
from engine.literasi import periksa_langkah, rekap_soal

AKAR = Path(__file__).resolve().parents[3]
TEMUAN = json.loads((AKAR / "content" / "temuan.json").read_text(encoding="utf-8"))
M9 = json.loads((AKAR / "content" / "m9-literasi.json").read_text(encoding="utf-8"))
SEMUA_KODE = {k["kode"] for k in TEMUAN["kode"]}


def test_kode_temuan_unik():
    assert len(SEMUA_KODE) == len(TEMUAN["kode"])


def test_modul_literasi_mencakup_semua_kode():
    assert set(M9["kode"]) == SEMUA_KODE


def test_kode_soal_valid():
    for soal in M9["soal"]:
        assert set(soal["kode"]) <= SEMUA_KODE, soal["id"]


def test_aturan_clt():
    pelanggaran = [p for soal in M9["soal"] for p in cek_soal_literasi(soal)]
    assert pelanggaran == []


def test_skor_maksimal_10_per_soal():
    for soal in M9["soal"]:
        assert rekap_soal(soal, {})["maks"] == M9["skorMaksPerSoal"], soal["id"]


def test_kunci_diterima_pemeriksa():
    for soal in M9["soal"]:
        for l in soal["langkah"]:
            if l["tipe"] == "manual":
                continue
            assert periksa_langkah(l, l["kunci"])["status"] == "benar", l["id"]
            if "cek" in l:
                assert evaluate(parse(l["cek"]["ekspr"]), l["cek"]["nilai"]) == l["nilai"], l["id"]


def test_contoh_format_tidak_membocorkan_kunci():
    for soal in M9["soal"]:
        for l in soal["langkah"]:
            if l["tipe"] != "manual":
                assert periksa_langkah(l, l["contohFormat"])["status"] != "benar", l["id"]
