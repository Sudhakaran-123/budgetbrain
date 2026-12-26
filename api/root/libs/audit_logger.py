import datetime
from root.db import mongo
from root.libs import uniqueId

mdb = mongo.db


def logAuditActivity(
    userId: str,
    actorRole: str,
    action: str,
    entityType: str,
    entityId: str = None,
    status: str = "success",
    metadata: dict = None,
):
    """
    Persist meaningful business and security activities into auditLogs collection.
    Excludes sensitive details (passwords, tokens, raw prompts).
    Uses strict camelCase naming conventions.
    """
    try:
        now = datetime.datetime.now()
        logId = uniqueId(
            digit=8,
            isNum=True,
            ref={"userId": userId, "type": "auditLog"},
            prefix="AUD",
        )
        auditDoc = {
            "_id": logId,
            "userId": userId or "system",
            "actorRole": actorRole or "user",
            "action": action,
            "entityType": entityType,
            "entityId": entityId or "",
            "status": status,
            "createdAt": now,
            "metadata": metadata or {},
        }
        mdb.auditLogs.insert_one(auditDoc)
        return logId
    except Exception as err:
        print(f"Failed to record audit activity: {err}")
        return None
