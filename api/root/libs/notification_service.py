import datetime
from root.db import mongo
from root.libs import uniqueId

mdb = mongo.db


def createNotification(
    userId: str,
    title: str,
    messageText: str,
    notificationType: str = "info",
    metadata: dict = None,
):
    """
    Creates an in-app notification in the notifications collection.
    Avoids duplicate unread notifications for the same trigger within 24 hours.
    """
    try:
        now = datetime.datetime.now()
        oneDayAgo = now - datetime.timedelta(days=1)

        # Avoid spamming duplicate unread notifications
        existing = mdb.notifications.find_one({
            "$or": [{"userId": userId}, {"user_id": userId}],
            "title": title,
            "isRead": False,
            "createdAt": {"$gte": oneDayAgo},
        })
        if existing:
            return existing.get("_id")

        notifId = uniqueId(
            digit=8,
            isNum=True,
            ref={"userId": userId, "type": "notification"},
            prefix="NOT",
        )
        notifDoc = {
            "_id": notifId,
            "userId": userId,
            "title": title,
            "message": messageText,
            "type": notificationType,
            "isRead": False,
            "createdAt": now,
            "metadata": metadata or {},
        }
        mdb.notifications.insert_one(notifDoc)
        return notifId
    except Exception as err:
        print(f"Failed to create notification: {err}")
        return None
