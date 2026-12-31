import datetime
from root.db import mongo
from root.libs import uniqueId


def logServerError(
    source: str,
    message: str,
    level: str = "error",
    endpoint: str = "",
    statusCode: int = 500,
    details: str = "",
):
    """
    Persists backend/external-service error logs into MongoDB `serverLogs`
    so administrators can inspect server errors in the Admin Portal.
    Never logs API keys, passwords, or JWT secrets.
    """
    try:
        logId = uniqueId(digit=10, isNum=True, ref={"source": source, "type": "server_log"}, prefix="ERR")
        mongo.db.serverLogs.insert_one({
            "_id": logId,
            "level": level,
            "source": source,
            "message": str(message)[:500],
            "endpoint": endpoint,
            "statusCode": statusCode,
            "details": str(details)[:2000],
            "status": "active",
            "createdAt": datetime.datetime.now(),
        })
    except Exception as err:
        print(f"Server logger failed: {err}")
