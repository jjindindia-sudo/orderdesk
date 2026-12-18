from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.responses import Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env', override=False)

from database import db, client  # noqa: E402
from auth import auth_router, get_current_user, seed_admin, ensure_indexes, log_activity  # noqa: E402
from invoice_pdf import build_invoice_pdf  # noqa: E402

app = FastAPI(title="Sales Order Management API")
api_router = APIRouter(prefix="/api", dependencies=[Depends(get_current_user)])
public_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------- Clients ----------
class ClientModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    contact_person: Optional[str] = ""
    phone: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ClientCreate(BaseModel):
    name: str
    contact_person: Optional[str] = ""
    phone: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""


# ---------- Order items ----------
class OrderItemCreate(BaseModel):
    item: str
    description: Optional[str] = ""
    quantity: float
    price: float
    discount_pct: float = 0
    tax_pct: float = 0


class OrderItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    item: str
    description: Optional[str] = ""
    quantity: float
    price: float
    discount_pct: float = 0
    tax_pct: float = 0
    subtotal: float = 0
    discount_amount: float = 0
    taxable_amount: float = 0
    tax_amount: float = 0
    line_total: float = 0
    dispatched_qty: float = 0
    pending_qty: float = 0


def _compute_item_totals(it_dict: dict) -> dict:
    q = float(it_dict.get("quantity", 0))
    p = float(it_dict.get("price", 0))
    d_pct = float(it_dict.get("discount_pct", 0) or 0)
    t_pct = float(it_dict.get("tax_pct", 0) or 0)
    subtotal = round(q * p, 2)
    discount_amount = round(subtotal * d_pct / 100.0, 2)
    taxable = round(subtotal - discount_amount, 2)
    tax_amount = round(taxable * t_pct / 100.0, 2)
    line_total = round(taxable + tax_amount, 2)
    it_dict["subtotal"] = subtotal
    it_dict["discount_amount"] = discount_amount
    it_dict["taxable_amount"] = taxable
    it_dict["tax_amount"] = tax_amount
    it_dict["line_total"] = line_total
    return it_dict


def _item_unit_total(it: dict) -> float:
    """Per-unit final price including discount & tax — used for pending value."""
    q = float(it.get("quantity") or 0)
    if q <= 0:
        return 0.0
    return float(it.get("line_total") or 0) / q


def _dispatch_status(items: List[dict]) -> str:
    """Compute order status from item dispatch state."""
    if not items:
        return "Pending"
    any_dispatched = any((it.get("dispatched_qty") or 0) > 0 for it in items)
    all_dispatched = all(
        ((it.get("quantity") or 0) - (it.get("dispatched_qty") or 0)) <= 0
        for it in items
    )
    if all_dispatched:
        return "Dispatched"
    if any_dispatched:
        return "Partial"
    return "Pending"


def _sum_item_totals(items: List[dict]) -> dict:
    """Sum subtotals, discount, tax, total, and pending value across items."""
    agg = {"subtotal": 0.0, "discount": 0.0, "tax": 0.0, "total": 0.0, "pending_value": 0.0}
    for it in items:
        agg["subtotal"] += it.get("subtotal", 0) or 0
        agg["discount"] += it.get("discount_amount", 0) or 0
        agg["tax"] += it.get("tax_amount", 0) or 0
        agg["total"] += it.get("line_total", 0) or 0
        pending = (it.get("quantity", 0) or 0) - (it.get("dispatched_qty", 0) or 0)
        it["pending_qty"] = round(pending, 4)
        agg["pending_value"] += pending * _item_unit_total(it)
    return agg


# ---------- Sales Order ----------
class SalesOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order_no: str
    client_id: str
    client_name: str
    order_date: str
    notes: Optional[str] = ""
    items: List[OrderItem] = []
    subtotal: float = 0
    discount_total: float = 0
    tax_total: float = 0
    total: float = 0
    pending_value: float = 0
    status: str = "Pending"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SalesOrderCreate(BaseModel):
    client_id: str
    order_date: str
    notes: Optional[str] = ""
    items: List[OrderItemCreate]


class ItemDispatch(BaseModel):
    item_id: str
    dispatch_qty: float


class DispatchRequest(BaseModel):
    items: List[ItemDispatch]


def _recompute_order_aggregates(order: dict) -> dict:
    agg = _sum_item_totals(order["items"])
    order["subtotal"] = round(agg["subtotal"], 2)
    order["discount_total"] = round(agg["discount"], 2)
    order["tax_total"] = round(agg["tax"], 2)
    order["total"] = round(agg["total"], 2)
    order["pending_value"] = round(agg["pending_value"], 2)
    order["status"] = _dispatch_status(order["items"])
    return order


