from fastapi import FastAPI, HTTPException
from dotenv import dotenv_values
import requests

config = dotenv_values(".env")
ERP_URL = config["ERP_URL"]

HEADERS = {
    "Authorization": f'token {config["ERP_API_KEY"]}:{config["ERP_API_SECRET"]}'
}

app = FastAPI(
    title="Mon Eclat Restaurant API",
    version="1.0.0"
)

@app.get("/")
def home():
    return {
        "restaurant": "Mon Eclat",
        "status": "running"
    }

@app.get("/api/v1/health")
def health():
    try:
        response = requests.get(
            f"{ERP_URL}/api/method/ping",
            timeout=10
        )
        response.raise_for_status()
        return {
            "backend": "running",
            "erpnext": response.json()
        }
    except requests.RequestException:
        raise HTTPException(503, "ERPNext unavailable")

@app.get("/api/v1/menu")
def get_menu():
    try:
        items = requests.get(
            f"{ERP_URL}/api/resource/Item",
            headers=HEADERS,
            params={
                "fields": '["item_code","item_name","item_group","stock_uom"]',
                "filters": '[["disabled","=",0]]',
                "limit_page_length": 100
            },
            timeout=10
        )

        prices = requests.get(
            f"{ERP_URL}/api/resource/Item Price",
            headers=HEADERS,
            params={
                "fields": '["item_code","price_list_rate"]',
                "filters": '[["price_list","=","Standard Selling"]]',
                "limit_page_length": 100
            },
            timeout=10
        )

        items.raise_for_status()
        prices.raise_for_status()

        price_map = {
            p["item_code"]: p["price_list_rate"]
            for p in prices.json()["data"]
        }

        menu = []

        for item in items.json()["data"]:
            code = item["item_code"]

            if code.startswith(("COF-", "BEV-", "BRD-", "PST-")) and code in price_map:
                menu.append({
                    "item_code": code,
                    "item_name": item["item_name"],
                    "category": item["item_group"],
                    "price": price_map[code],
                    "uom": item["stock_uom"]
                })

        return {
            "restaurant": "Mon Eclat",
            "total_items": len(menu),
            "menu": menu
        }

    except requests.RequestException:
        raise HTTPException(502, "ERPNext menu request failed")

from pydantic import BaseModel, Field
from datetime import date

class OrderItem(BaseModel):
    item_code: str
    qty: int = Field(gt=0, le=100)

class OrderRequest(BaseModel):
    items: list[OrderItem] = Field(min_length=1)

@app.post("/api/v1/orders", status_code=201)
def create_order(order: OrderRequest):
    menu = get_menu()
    prices = {
        item["item_code"]: item["price"]
        for item in menu["menu"]
    }

    items = []

    for item in order.items:
        if item.item_code not in prices:
            raise HTTPException(400, "Invalid menu item")

        items.append({
            "item_code": item.item_code,
            "qty": item.qty,
            "rate": prices[item.item_code],
            "warehouse": "Finished Goods - MÉ",
            "delivery_date": str(date.today())
        })

    payload = {
        "customer": "Walk-in Customer",
        "company": "Mon Éclat",
        "transaction_date": str(date.today()),
        "delivery_date": str(date.today()),
        "selling_price_list": "Standard Selling",
        "currency": "PHP",
        "custom_restaurant_order": 1,
        "custom_payment_status": "PENDING",
        "custom_fulfillment_status": "RECEIVED",
        "items": items
    }

    try:
        response = requests.post(
            f"{ERP_URL}/api/resource/Sales Order",
            headers=HEADERS,
            json=payload,
            timeout=30
        )

        if not response.ok:
            raise HTTPException(
                502, "ERPNext rejected the order"
            )

        data = response.json()["data"]

        return {
            "order_no": data["name"],
            "total": data["grand_total"],
            "payment_status": "PENDING",
            "fulfillment_status": "RECEIVED"
        }

    except requests.RequestException:
        raise HTTPException(502, "ERPNext connection failed")

@app.get("/api/v1/orders")
def get_orders():
    try:
        response = requests.get(
            f"{ERP_URL}/api/resource/Sales Order",
            headers=HEADERS,
            params={
                "fields": '["name","customer","grand_total","status","transaction_date","docstatus","custom_payment_status","custom_fulfillment_status"]',
                "filters": '[["company","=","Mon Éclat"],["docstatus","<",2],["custom_restaurant_order","=",1]]',
                "order_by": "creation desc",
                "limit_page_length": 100
            },
            timeout=15
        )

        response.raise_for_status()

        orders = []

        for order in response.json()["data"]:
            orders.append({
                "order_no": order["name"],
                "customer": order["customer"],
                "total": order["grand_total"],
                "payment_status": order.get("custom_payment_status"),
                "fulfillment_status": order.get("custom_fulfillment_status"),
                "date": order["transaction_date"]
            })

        return {
            "total_orders": len(orders),
            "orders": orders
        }

    except requests.RequestException:
        raise HTTPException(502, "Unable to retrieve orders")


