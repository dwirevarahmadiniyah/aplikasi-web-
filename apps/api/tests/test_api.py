"""Uji endpoint backend."""
import json

from fastapi.testclient import TestClient

from main import KOLOM_RAHASIA, app

klien = TestClient(app)


def semua_kunci(data):
    if isinstance(data, dict):
        for k, v in data.items():
            yield k
            yield from semua_kunci(v)
    elif isinstance(data, list):
        for v in data:
            yield from semua_kunci(v)


def test_kesehatan_tidak_mengirim_kunci_ai(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "rahasia-contoh")
    r = klien.get("/api/kesehatan")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "ai_siap": True}
    assert "rahasia-contoh" not in r.text


def test_daftar_soal_tanpa_kolom_rahasia():
    r = klien.get("/api/literasi")
    assert r.status_code == 200
    assert not (set(semua_kunci(r.json())) & KOLOM_RAHASIA)
    assert "28" not in json.dumps(r.json()["soal"][0]["langkah"][1])


def test_periksa_benar():
    r = klien.post("/api/periksa", json={"langkah_id": "ml4-1", "jawaban": "4x + 8"})
    assert r.json()["status"] == "benar" and r.json()["skor"] == 2
    assert "explain" in r.json()


def test_periksa_salah():
    r = klien.post("/api/periksa", json={"langkah_id": "ml4-2", "jawaban": "7"})
    assert r.json()["status"] == "salah" and r.json()["skor"] == 0


def test_jawaban_kosong_tidak_membuka_pembahasan():
    r = klien.post("/api/periksa", json={"langkah_id": "ml4-2", "jawaban": ""})
    assert r.json()["status"] == "kosong"
    assert "explain" not in r.json() and "rubrik" not in r.json()


def test_langkah_tidak_dikenal():
    assert klien.post("/api/periksa", json={"langkah_id": "zzz", "jawaban": "1"}).status_code == 404


def test_jawaban_terlalu_panjang_ditolak():
    r = klien.post("/api/periksa", json={"langkah_id": "ml4-1", "jawaban": "x" * 501})
    assert r.status_code == 422