async def _next_order_no() -> str:
    res = await db.counters.find_one_and_update(
        {"_id": "sales_orders"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True,
    )
    seq = res.get("seq", 1)
    return f"SO-{seq:05d}"


MAX_ORDERS_PER_PAGE = 500
MAX_CLIENTS = 1000


# ---------- Client endpoints ----------
@api_router.get("/clients", response_model=List[ClientModel])
async def list_clients():
    docs = await db.clients.find({}, {"_id": 0}).sort("created_at", -1).to_list(MAX_CLIENTS)
    return docs


@api_router.post("/clients", response_model=ClientModel)
async def create_client(payload: ClientCreate, user: dict = Depends(get_current_user)):
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Client name is required")
    obj = ClientModel(**payload.model_dump())
    await db.clients.insert_one(obj.model_dump())
    await log_activity(user, "created", "client", obj.id, f"Added client '{obj.name}'")
    return obj


@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str, user: dict = Depends(get_current_user)):
    has_order = await db.sales_orders.find_one(
        {"client_id": client_id}, {"_id": 1}
    )
    if has_order:
        raise HTTPException(status_code=400, detail="Cannot delete client with existing orders")
    doc = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Client not found")
    await db.clients.delete_one({"id": client_id})
    await log_activity(user, "deleted", "client", client_id, f"Deleted client '{doc['name']}'")
    return {"ok": True}


@api_router.put("/clients/{client_id}", response_model=ClientModel)
async def update_client(client_id: str, payload: ClientCreate, user: dict = Depends(get_current_user)):
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Client name is required")
    doc = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Client not found")
    doc.update(payload.model_dump())
    doc["name"] = doc["name"].strip()
    await db.clients.update_one({"id": client_id}, {"$set": doc})
    # Keep denormalized client_name in orders consistent
    await db.sales_orders.update_many(
        {"client_id": client_id}, {"$set": {"client_name": doc["name"]}}
    )
    await log_activity(user, "updated", "client", client_id, f"Edited client '{doc['name']}'")
    return doc


# ---------- Company settings ----------
class CompanySettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str = "JJ Industries"
    address: Optional[str] = ""
    gstin: Optional[str] = ""
    phone: Optional[str] = ""
    email: Optional[str] = ""


@api_router.get("/settings/company", response_model=CompanySettings)
async def get_company_settings():
    doc = await db.settings.find_one({"_id": "company"}, {"_id": 0})
    return doc or CompanySettings()


@api_router.put("/settings/company", response_model=CompanySettings)
async def save_company_settings(payload: CompanySettings, user: dict = Depends(get_current_user)):
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Company name is required")
    data = payload.model_dump()
    data["name"] = data["name"].strip()
    await db.settings.update_one({"_id": "company"}, {"$set": data}, upsert=True)
    await log_activity(user, "settings_updated", "settings", "company", f"Updated company settings ({data['name']})")
    return data


# ---------- Sales Order endpoints ----------
@api_router.get("/orders", response_model=List[SalesOrder])
async def list_orders(status: Optional[str] = None, client_id: Optional[str] = None):
    q = {}
    if status:
        q["status"] = status
    if client_id:
        q["client_id"] = client_id
    docs = await db.sales_orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(MAX_ORDERS_PER_PAGE)
    return docs


@api_router.get("/orders/{order_id}", response_model=SalesOrder)
async def get_order(order_id: str):
    doc = await db.sales_orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return doc


MAX_QUANTITY = 10_000_000
MAX_PRICE = 1_000_000_000
MAX_TAX_PCT = 100


def _validate_item_payload(raw: "OrderItemCreate") -> None:
    if not raw.item.strip():
        raise HTTPException(status_code=400, detail="Item name is required")
    if raw.quantity <= 0:
        raise HTTPException(status_code=400, detail="Quantity must be > 0")
    if raw.quantity > MAX_QUANTITY:
        raise HTTPException(status_code=400, detail=f"Quantity cannot exceed {MAX_QUANTITY:,}")
    if raw.price < 0:
        raise HTTPException(status_code=400, detail="Price cannot be negative")
    if raw.price > MAX_PRICE:
        raise HTTPException(status_code=400, detail=f"Price cannot exceed {MAX_PRICE:,}")
    if raw.discount_pct < 0 or raw.discount_pct > 100:
        raise HTTPException(status_code=400, detail="Discount % must be between 0 and 100")
    if raw.tax_pct < 0 or raw.tax_pct > MAX_TAX_PCT:
        raise HTTPException(status_code=400, detail=f"Tax % must be between 0 and {MAX_TAX_PCT}")


