"""Backend tests for Sales Order Management API (multi-item schema with discount/tax)."""
import os
import pytest
import requests
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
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
        try:
            session.delete(f"{API}/orders/{oid}", timeout=10)
        except Exception:
            pass
    for cid in created["clients"]:
        try:
            session.delete(f"{API}/clients/{cid}", timeout=10)
        except Exception:
            pass


# ---------- Root ----------
def test_root(session):
    r = session.get(f"{API}/", timeout=10)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# ---------- Clients ----------
def test_list_clients(session):
    r = session.get(f"{API}/clients", timeout=10)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_create_client_success(session, cleanup):
    r = session.post(f"{API}/clients", json={"name": "TEST_Acme Traders"}, timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "TEST_Acme Traders"
    assert "id" in body
    cleanup["clients"].append(body["id"])


def test_create_client_empty_name_400(session):
    r = session.post(f"{API}/clients", json={"name": "  "}, timeout=10)
    assert r.status_code == 400


# ---------- Clients fixtures ----------
@pytest.fixture(scope="module")
def client_a(session, cleanup):
    r = session.post(f"{API}/clients", json={"name": "TEST_ClientA"}, timeout=10)
    assert r.status_code == 200
    cleanup["clients"].append(r.json()["id"])
    return r.json()


@pytest.fixture(scope="module")
def client_b(session, cleanup):
    r = session.post(f"{API}/clients", json={"name": "TEST_ClientB"}, timeout=10)
    assert r.status_code == 200
    cleanup["clients"].append(r.json()["id"])
    return r.json()


# ---------- Orders ----------
def test_create_order_unknown_client(session):
    r = session.post(f"{API}/orders", json={
        "client_id": "does-not-exist",
        "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 1, "price": 10}],
    }, timeout=10)
    assert r.status_code == 404


def test_create_order_no_items_400(session, client_a):
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15", "items": []
    }, timeout=10)
    assert r.status_code == 400


def test_create_order_invalid_quantity(session, client_a):
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 0, "price": 10}],
    }, timeout=10)
    assert r.status_code == 400


def test_create_order_invalid_discount(session, client_a):
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 1, "price": 10, "discount_pct": 150}],
    }, timeout=10)
    assert r.status_code == 400


def test_create_order_negative_tax(session, client_a):
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 1, "price": 10, "tax_pct": -5}],
    }, timeout=10)
    assert r.status_code == 400


def test_create_order_negative_price(session, client_a):
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "X", "quantity": 1, "price": -5}],
    }, timeout=10)
    assert r.status_code == 400


def test_create_order_computes_line_totals(session, client_a, cleanup):
    """qty=10, price=100, discount=10%, tax=18% → subtotal=1000, discount=100, taxable=900, tax=162, line=1062"""
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [
            {"item": "Steel Pipe", "quantity": 10, "price": 100, "discount_pct": 10, "tax_pct": 18},
            {"item": "Cement", "quantity": 5, "price": 200, "discount_pct": 0, "tax_pct": 18},
        ],
    }, timeout=10)
    assert r.status_code == 200, r.text
    body = r.json()
    cleanup["orders"].append(body["id"])

    assert body["order_no"].startswith("SO-")
    assert len(body["order_no"]) == 8
    assert body["status"] == "Pending"
    assert len(body["items"]) == 2

    it1 = body["items"][0]
    assert it1["subtotal"] == 1000
    assert it1["discount_amount"] == 100
    assert it1["taxable_amount"] == 900
    assert it1["tax_amount"] == 162
    assert it1["line_total"] == 1062
    assert it1["dispatched_qty"] == 0
    assert it1["pending_qty"] == 10

    it2 = body["items"][1]
    # qty5*price200=1000, no discount, tax 18%=180, line=1180
    assert it2["subtotal"] == 1000
    assert it2["discount_amount"] == 0
    assert it2["tax_amount"] == 180
    assert it2["line_total"] == 1180

    # Aggregates
    assert body["subtotal"] == 2000
    assert body["discount_total"] == 100
    assert body["tax_total"] == 342
    assert body["total"] == 2242
    # pending_value equals total (nothing dispatched)
    assert abs(body["pending_value"] - 2242) < 0.05

    # GET to verify persistence
    g = session.get(f"{API}/orders/{body['id']}", timeout=10)
    assert g.status_code == 200
    assert g.json()["total"] == 2242

    pytest.order_multi = body  # store for dispatch tests