@app.get("/api/v1/orders/{order_no}")
def get_order(order_no: str):
    try:
        response = requests.get(
            f"{ERP_URL}/api/resource/Sales Order/{order_no}",
            headers=HEADERS,
            timeout=15
        )

        if response.status_code == 404:
            raise HTTPException(404, "Order not found")

        response.raise_for_status()

        order = response.json()["data"]

        if order["company"] != "Mon Éclat" or not order.get("custom_restaurant_order"):
            raise HTTPException(404, "Order not found")

        return {
            "order_no": order["name"],
            "customer": order["customer"],
            "total": order["grand_total"],
            "erp_status": order["status"],
            "payment_status": order.get("custom_payment_status"),
            "fulfillment_status": order.get("custom_fulfillment_status"),
            "items": [
                {
                    "item_code": item["item_code"],
                    "item_name": item["item_name"],
                    "qty": item["qty"],
                    "price": item["rate"],
                    "amount": item["amount"]
                }
                for item in order["items"]
            ]
        }

    except requests.RequestException:
        raise HTTPException(502, "Unable to retrieve order")

from fastapi import Header
from decimal import Decimal
import secrets


from typing import Literal

class PaymentRequest(BaseModel):
    amount: Decimal = Field(gt=0, decimal_places=2)
    payment_method: Literal["Cash", "GCash", "MariBank"] = "Cash"
    reference_number: str = Field(default="", max_length=100)
    manually_verified: bool = False


@app.post("/api/v1/orders/{order_no}/payment")
def process_order_payment(
    order_no: str,
    payment: PaymentRequest,
    x_cashier_token: str = Header(default="")
):
    expected_token = config.get("CASHIER_API_TOKEN", "")

    if not expected_token or not secrets.compare_digest(
        x_cashier_token, expected_token
    ):
        raise HTTPException(403, "Unauthorized cashier")

    try:
        response = requests.post(
            f"{ERP_URL}/api/method/moneclat_integration.payment.process_payment",
            headers=HEADERS,
            json={
                "order_no": order_no,
                "amount": str(payment.amount),
                "payment_method": payment.payment_method,
                "reference_number": payment.reference_number,
                "manually_verified": payment.manually_verified
            },
            timeout=60
        )

        if not response.ok:
            print("ERPNext payment error:", response.status_code, response.text)

            known_errors = {
                "Cashier verification required": 400,
                "Invalid transaction reference": 400,
                "Incorrect payment amount": 400,
                "Invalid payment amount": 400,
                "Invalid payment method": 400,
                "Transaction reference already used": 409,
                "Order already paid using another method": 409,
                "Order already paid using another reference": 409,
                "Existing payment requires review": 409,
                "Invalid payment status": 409,
                "Invalid fulfillment status": 409,
                "Order is not a draft": 409
            }

            try:
                error_data = response.json()
            except ValueError:
                error_data = {}

            if isinstance(error_data, dict):
                exception = error_data.get("exception", "")
                for message, status in known_errors.items():
                    if (
                        response.status_code == 417
                        and error_data.get("exc_type") == "ValidationError"
                        and exception == f"frappe.exceptions.ValidationError: {message}"
                    ):
                        raise HTTPException(status, message)

            raise HTTPException(
                502,
                "Payment processing failed. Check order status before retrying."
            )

        return response.json()["message"]

    except requests.RequestException:
        raise HTTPException(
            502,
            "ERPNext connection failed"
        )


@app.get("/api/v1/kitchen/orders")
def get_kitchen_orders(
    x_kitchen_token: str = Header(default="")
):
    expected_token = config.get("KITCHEN_API_TOKEN", "")

    if not expected_token or not secrets.compare_digest(
        x_kitchen_token, expected_token
    ):
        raise HTTPException(403, "Unauthorized kitchen")
    orders = get_orders()["orders"]

    kitchen_orders = []

    for order in orders:
        if (
            order["payment_status"] == "PAID"
            and order["fulfillment_status"] in [
                "RECEIVED",
                "PREPARING",
                "READY"
            ]
        ):
            kitchen_orders.append(
                get_order(order["order_no"])
            )

    return {
        "total_orders": len(kitchen_orders),
        "orders": kitchen_orders
    }


def change_fulfillment(order_no, target_status, token):

    expected_token = config.get("KITCHEN_API_TOKEN", "")

    if not expected_token or not secrets.compare_digest(
        token, expected_token
    ):
        raise HTTPException(403, "Unauthorized kitchen")

    try:
        response = requests.post(
            f"{ERP_URL}/api/method/moneclat_integration.fulfillment.update_status",
            headers=HEADERS,
            json={
                "order_no": order_no,
                "target_status": target_status
            },
            timeout=30
        )

        if response.status_code == 417:
            raise HTTPException(409, "Invalid order status transition")

        if not response.ok:
            print("Fulfillment error:", response.status_code)
            raise HTTPException(502, "Fulfillment update failed")

        return response.json()["message"]

    except requests.RequestException:
        raise HTTPException(502, "ERPNext connection failed")