@api_router.post("/orders", response_model=SalesOrder)
async def create_order(payload: SalesOrderCreate, user: dict = Depends(get_current_user)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one item is required")

    client_doc = await db.clients.find_one({"id": payload.client_id}, {"_id": 0})
    if not client_doc:
        raise HTTPException(status_code=404, detail="Client not found")

    items: List[dict] = []
    for raw in payload.items:
        _validate_item_payload(raw)
        it = OrderItem(
            item=raw.item.strip(),
            description=raw.description or "",
            quantity=raw.quantity,
            price=raw.price,
            discount_pct=raw.discount_pct,
            tax_pct=raw.tax_pct,
            dispatched_qty=0,
            pending_qty=raw.quantity,
        ).model_dump()
        _compute_item_totals(it)
        items.append(it)

    order = SalesOrder(
        order_no=await _next_order_no(),
        client_id=payload.client_id,
        client_name=client_doc["name"],
        order_date=payload.order_date,
        notes=payload.notes or "",
        items=[],
    ).model_dump()
    order["items"] = items
    _recompute_order_aggregates(order)

    await db.sales_orders.insert_one(order)
    await log_activity(
        user, "created", "order", order["id"],
        f"Created order {order['order_no']} for {order['client_name']} · ₹{order['total']:,.2f}",
    )
    return await db.sales_orders.find_one({"id": order["id"]}, {"_id": 0})


def _apply_item_dispatch(item: dict, dispatch_qty: float) -> float:
    """Validate and apply a single item's dispatch. Returns the applied qty."""
    pending = (item.get("quantity", 0) or 0) - (item.get("dispatched_qty", 0) or 0)
    if dispatch_qty > pending + 1e-9:
        raise HTTPException(
            status_code=400,
            detail=f"Item '{item['item']}' dispatch ({dispatch_qty}) exceeds pending ({pending})",
        )
    item["dispatched_qty"] = (item.get("dispatched_qty", 0) or 0) + dispatch_qty
    return dispatch_qty


@api_router.post("/orders/{order_id}/dispatch", response_model=SalesOrder)
async def dispatch_order(order_id: str, payload: DispatchRequest, user: dict = Depends(get_current_user)):
    doc = await db.sales_orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")

    item_map = {it["id"]: it for it in doc["items"]}
    total_dispatched = 0.0
    for d in payload.items:
        if d.dispatch_qty <= 0:
            continue
        if d.item_id not in item_map:
            raise HTTPException(status_code=400, detail=f"Unknown item {d.item_id}")
        total_dispatched += _apply_item_dispatch(item_map[d.item_id], d.dispatch_qty)

    if total_dispatched <= 0:
        raise HTTPException(status_code=400, detail="No dispatch quantity provided")

    _recompute_order_aggregates(doc)
    await db.sales_orders.update_one({"id": order_id}, {"$set": doc})
    await log_activity(
        user, "dispatched", "order", order_id,
        f"Dispatched {total_dispatched:g} qty on order {doc['order_no']} ({doc['client_name']}) · now {doc['status']}",
    )
    return doc


@api_router.put("/orders/{order_id}", response_model=SalesOrder)
async def update_order(order_id: str, payload: SalesOrderCreate, user: dict = Depends(get_current_user)):
    doc = await db.sales_orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    if any((it.get("dispatched_qty") or 0) > 0 for it in doc["items"]):
        raise HTTPException(
            status_code=400, detail="Cannot edit an order after dispatch has started"
        )
    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one item is required")

    client_doc = await db.clients.find_one({"id": payload.client_id}, {"_id": 0})
    if not client_doc:
        raise HTTPException(status_code=404, detail="Client not found")

    items: List[dict] = []
    for raw in payload.items:
        _validate_item_payload(raw)
        it = OrderItem(
            item=raw.item.strip(),
            description=raw.description or "",
            quantity=raw.quantity,
            price=raw.price,
            discount_pct=raw.discount_pct,
            tax_pct=raw.tax_pct,
            dispatched_qty=0,
            pending_qty=raw.quantity,
        ).model_dump()
        _compute_item_totals(it)
        items.append(it)

    doc.update({
        "client_id": payload.client_id,
        "client_name": client_doc["name"],
        "order_date": payload.order_date,
        "notes": payload.notes or "",
        "items": items,
    })
    _recompute_order_aggregates(doc)
    await db.sales_orders.update_one({"id": order_id}, {"$set": doc})
    await log_activity(
        user, "updated", "order", order_id,
        f"Edited order {doc['order_no']} ({doc['client_name']}) · ₹{doc['total']:,.2f}",
    )
    return doc


@api_router.get("/orders/{order_id}/invoice")
async def order_invoice(order_id: str):
    order = await db.sales_orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    client_doc = await db.clients.find_one({"id": order["client_id"]}, {"_id": 0}) or {
        "name": order.get("client_name", "")
    }
    company = await db.settings.find_one({"_id": "company"}, {"_id": 0}) or CompanySettings().model_dump()
    pdf = build_invoice_pdf(order, client_doc, company)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="Invoice-{order["order_no"]}.pdf"'
        },
    )