def test_order_no_sequence(session, client_a, cleanup):
    """Two consecutive orders should have sequential SO-XXXXX numbers."""
    r1 = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "A", "quantity": 1, "price": 10}],
    }, timeout=10).json()
    cleanup["orders"].append(r1["id"])
    r2 = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "B", "quantity": 1, "price": 10}],
    }, timeout=10).json()
    cleanup["orders"].append(r2["id"])
    n1 = int(r1["order_no"].split("-")[1])
    n2 = int(r2["order_no"].split("-")[1])
    assert n2 == n1 + 1


# ---------- Dispatch ----------
def test_dispatch_partial_then_full(session, client_a, cleanup):
    """Per-item partial dispatch transitions Pending→Partial→Dispatched."""
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [
            {"item": "ItemP1", "quantity": 10, "price": 100, "tax_pct": 18},
            {"item": "ItemP2", "quantity": 5, "price": 50, "tax_pct": 18},
        ],
    }, timeout=10)
    assert r.status_code == 200, r.text
    order = r.json()
    cleanup["orders"].append(order["id"])
    item1_id = order["items"][0]["id"]
    item2_id = order["items"][1]["id"]

    # Partial dispatch only item1 by 4 → Partial
    rd = session.post(f"{API}/orders/{order['id']}/dispatch",
                      json={"items": [{"item_id": item1_id, "dispatch_qty": 4}]}, timeout=10)
    assert rd.status_code == 200, rd.text
    p = rd.json()
    assert p["status"] == "Partial"
    item1_after = next(x for x in p["items"] if x["id"] == item1_id)
    assert item1_after["dispatched_qty"] == 4
    assert item1_after["pending_qty"] == 6

    # Over-dispatch item1 (only 6 remain) → 400
    rover = session.post(f"{API}/orders/{order['id']}/dispatch",
                        json={"items": [{"item_id": item1_id, "dispatch_qty": 7}]}, timeout=10)
    assert rover.status_code == 400

    # Dispatch remaining of both → Dispatched
    rf = session.post(f"{API}/orders/{order['id']}/dispatch",
                      json={"items": [
                          {"item_id": item1_id, "dispatch_qty": 6},
                          {"item_id": item2_id, "dispatch_qty": 5},
                      ]}, timeout=10)
    assert rf.status_code == 200
    f = rf.json()
    assert f["status"] == "Dispatched"
    for it in f["items"]:
        assert it["pending_qty"] == 0
    assert f["pending_value"] == 0

    # Further dispatch → 400
    rmore = session.post(f"{API}/orders/{order['id']}/dispatch",
                        json={"items": [{"item_id": item1_id, "dispatch_qty": 1}]}, timeout=10)
    assert rmore.status_code == 400


def test_dispatch_unknown_order(session):
    r = session.post(f"{API}/orders/no-such/dispatch",
                    json={"items": [{"item_id": "x", "dispatch_qty": 1}]}, timeout=10)
    assert r.status_code == 404


def test_dispatch_unknown_item_id(session, client_a, cleanup):
    r = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "Foo", "quantity": 2, "price": 10}],
    }, timeout=10).json()
    cleanup["orders"].append(r["id"])
    rd = session.post(f"{API}/orders/{r['id']}/dispatch",
                      json={"items": [{"item_id": "nope", "dispatch_qty": 1}]}, timeout=10)
    assert rd.status_code == 400


# ---------- List/Search ----------
def test_list_orders_returns_items_array(session):
    r = session.get(f"{API}/orders", timeout=10)
    assert r.status_code == 200
    rows = r.json()
    assert isinstance(rows, list)
    if rows:
        sample = rows[0]
        for k in ["items", "subtotal", "discount_total", "tax_total",
                  "total", "pending_value", "status", "order_no"]:
            assert k in sample
        assert isinstance(sample["items"], list)


