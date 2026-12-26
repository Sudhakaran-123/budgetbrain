import csv
import io
import os
import time
import hashlib
import datetime
import json
import urllib.request
import urllib.parse
from flask_restful import Resource
from flask import request as flask_request, Response
from flask_jwt_extended import jwt_required, get_jwt_identity

from root.db import mongo
from root.libs import uniqueId
from root.libs.audit_logger import logAuditActivity
from config import CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET

mdb = mongo.db

ALLOWED_RECEIPT_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "pdf"}
MAX_RECEIPT_SIZE_BYTES = 2 * 1024 * 1024  # 2 MB


class ExportTransactionsCSV(Resource):
    @jwt_required()
    def get(self):
        userId = get_jwt_identity()
        txs = list(
            mdb.transactions.find({"$or": [{"userId": userId}, {"user_id": userId}], "status": {"$ne": "removed"}}).sort([("date", -1)])
        )

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Date", "Type", "Category", "PaymentMethod", "Amount", "Description"])

        for tx in txs:
            dt = tx.get("date")
            dtStr = dt.strftime("%Y-%m-%d") if isinstance(dt, datetime.datetime) else str(dt)[:10]
            writer.writerow([
                dtStr,
                tx.get("type", "expense"),
                tx.get("category", "Other"),
                tx.get("paymentMethod", "UPI"),
                tx.get("amount", 0),
                tx.get("description", ""),
            ])

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="export_transactions_csv",
            entityType="transaction",
            metadata={"exportedCount": len(txs)},
        )

        return Response(
            output.getvalue(),
            mimetype="text/csv",
            headers={"Content-Disposition": "attachment; filename=budgetbrain_transactions.csv"},
        )


class ImportTransactionsCSV(Resource):
    @jwt_required()
    def post(self):
        userId = get_jwt_identity()
        data = flask_request.get_json(silent=True) or {}
        csvContent = data.get("csvContent", "")

        if not csvContent or not isinstance(csvContent, str):
            return {"status": 0, "msg": "CSV content is required"}, 400

        reader = csv.DictReader(io.StringIO(csvContent.strip()))
        if not reader.fieldnames:
            return {"status": 0, "msg": "CSV header row is missing"}, 400

        # Normalize header keys
        imported = 0
        duplicates = 0
        errors = []
        now = datetime.datetime.now()

        for idx, rawRow in enumerate(reader, start=2):
            row = {str(k).strip().lower(): (v or "").strip() for k, v in rawRow.items() if k}
            txType = row.get("type", "expense").lower()
            category = row.get("category", "Other") or "Other"
            paymentMethod = row.get("paymentmethod") or row.get("payment_method") or "UPI"
            description = row.get("description", "")
            dateStr = row.get("date", "")
            amtStr = row.get("amount", "")

            if txType not in ["income", "expense"]:
                errors.append(f"Row {idx}: Invalid type '{txType}' (must be income or expense)")
                continue

            try:
                amount = float(amtStr.replace(",", "").replace("₹", "").strip())
                if amount <= 0:
                    raise ValueError()
            except Exception:
                errors.append(f"Row {idx}: Invalid positive amount '{amtStr}'")
                continue

            try:
                txDate = datetime.datetime.strptime(dateStr[:10], "%Y-%m-%d")
            except Exception:
                errors.append(f"Row {idx}: Invalid date '{dateStr}' (expected YYYY-MM-DD)")
                continue

            # Duplicate check: same user, date (day), type, category, amount
            dayStart = txDate.replace(hour=0, minute=0, second=0, microsecond=0)
            dayEnd = txDate.replace(hour=23, minute=59, second=59, microsecond=999999)
            existing = mdb.transactions.find_one({
                "$or": [{"userId": userId}, {"user_id": userId}],
                "type": txType,
                "category": category,
                "amount": amount,
                "status": {"$ne": "removed"},
                "date": {"$gte": dayStart, "$lte": dayEnd},
            })
            if existing:
                duplicates += 1
                continue

            txId = uniqueId(digit=8, isNum=True, ref={"userId": userId, "type": "csv_import"}, prefix="TRX")
            mdb.transactions.insert_one({
                "_id": txId,
                "userId": userId,
                "user_id": userId,
                "type": txType,
                "amount": amount,
                "category": category,
                "paymentMethod": paymentMethod,
                "description": description,
                "date": txDate,
                "importedVia": "csv",
                "createdAt": now,
                "updatedAt": now,
            })
            imported += 1

        logAuditActivity(
            userId=userId,
            actorRole="user",
            action="import_transactions_csv",
            entityType="transaction",
            metadata={"imported": imported, "duplicates": duplicates, "errorCount": len(errors)},
        )

        return {
            "status": 1,
            "msg": f"Imported {imported} transaction(s), skipped {duplicates} duplicate(s).",
            "payload": {
                "imported": imported,
                "duplicates": duplicates,
                "errors": errors[:20],
            },
        }