@api_router.delete("/orders/{order_id}")
async def delete_order(order_id: str, user: dict = Depends(get_current_user)):
    doc = await db.sales_orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    await db.sales_orders.delete_one({"id": order_id})
    await log_activity(
        user, "deleted", "order", order_id,
        f"Deleted order {doc['order_no']} ({doc['client_name']}) · ₹{doc['total']:,.2f}",
    )
    return {"ok": True}


MAX_REPORT_ROWS = 2000

_SUMMARY_PROJECTION = {
    "_id": 0,
    "total": 1,
    "pending_value": 1,
    "discount_total": 1,
    "tax_total": 1,
    "status": 1,
}

_PENDING_PROJECTION = {
    "_id": 0,
    "client_id": 1,
    "client_name": 1,
    "pending_value": 1,
    "items.pending_qty": 1,
}


# ---------- Reports ----------
@api_router.get("/reports/summary")
async def reports_summary():
    docs = await db.sales_orders.find({}, _SUMMARY_PROJECTION).to_list(MAX_REPORT_ROWS)
    total_orders = len(docs)
    total_value = sum(d.get("total", 0) or 0 for d in docs)
    pending_value = sum(d.get("pending_value", 0) or 0 for d in docs)
    dispatched_value = round(total_value - pending_value, 2)
    pending_count = sum(1 for d in docs if d.get("status") == "Pending")
    partial_count = sum(1 for d in docs if d.get("status") == "Partial")
    dispatched_count = sum(1 for d in docs if d.get("status") == "Dispatched")
    client_count = await db.clients.count_documents({})
    total_discount = sum(d.get("discount_total", 0) or 0 for d in docs)
    total_tax = sum(d.get("tax_total", 0) or 0 for d in docs)
    return {
        "total_orders": total_orders,
        "total_value": round(total_value, 2),
        "pending_value": round(pending_value, 2),
        "dispatched_value": dispatched_value,
        "total_discount": round(total_discount, 2),
        "total_tax": round(total_tax, 2),
        "pending_count": pending_count,
        "partial_count": partial_count,
        "dispatched_count": dispatched_count,
        "client_count": client_count,
    }


@api_router.get("/reports/pending-by-party")
async def pending_by_party():
    docs = await db.sales_orders.find(
        {"status": {"$in": ["Pending", "Partial"]}}, _PENDING_PROJECTION
    ).to_list(MAX_REPORT_ROWS)
    groups: dict = {}
    for d in docs:
        key = d["client_id"]
        g = groups.setdefault(key, {
            "client_id": key,
            "client_name": d["client_name"],
            "pending_value": 0.0,
            "pending_qty": 0.0,
            "order_count": 0,
        })
        g["pending_value"] += d.get("pending_value", 0) or 0
        g["pending_qty"] += sum((it.get("pending_qty", 0) or 0) for it in d.get("items", []))
        g["order_count"] += 1
    rows = list(groups.values())
    # Attach client contact info for WhatsApp / Email nudges
    ids = [r["client_id"] for r in rows]
    contact_map = {}
    if ids:
        cdocs = await db.clients.find(
            {"id": {"$in": ids}}, {"_id": 0, "id": 1, "phone": 1, "email": 1}
        ).to_list(len(ids))
        contact_map = {c["id"]: c for c in cdocs}
    for r in rows:
        r["pending_value"] = round(r["pending_value"], 2)
        r["pending_qty"] = round(r["pending_qty"], 4)
        c = contact_map.get(r["client_id"], {})
        r["phone"] = c.get("phone", "") or ""
        r["email"] = c.get("email", "") or ""
    rows.sort(key=lambda x: x["pending_value"], reverse=True)
    return rows


@api_router.get("/reports/pending-by-value")
async def pending_by_value():
    docs = await db.sales_orders.find(
        {"status": {"$in": ["Pending", "Partial"]}}, {"_id": 0}
    ).sort("pending_value", -1).to_list(MAX_REPORT_ROWS)
    return docs


@api_router.get("/activity")
async def list_activity(limit: int = 100):
    limit = max(1, min(limit, 200))
    return await db.activity_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)


@public_router.get("/")
async def root():
    return {"message": "Sales Order Management API", "status": "ok"}


app.include_router(auth_router)
app.include_router(api_router)
app.include_router(public_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,  # cookies flow same-origin; wildcard+credentials stays disabled
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await ensure_indexes()
    await seed_admin()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