# ---------- Reports ----------
def test_reports_summary(session, client_b, cleanup):
    r1 = session.post(f"{API}/orders", json={
        "client_id": client_b["id"], "order_date": "2026-01-15",
        "items": [{"item": "RX", "quantity": 5, "price": 200, "tax_pct": 18}],
    }, timeout=10)
    assert r1.status_code == 200
    cleanup["orders"].append(r1.json()["id"])

    s = session.get(f"{API}/reports/summary", timeout=10).json()
    for k in ["total_orders", "total_value", "pending_value", "dispatched_value",
              "total_discount", "total_tax", "pending_count", "partial_count",
              "dispatched_count", "client_count"]:
        assert k in s
    assert s["total_value"] + 0.05 >= s["pending_value"] + s["dispatched_value"]


def test_reports_pending_by_party_sorted(session):
    r = session.get(f"{API}/reports/pending-by-party", timeout=10)
    assert r.status_code == 200
    rows = r.json()
    vals = [row["pending_value"] for row in rows]
    assert vals == sorted(vals, reverse=True)
    for row in rows:
        assert {"client_id", "client_name", "pending_value", "pending_qty", "order_count"} <= set(row.keys())


def test_reports_pending_by_value_sorted(session):
    r = session.get(f"{API}/reports/pending-by-value", timeout=10)
    assert r.status_code == 200
    rows = r.json()
    vals = [row["pending_value"] for row in rows]
    assert vals == sorted(vals, reverse=True)
    for row in rows:
        assert row["status"] in ("Pending", "Partial")
        assert "items" in row and isinstance(row["items"], list)


# ---------- Delete ----------
def test_delete_client_with_orders_fails(session, client_a):
    r = session.delete(f"{API}/clients/{client_a['id']}", timeout=10)
    assert r.status_code == 400


def test_delete_client_without_orders_ok(session):
    r = session.post(f"{API}/clients", json={"name": "TEST_OrphanDelete"}, timeout=10).json()
    cid = r["id"]
    rd = session.delete(f"{API}/clients/{cid}", timeout=10)
    assert rd.status_code == 200


# ---------- New features: Settings ----------
def test_company_settings_default(session):
    r = session.get(f"{API}/settings/company", timeout=10)
    assert r.status_code == 200
    data = r.json()
    assert "name" in data
    # Either persisted (JJ Industries saved earlier) or default
    assert data["name"].strip() != ""


def test_company_settings_save_and_persist(session):
    payload = {
        "name": "TEST_JJ Industries",
        "address": "123 Test St",
        "gstin": "27ABCDE1234F1Z5",
        "phone": "9822012345",
        "email": "info@jj.test",
    }
    r = session.put(f"{API}/settings/company", json=payload, timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "TEST_JJ Industries"
    assert body["gstin"] == "27ABCDE1234F1Z5"
    # GET verify persist
    g = session.get(f"{API}/settings/company", timeout=10).json()
    assert g["name"] == "TEST_JJ Industries"
    assert g["phone"] == "9822012345"
    # Restore to JJ Industries default label
    session.put(f"{API}/settings/company", json={"name": "JJ Industries"}, timeout=10)


def test_company_settings_empty_name_400(session):
    r = session.put(f"{API}/settings/company", json={"name": " "}, timeout=10)
    assert r.status_code == 400


# ---------- New features: Client PUT + name sync ----------
def test_update_client_and_sync_order_name(session, cleanup):
    c = session.post(f"{API}/clients", json={
        "name": "TEST_OldName", "phone": "9800000001", "email": "old@x.test"
    }, timeout=10).json()
    cid = c["id"]
    cleanup["clients"].append(cid)
    # create an order for this client
    o = session.post(f"{API}/orders", json={
        "client_id": cid, "order_date": "2026-01-15",
        "items": [{"item": "Widget", "quantity": 2, "price": 50}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])
    assert o["client_name"] == "TEST_OldName"

    # Update client name & phone
    ru = session.put(f"{API}/clients/{cid}", json={
        "name": "TEST_NewName", "phone": "9800000002", "email": "new@x.test"
    }, timeout=10)
    assert ru.status_code == 200
    assert ru.json()["name"] == "TEST_NewName"
    assert ru.json()["phone"] == "9800000002"

    # Existing order client_name updated
    og = session.get(f"{API}/orders/{o['id']}", timeout=10).json()
    assert og["client_name"] == "TEST_NewName"


def test_update_client_unknown_404(session):
    r = session.put(f"{API}/clients/nope-id", json={"name": "X"}, timeout=10)
    assert r.status_code == 404


# ---------- New features: Order PUT ----------
def test_update_order_recompute(session, client_a, cleanup):
    o = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-10",
        "items": [{"item": "Old", "quantity": 1, "price": 100}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])

    # Update: replace items
    ru = session.put(f"{API}/orders/{o['id']}", json={
        "client_id": client_a["id"], "order_date": "2026-01-20",
        "items": [
            {"item": "New1", "quantity": 10, "price": 100, "discount_pct": 10, "tax_pct": 18},
        ],
    }, timeout=10)
    assert ru.status_code == 200, ru.text
    body = ru.json()
    assert body["order_date"] == "2026-01-20"
    assert len(body["items"]) == 1
    assert body["items"][0]["item"] == "New1"
    assert body["subtotal"] == 1000
    assert body["discount_total"] == 100
    assert body["tax_total"] == 162
    assert body["total"] == 1062
    assert abs(body["pending_value"] - 1062) < 0.05


def test_update_order_empty_items_400(session, client_a, cleanup):
    o = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-10",
        "items": [{"item": "X", "quantity": 1, "price": 10}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])
    ru = session.put(f"{API}/orders/{o['id']}", json={
        "client_id": client_a["id"], "order_date": "2026-01-10", "items": []
    }, timeout=10)
    assert ru.status_code == 400


