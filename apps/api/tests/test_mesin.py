"""Mesin Python harus memberi hasil yang SAMA dengan mesin JavaScript.

Kasus bersama: tests/fixtures/mesin-kasus.json (juga dipakai oleh `npm test`).
"""
import json
from pathlib import Path

import pytest

from engine.aljabar import equivalent, evaluate, is_simplified, parse, try_parse
from engine.literasi import memuat_jawaban, periksa_langkah

AKAR = Path(__file__).resolve().parents[3]
KASUS = json.loads((AKAR / "tests" / "fixtures" / "mesin-kasus.json").read_text(encoding="utf-8"))
M9 = json.loads((AKAR / "content" / "m9-literasi.json").read_text(encoding="utf-8"))
LANGKAH = {l["id"]: l for s in M9["soal"] for l in s["langkah"]}
SOAL = {s["id"]: s for s in M9["soal"]}


@pytest.mark.parametrize("a,b,harapan", KASUS["setara"])
def test_kesetaraan(a, b, harapan):
    assert equivalent(a, b) is harapan


@pytest.mark.parametrize("teks,harapan", KASUS["sederhana"])
def test_paling_sederhana(teks, harapan):
    assert is_simplified(teks) is harapan


@pytest.mark.parametrize("teks", KASUS["gagal"])
def test_tulisan_tidak_sah_ditolak(teks):
    assert try_parse(teks) is None


@pytest.mark.parametrize("ekspr,nilai,harapan", KASUS["nilai"])
def test_substitusi(ekspr, nilai, harapan):
    assert evaluate(parse(ekspr), nilai) == harapan


@pytest.mark.parametrize("langkah_id,jawaban,status,skor", KASUS["langkah"])
def test_periksa_langkah(langkah_id, jawaban, status, skor):
    hasil = periksa_langkah(LANGKAH[langkah_id], jawaban)
    assert (hasil["status"], hasil["skor"]) == (status, skor)


def test_parser_tidak_menjalankan_kode():
    # Tulisan berbahaya hanya dianggap tulisan, tidak pernah dijalankan
    for teks in ["__import__('os').system('dir')", "open('x')", "lambda: x; 1", "1;2", "exec('1')"]:
        assert try_parse(teks) is None


@pytest.mark.parametrize("soal_id,teks,harapan", KASUS["bocor"])
def test_penyaring_kebocoran_jawaban(soal_id, teks, harapan):
    assert memuat_jawaban(teks, SOAL[soal_id]) is harapan
