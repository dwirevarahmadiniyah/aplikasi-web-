"""Penilaian Latihan/Kuis versi Python harus SAMA dengan mesin JavaScript.

Kasus dibuat dari semua soal oleh `npm run kasus-uraian` (tests/fixtures/uraian-kasus.json).
"""
import json
from pathlib import Path

import pytest

from engine.penilaian import nilai_pg, nilai_uraian, rekap

KASUS = json.loads((Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "uraian-kasus.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("k", KASUS["uraian"], ids=lambda k: f'{k["soal"]["id"]}:{k["jawaban"]}')
def test_uraian_sama_dengan_js(k):
    assert nilai_uraian(k["soal"], k["jawaban"])["status"] == k["status"]


def test_pilihan_ganda_sama_dengan_js():
    for k in KASUS["pg"]:
        assert nilai_pg(k["soal"], k["pilihan"])["status"] == k["status"], k


@pytest.mark.parametrize("k", KASUS["rekap"])
def test_rekap_nilai_sama_dengan_js(k):
    assert rekap(k["hasil"]) == k["rekap"]


def test_semua_soal_tercakup():
    ids = {k["soal"]["id"] for k in KASUS["uraian"]}
    assert len(ids) == 36  # 8 bab × 3 uraian latihan + 12 uraian kuis