def test_update_order_after_dispatch_400(session, client_a, cleanup):
    o = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-10",
        "items": [{"item": "Y", "quantity": 5, "price": 20}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])
    iid = o["items"][0]["id"]
    session.post(f"{API}/orders/{o['id']}/dispatch",
                 json={"items": [{"item_id": iid, "dispatch_qty": 1}]}, timeout=10)
    ru = session.put(f"{API}/orders/{o['id']}", json={
        "client_id": client_a["id"], "order_date": "2026-01-10",
        "items": [{"item": "Y", "quantity": 5, "price": 30}],
    }, timeout=10)
    assert ru.status_code == 400


def test_update_order_unknown_404(session, client_a):
    r = session.put(f"{API}/orders/no-such", json={
        "client_id": client_a["id"], "order_date": "2026-01-10",
        "items": [{"item": "X", "quantity": 1, "price": 10}],
    }, timeout=10)
    assert r.status_code == 404


# ---------- New features: Invoice PDF ----------
def test_invoice_pdf_ok(session, client_a, cleanup):
    o = session.post(f"{API}/orders", json={
        "client_id": client_a["id"], "order_date": "2026-01-15",
        "items": [{"item": "InvItem", "quantity": 2, "price": 500, "tax_pct": 18}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])
    r = session.get(f"{API}/orders/{o['id']}/invoice", timeout=15)
    assert r.status_code == 200
    assert r.headers.get("content-type", "").startswith("application/pdf")
    assert r.content[:4] == b"%PDF"


def test_invoice_pdf_unknown_404(session):
    r = session.get(f"{API}/orders/no-such-id/invoice", timeout=10)
    assert r.status_code == 404


# ---------- New features: pending-by-party contact enrichment ----------
def test_pending_by_party_has_phone_email(session, cleanup):
    c = session.post(f"{API}/clients", json={
        "name": "TEST_NudgeClient", "phone": "9812345678", "email": "nudge@x.test"
    }, timeout=10).json()
    cleanup["clients"].append(c["id"])
    o = session.post(f"{API}/orders", json={
        "client_id": c["id"], "order_date": "2026-01-15",
        "items": [{"item": "Q", "quantity": 3, "price": 100}],
    }, timeout=10).json()
    cleanup["orders"].append(o["id"])
    r = session.get(f"{API}/reports/pending-by-party", timeout=10)
    assert r.status_code == 200
    rows = r.json()
    match = [row for row in rows if row["client_id"] == c["id"]]
    assert match, "expected TEST_NudgeClient row in pending-by-party"
    row = match[0]
    assert row["phone"] == "9812345678"
    assert row["email"] == "nudge@x.test"


def test_delete_order(session, client_b):
    r = session.post(f"{API}/orders", json={
        "client_id": client_b["id"], "order_date": "2026-01-15",
        "items": [{"item": "DelMe", "quantity": 1, "price": 1}],
    }, timeout=10).json()
    rd = session.delete(f"{API}/orders/{r['id']}", timeout=10)
    assert rd.status_code == 200
    rd2 = session.delete(f"{API}/orders/{r['id']}", timeout=10)
    assert rd2.status_code == 404