@app.post("/api/v1/orders/{order_no}/preparing")
def prepare_order(
    order_no: str,
    x_kitchen_token: str = Header(default="")
):
    return change_fulfillment(
        order_no, "PREPARING", x_kitchen_token
    )


@app.post("/api/v1/orders/{order_no}/ready")
def ready_order(
    order_no: str,
    x_kitchen_token: str = Header(default="")
):
    return change_fulfillment(
        order_no, "READY", x_kitchen_token
    )


@app.post("/api/v1/orders/{order_no}/complete")
def complete_order(
    order_no: str,
    x_kitchen_token: str = Header(default="")
):
    return change_fulfillment(
        order_no, "COMPLETED", x_kitchen_token
    )



# RECEIPT API

@app.get("/api/v1/receipts/{order_no}")
def get_receipt(
    order_no: str,
    x_cashier_token: str = Header(default="")
):
    expected_token = config.get("CASHIER_API_TOKEN", "")

    if not expected_token or not secrets.compare_digest(
        x_cashier_token, expected_token
    ):
        raise HTTPException(403, "Unauthorized cashier")

    order = get_order(order_no)

    if order["payment_status"] != "PAID":
        raise HTTPException(409, "Order is not paid")

    try:
        response = requests.get(
            f"{ERP_URL}/api/resource/Sales Order/{order_no}",
            headers=HEADERS,
            timeout=15
        )

        response.raise_for_status()
        data = response.json()["data"]

        payment_response = requests.get(
            f"{ERP_URL}/api/resource/Payment Entry/{data['custom_payment_entry']}",
            headers=HEADERS,
            timeout=15
        )

        payment_response.raise_for_status()
        payment_data = payment_response.json()["data"]

        return {
            "restaurant": "Mon Eclat",
            "receipt_no": data.get("custom_sales_invoice"),
            "order_no": order_no,
            "customer": order["customer"],
            "date": data["transaction_date"],
            "items": order["items"],
            "total": order["total"],
            "currency": "PHP",
            "payment_status": "PAID",
            "payment_entry": data.get("custom_payment_entry"),
            "payment_method": payment_data.get("mode_of_payment"),
            "reference_number": payment_data.get("reference_no"),
            "reference_date": payment_data.get("reference_date")
        }

    except requests.RequestException:
        raise HTTPException(502, "Unable to retrieve receipt")

# SALES REPORT API

import json

@app.get("/api/v1/reports/sales")
def get_sales_report(
    x_cashier_token: str = Header(default="")
):
    expected_token = config.get("CASHIER_API_TOKEN", "")

    if not expected_token or not secrets.compare_digest(
        x_cashier_token, expected_token
    ):
        raise HTTPException(403, "Unauthorized cashier")

    try:
        orders = []
        start = 0

        while True:
            response = requests.get(
                f"{ERP_URL}/api/resource/Sales Order",
                headers=HEADERS,
                params={
                    "fields": json.dumps([
                        "name",
                        "customer",
                        "grand_total",
                        "transaction_date",
                        "custom_payment_status",
                        "custom_payment_entry"
                    ]),
                    "filters": json.dumps([
                        ["company", "=", "Mon Éclat"],
                        ["docstatus", "=", 1],
                        ["custom_restaurant_order", "=", 1],
                        ["custom_payment_status", "=", "PAID"]
                    ]),
                    "order_by": "creation desc",
                    "limit_start": start,
                    "limit_page_length": 100
                },
                timeout=15
            )

            response.raise_for_status()
            batch = response.json()["data"]
            orders.extend(batch)

            if len(batch) < 100:
                break

            start += 100

        transactions = [
            {
                "order_no": order["name"],
                "customer": order["customer"],
                "total": order["grand_total"],
                "date": order["transaction_date"],
                "payment_status": "PAID"
            }
            for order in orders
        ]

        for transaction, order in zip(transactions, orders):
            entry = order.get("custom_payment_entry")

            transaction["payment_method"] = None
            transaction["reference_number"] = None

            if entry:
                response = requests.get(
                    f"{ERP_URL}/api/resource/Payment Entry/{entry}",
                    headers=HEADERS,
                    timeout=15
                )

                response.raise_for_status()
                payment_data = response.json()["data"]

                transaction["payment_method"] = payment_data.get("mode_of_payment")
                transaction["reference_number"] = payment_data.get("reference_no")

        total_sales = sum(
            Decimal(str(order["total"]))
            for order in transactions
        )

        return {
            "restaurant": "Mon Eclat",
            "currency": "PHP",
            "total_transactions": len(transactions),
            "total_sales": float(total_sales),
            "transactions": transactions
        }

    except requests.RequestException:
        raise HTTPException(502, "Unable to retrieve sales report")
