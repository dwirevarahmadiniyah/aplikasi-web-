"""Pemeriksa langkah soal Literasi Matematika (padanan src/utils/literasi.js).

Benar/salah SELALU ditentukan kode ini, bukan AI.
"""
from __future__ import annotations

from .aljabar import constant_value, equivalent, is_constant, is_simplified, try_parse


def periksa_langkah(langkah: dict, jawaban: object) -> dict:
    teks = str(jawaban if jawaban is not None else "").strip()
    if not teks:
        return {"status": "kosong", "skor": 0}
    if langkah["tipe"] == "manual":
        return {"status": "manual", "skor": None}
    siswa = try_parse(teks)
    if siswa is None:
        return {"status": "format", "skor": 0}
    if langkah["tipe"] == "angka":
        benar = is_constant(siswa) and abs(constant_value(siswa) - langkah["nilai"]) < 1e-6
        return {"status": "benar", "skor": langkah["maks"]} if benar else {"status": "salah", "skor": 0}
    if equivalent(siswa, langkah["kunci"]):
        if langkah.get("sederhana") and not is_simplified(teks):
            return {"status": "setara", "skor": 0}
        return {"status": "benar", "skor": langkah["maks"]}
    return {"status": "salah", "skor": 0}


def rekap_soal(soal: dict, hasil: dict) -> dict:
    otomatis = maks_otomatis = maks_manual = manual_terisi = 0
    for l in soal["langkah"]:
        h = hasil.get(l["id"])
        if l["tipe"] == "manual":
            maks_manual += l["maks"]
            if h and h["status"] == "manual":
                manual_terisi += 1
        else:
            maks_otomatis += l["maks"]
            otomatis += (h or {}).get("skor") or 0
    return {
        "otomatis": otomatis,
        "maksOtomatis": maks_otomatis,
        "maksManual": maks_manual,
        "manualTerisi": manual_terisi,
        "maks": maks_otomatis + maks_manual,
    }


# ------------------------------------------------------------------
# Penyaring kebocoran jawaban (padanan memuatJawaban() di src/utils/literasi.js)
# ------------------------------------------------------------------
import re as _re

from .aljabar import is_simplified as _is_simplified

_TOKEN_MAT = _re.compile(r"^[0-9a-z().,²³^*/·×+\-−]+$")
_KATA = _re.compile(r"^[a-z]{2,}[.,]?$")


def _ringkas(s) -> str:
    return _re.sub(r"\s+", "", _re.sub(r"[−–—]", "-", str(s if s is not None else "").lower()))


def potongan_matematika(teks) -> list[str]:
    hasil: list[str] = []
    run: list[str] = []

    def tutup():
        if run:
            c = _re.sub(r"^[.,]+|[.,]+$", "", " ".join(run))
            if _re.search(r"[0-9]", c):
                hasil.append(c)
        run.clear()

    for tok in _re.split(r"\s+", str(teks if teks is not None else "").lower()):
        if tok and _TOKEN_MAT.match(tok) and not _KATA.match(tok):
            run.append(tok)
        else:
            tutup()
    tutup()
    return hasil


def memuat_jawaban(teks, soal: dict) -> bool:
    otomatis = [l for l in soal["langkah"] if l["tipe"] != "manual"]
    t = _ringkas(teks)
    for l in otomatis:
        k = _ringkas(l["kunci"])
        if len(k) >= 3 and k in t:
            return True
    for c in potongan_matematika(teks):
        p = try_parse(c)
        if p is None:
            continue
        for l in otomatis:
            if l["tipe"] == "angka":
                if is_constant(p) and abs(constant_value(p) - l["nilai"]) < 1e-6:
                    return True
            elif equivalent(p, l["kunci"]) and _is_simplified(c):
                return True
    return False
