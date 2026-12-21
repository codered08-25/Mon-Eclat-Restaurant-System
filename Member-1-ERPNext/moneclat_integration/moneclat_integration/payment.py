
import frappe
import hashlib
import re

from frappe.utils import flt, today
from erpnext.selling.doctype.sales_order.mapper import make_sales_invoice
from erpnext.accounts.doctype.payment_entry.payment_entry import get_payment_entry


PAYMENT_ACCOUNTS = {
    "Cash": "1101 - Cash on Hand - MÉ",
    "GCash": "1202 - GCash - MÉ",
    "MariBank": "1203 - MariBank - MÉ"
}


@frappe.whitelist(methods=["POST"])
def process_payment(
    order_no: str,
    amount: float,
    payment_method: str = "Cash",
    reference_number: str = "",
    manually_verified: bool = False
):

    if frappe.session.user != "api@moneclat.example":
        frappe.throw("Unauthorized", frappe.PermissionError)

    if payment_method not in PAYMENT_ACCOUNTS:
        frappe.throw("Invalid payment method")

    online = payment_method != "Cash"
    reference_number = str(reference_number or "").strip().upper()
    transaction_key = None

    if online:
        if str(manually_verified).lower() not in ("true", "1"):
            frappe.throw("Cashier verification required")

        if not re.fullmatch(r"[A-Z0-9-]{6,100}", reference_number):
            frappe.throw("Invalid transaction reference")

        transaction_key = hashlib.sha256(
            f"{payment_method}:{reference_number}".encode()
        ).hexdigest()

    frappe.db.sql(
        "SELECT name FROM `tabSales Order` WHERE name=%s FOR UPDATE",
        (order_no,)
    )

    order = frappe.get_doc("Sales Order", order_no)
    order.check_permission("write")

    if not order.custom_restaurant_order:
        frappe.throw("Not a restaurant order")

    if order.company != "Mon Éclat":
        frappe.throw("Invalid company")

    if order.customer != "Walk-in Customer":
        frappe.throw("Invalid customer")

    if flt(amount, 2) <= 0:
        frappe.throw("Invalid payment amount")

    if flt(amount, 2) != flt(order.grand_total, 2):
        frappe.throw("Incorrect payment amount")

    if order.custom_payment_status == "PAID":

        existing = frappe.get_doc(
            "Payment Entry",
            order.custom_payment_entry
        )

        if existing.docstatus != 1:
            frappe.throw("Existing payment requires review")

        if existing.mode_of_payment != payment_method:
            frappe.throw("Order already paid using another method")

        if online and existing.custom_online_transaction_key != transaction_key:
            frappe.throw("Order already paid using another reference")

        return {
            "order_no": order.name,
            "payment_status": "PAID",
            "payment_method": existing.mode_of_payment,
            "reference_number": existing.reference_no,
            "invoice": order.custom_sales_invoice,
            "payment_entry": order.custom_payment_entry,
            "message": "Order already paid"
        }

    if order.docstatus != 0:
        frappe.throw("Order is not a draft")

    if order.custom_payment_status != "PENDING":
        frappe.throw("Invalid payment status")

    if order.custom_fulfillment_status != "RECEIVED":
        frappe.throw("Invalid fulfillment status")

    if online:
        existing_reference = frappe.db.exists(
            "Payment Entry",
            {"custom_online_transaction_key": transaction_key}
        )

        if existing_reference:
            frappe.throw("Transaction reference already used")

    order.submit()

    invoice = make_sales_invoice(order.name)
    invoice.update_stock = 1

    for item in invoice.items:
        item.warehouse = "Finished Goods - MÉ"

    invoice.insert()
    invoice.submit()

    payment = get_payment_entry(
        "Sales Invoice",
        invoice.name,
        bank_account=PAYMENT_ACCOUNTS[payment_method]
    )

    payment.mode_of_payment = payment_method

    if online:
        payment.reference_no = reference_number
        payment.reference_date = today()
        payment.custom_online_transaction_key = transaction_key

    payment.insert()
    payment.submit()

    frappe.db.set_value(
        "Sales Order",
        order.name,
        {
            "custom_payment_status": "PAID",
            "custom_sales_invoice": invoice.name,
            "custom_payment_entry": payment.name
        }
    )

    return {
        "order_no": order.name,
        "total": order.grand_total,
        "payment_status": "PAID",
        "payment_method": payment_method,
        "reference_number": reference_number if online else None,
        "fulfillment_status": "RECEIVED",
        "invoice": invoice.name,
        "payment_entry": payment.name
    }
