"""Tax Invoice PDF generation using reportlab (platypus)."""
from html import escape
from io import BytesIO

from num2words import num2words
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

INK = colors.HexColor("#0f172a")
MUTED = colors.HexColor("#64748b")
LINE = colors.HexColor("#e2e8f0")
BG = colors.HexColor("#f8fafc")
AMBER = colors.HexColor("#b45309")


def _inr(v) -> str:
    return f"Rs. {float(v or 0):,.2f}"


def _amount_in_words(total: float) -> str:
    total = round(float(total or 0), 2)
    rupees = int(total)
    paise = int(round((total - rupees) * 100))
    words = num2words(rupees, lang="en_IN").title() + " Rupees"
    if paise:
        words += " And " + num2words(paise, lang="en_IN").title() + " Paise"
    return words + " Only"


def _styles():
    ss = getSampleStyleSheet()
    return {
        "company": ParagraphStyle("company", parent=ss["Normal"], fontName="Helvetica-Bold", fontSize=14, textColor=INK, leading=17),
        "title": ParagraphStyle("title", parent=ss["Normal"], fontName="Helvetica-Bold", fontSize=15, textColor=INK, alignment=2),
        "small": ParagraphStyle("small", parent=ss["Normal"], fontSize=8.5, textColor=MUTED, leading=12),
        "small_r": ParagraphStyle("small_r", parent=ss["Normal"], fontSize=8.5, textColor=MUTED, leading=12, alignment=2),
        "label": ParagraphStyle("label", parent=ss["Normal"], fontName="Helvetica-Bold", fontSize=7.5, textColor=MUTED),
        "body": ParagraphStyle("body", parent=ss["Normal"], fontSize=9.5, textColor=INK, leading=13),
        "item": ParagraphStyle("item", parent=ss["Normal"], fontSize=8.5, textColor=INK, leading=11),
        "words": ParagraphStyle("words", parent=ss["Normal"], fontName="Helvetica-Oblique", fontSize=8.5, textColor=INK, leading=12),
    }


def _header(order: dict, company: dict, st: dict):
    comp_bits = [f"<b>{escape(company.get('name') or 'JJ Industries')}</b>"]
    if company.get("address"):
        comp_bits.append(escape(company["address"]).replace("\n", "<br/>"))
    contact = " · ".join(filter(None, [company.get("phone", ""), company.get("email", "")]))
    if contact:
        comp_bits.append(escape(contact))
    if company.get("gstin"):
        comp_bits.append(f"GSTIN: {escape(company['gstin'])}")

    left = Paragraph(
        f"<font size=14>{comp_bits[0]}</font><br/><font size=8.5 color='#64748b'>{'<br/>'.join(comp_bits[1:])}</font>",
        st["body"],
    )
    right = Paragraph(
        f"TAX INVOICE<br/><font size=9 color='#64748b'>{escape(order['order_no'])}<br/>Date: {escape(order.get('order_date') or '')}</font>",
        st["title"],
    )
    tbl = Table([[left, right]], colWidths=[110 * mm, 68 * mm])
    tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
    ]))
    return tbl


def _bill_to(client: dict, st: dict):
    bits = [f"<b>{escape(client.get('name') or '')}</b>"]
    if client.get("contact_person"):
        bits.append(escape(client["contact_person"]))
    if client.get("address"):
        bits.append(escape(client["address"]).replace("\n", "<br/>"))
    contact = " · ".join(filter(None, [client.get("phone", ""), client.get("email", "")]))
    if contact:
        bits.append(escape(contact))
    inner = Paragraph(
        f"<font size=7.5 color='#64748b'><b>BILL TO</b></font><br/>{bits[0]}<br/><font size=8.5 color='#64748b'>{'<br/>'.join(bits[1:])}</font>",
        st["body"],
    )
    tbl = Table([[inner]], colWidths=[178 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BG),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
    ]))
    return tbl


def _items_table(order: dict, st: dict):
    head = ["#", "Item", "Qty", "Rate", "Disc %", "Taxable", "Tax %", "Tax Amt", "Amount"]
    rows = [head]
    for i, it in enumerate(order.get("items", []), start=1):
        name = f"<b>{escape(it.get('item') or '')}</b>"
        if it.get("description"):
            name += f"<br/><font size=7 color='#64748b'>{escape(it['description'])}</font>"
        rows.append([
            str(i),
            Paragraph(name, st["item"]),
            f"{it.get('quantity', 0):g}",
            _inr(it.get("price")),
            f"{it.get('discount_pct', 0):g}%",
            _inr(it.get("taxable_amount")),
            f"{it.get('tax_pct', 0):g}%",
            _inr(it.get("tax_amount")),
            _inr(it.get("line_total")),
        ])
    tbl = Table(
        rows,
        colWidths=[8 * mm, 52 * mm, 14 * mm, 20 * mm, 12 * mm, 22 * mm, 12 * mm, 18 * mm, 20 * mm],
        repeatRows=1,
    )
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 1), (-1, -1), 0.4, LINE),
        ("BOX", (0, 0), (-1, -1), 0.6, INK),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, BG]),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return tbl


def _totals_table(order: dict):
    taxable = round((order.get("subtotal") or 0) - (order.get("discount_total") or 0), 2)
    data = [
        ["Subtotal", _inr(order.get("subtotal"))],
        ["Discount", "- " + _inr(order.get("discount_total"))],
        ["Taxable Value", _inr(taxable)],
        ["Total Tax", "+ " + _inr(order.get("tax_total"))],
        ["Grand Total", _inr(order.get("total"))],
    ]
    tbl = Table(data, colWidths=[40 * mm, 38 * mm], hAlign="RIGHT")
    tbl.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("TEXTCOLOR", (0, 0), (0, -2), MUTED),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("LINEABOVE", (0, -1), (-1, -1), 0.8, INK),
        ("BACKGROUND", (0, -1), (-1, -1), BG),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return tbl


def build_invoice_pdf(order: dict, client: dict, company: dict) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=f"Tax Invoice {order['order_no']}",
    )
    st = _styles()
    elems = [
        _header(order, company, st),
        Spacer(1, 6),
        HRFlowable(width="100%", thickness=1, color=INK),
        Spacer(1, 10),
        _bill_to(client, st),
        Spacer(1, 10),
        _items_table(order, st),
        Spacer(1, 10),
        _totals_table(order),
        Spacer(1, 8),
        Paragraph(f"<b>Amount in words:</b> {_amount_in_words(order.get('total') or 0)}", st["words"]),
    ]
    if order.get("notes"):
        elems += [Spacer(1, 6), Paragraph(f"<b>Notes:</b> {escape(order['notes'])}", st["small"])]
    elems += [
        Spacer(1, 26),
        Paragraph(f"For <b>{escape(company.get('name') or 'JJ Industries')}</b><br/><br/><br/>Authorised Signatory", st["small_r"]),
        Spacer(1, 10),
        HRFlowable(width="100%", thickness=0.5, color=LINE),
        Paragraph("This is a computer-generated invoice.", st["small"]),
    ]
    doc.build(elems)
    return buf.getvalue()
