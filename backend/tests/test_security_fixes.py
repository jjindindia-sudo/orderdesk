"""Security fix regression tests: CORS, numeric bounds."""
import os
import pytest
import requests
from pathlib import Path

BASE_URL = None
fe_env = Path("/app/frontend/.env")
for line in fe_env.read_text().splitlines():
    if line.startswith("REACT_APP_BACKEND_URL="):
        BASE_URL = line.split("=", 1)[1].strip()
        break
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def cleanup(session):
    created = {"orders": [], "clients": []}
    yield created
    for oid in created["orders"]:
        try: session.delete(f"{API}/orders/{oid}", timeout=10)
        except Exception: pass
    for cid in created["clients"]:
        try: session.delete(f"{API}/clients/{cid}", timeout=10)
        except Exception: pass


@pytest.fixture(scope="module")
def client_sec(session, cleanup):
    r = session.post(f"{API}/clients", json={"name": "SecTest_Client"}, timeout=10)
    assert r.status_code == 200
    cleanup["clients"].append(r.json()["id"])
    return r.json()


# ---------- CORS: allow_credentials must be False ----------
def test_cors_no_credentials_on_get(session):
    r = session.get(f"{API}/reports/summary",
                    headers={"Origin": "https://evil.example.com"}, timeout=10)
    assert r.status_code == 200
    # allow-credentials header must NOT be 'true'
    val = r.headers.get("access-control-allow-credentials", "").lower()
    assert val != "true", f"Expected no credentials, got '{val}'"


def test_cors_no_credentials_on_preflight(session):
    r = requests.options(f"{API}/reports/summary", headers={
        "Origin": "https://evil.example.com",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "content-type",
    }, timeout=10)
    val = r.headers.get("access-control-allow-credentials", "").lower()
    assert val != "true", f"Expected no credentials in preflight, got '{val}'"


# ---------- Numeric upper bounds ----------
def test_tax_over_100_rejected(session, client_sec):
    r = session.post(f"{API}/orders", json={
        "client_id": client_sec["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 1, "price": 10, "tax_pct": 150}],
    }, timeout=10)
    assert r.status_code == 400
    detail = r.json().get("detail", "")
    assert "Tax" in detail or "tax" in detail


def test_quantity_over_max_rejected(session, client_sec):
    r = session.post(f"{API}/orders", json={
        "client_id": client_sec["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 10_000_001, "price": 10}],
    }, timeout=10)
    assert r.status_code == 400


def test_price_over_max_rejected(session, client_sec):
    r = session.post(f"{API}/orders", json={
        "client_id": client_sec["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 1, "price": 1_000_000_001}],
    }, timeout=10)
    assert r.status_code == 400


def test_valid_order_still_creates(session, client_sec, cleanup):
    r = session.post(f"{API}/orders", json={
        "client_id": client_sec["id"], "order_date": "2026-01-15",
        "items": [{"item": "Steel", "quantity": 10, "price": 100, "tax_pct": 18}],
    }, timeout=10)
    assert r.status_code == 200, r.text
    body = r.json()
    cleanup["orders"].append(body["id"])
    # 10*100 = 1000, tax 18% = 180, total 1180
    assert body["subtotal"] == 1000
    assert body["tax_total"] == 180
    assert body["total"] == 1180


def test_put_order_tax_bounds(session, client_sec, cleanup):
    o = session.post(f"{API}/orders", json={
        "client_id": client_sec["id"], "order_date": "2026-01-15",
        "items": [{"item": "P", "quantity": 1, "price": 10}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])
    r = session.put(f"{API}/orders/{o['id']}", json={
        "client_id": client_sec["id"], "order_date": "2026-01-15",
        "items": [{"item": "P", "quantity": 1, "price": 10, "tax_pct": 200}],
    }, timeout=10)
    assert r.status_code == 400


# ---------- Formula injection client for frontend test (leave in DB briefly) ----------
def test_can_create_client_with_formula_name(session, cleanup):
    r = session.post(f"{API}/clients", json={"name": "SecTest_=2+5 Traders"}, timeout=10)
    assert r.status_code == 200
    cleanup["clients"].append(r.json()["id"])