class UploadTransactionReceipt(Resource):
    @jwt_required()
    def post(self):
        """
        Validates and uploads a transaction receipt image to Cloudinary (if configured),
        or stores validated receipt metadata cleanly.
        """
        userId = get_jwt_identity()
        if "file" not in flask_request.files:
            return {"status": 0, "msg": "No receipt file provided"}, 400

        file = flask_request.files["file"]
        filename = file.filename or "receipt.png"
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext not in ALLOWED_RECEIPT_EXTENSIONS:
            return {
                "status": 0,
                "msg": f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(ALLOWED_RECEIPT_EXTENSIONS))}",
            }, 400

        fileBytes = file.read()
        if len(fileBytes) > MAX_RECEIPT_SIZE_BYTES:
            return {"status": 0, "msg": "Receipt file size exceeds 2 MB limit"}, 400

        txId = flask_request.form.get("transactionId", "").strip()
        metadata = {
            "fileName": filename,
            "fileSize": len(fileBytes),
            "contentType": file.content_type or f"image/{ext}",
            "uploadedAt": str(datetime.datetime.now()),
        }

        receiptUrl = None
        storageProvider = "metadata_only"

        # Upload to Cloudinary if credentials are configured
        if CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET:
            try:
                import base64
                timestamp = int(time.time())
                folder = f"budgetbrain/receipts/{userId}"
                paramsToSign = f"folder={folder}&timestamp={timestamp}{CLOUDINARY_API_SECRET}"
                signature = hashlib.sha1(paramsToSign.encode("utf-8")).hexdigest()

                b64Data = base64.b64encode(fileBytes).decode("utf-8")
                dataUri = f"data:{metadata['contentType']};base64,{b64Data}"

                postData = urllib.parse.urlencode({
                    "file": dataUri,
                    "api_key": CLOUDINARY_API_KEY,
                    "timestamp": timestamp,
                    "folder": folder,
                    "signature": signature,
                }).encode("utf-8")

                url = f"https://api.cloudinary.com/v1_1/{CLOUDINARY_CLOUD_NAME}/auto/upload"
                req = urllib.request.Request(url, data=postData, method="POST")
                with urllib.request.urlopen(req, timeout=15) as resp:
                    resJson = json.loads(resp.read().decode("utf-8"))
                    receiptUrl = resJson.get("secure_url")
                    storageProvider = "cloudinary"
            except Exception as err:
                return {"status": 0, "msg": f"Cloudinary upload failed: {err}"}, 502

        if txId and txId != "new":
            mdb.transactions.update_one(
                {"_id": txId, "$or": [{"userId": userId}, {"user_id": userId}]},
                {
                    "$set": {
                        "receiptUrl": receiptUrl,
                        "receiptMetadata": metadata,
                        "updatedAt": datetime.datetime.now(),
                    }
                },
            )

        return {
            "status": 1,
            "msg": (
                "Receipt uploaded to Cloudinary successfully"
                if storageProvider == "cloudinary"
                else "Receipt validated & metadata attached (configure Cloudinary in .env for cloud image hosting)"
            ),
            "payload": {
                "receiptUrl": receiptUrl,
                "receiptMetadata": metadata,
                "storageProvider": storageProvider,
            },
        }
