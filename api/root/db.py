from config import MONGO_DB_NAME, MONGO_URI
from pymongo import MongoClient, ASCENDING, DESCENDING


class MongoDB:
    def __init__(self):
        self.client = None
        self._db = None

    def init_app(self, app):
        mongo_uri = MONGO_URI
        db_name = MONGO_DB_NAME
        self.client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
        self._db = self.client[db_name]
        self.ensureIndexes()

    @property
    def db(self):
        if self._db is None:
            self.client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
            self._db = self.client[MONGO_DB_NAME]
        return self._db

    def ensureIndexes(self):
        """
        Create compound indexes for frequent user-scoped queries.
        Safe to call repeatedly; fails gracefully if DB is offline during import.
        """
        try:
            db = self.db
            db.users.create_index([("email", ASCENDING)], unique=True)
            db.transactions.create_index([("userId", ASCENDING), ("date", DESCENDING)])
            db.transactions.create_index([("userId", ASCENDING), ("type", ASCENDING), ("category", ASCENDING)])
            db.budgets.create_index([("userId", ASCENDING), ("year", DESCENDING), ("month", DESCENDING)])
            db.categories.create_index([("userId", ASCENDING), ("type", ASCENDING)])
            db.goals.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)])
            db.goals.create_index([("userId", ASCENDING), ("targetDate", ASCENDING), ("status", ASCENDING)])
            db.bill_reminders.create_index([("userId", ASCENDING), ("dueDate", ASCENDING)])
            db.bill_reminders.create_index([("userId", ASCENDING), ("status", ASCENDING), ("createdAt", DESCENDING)])
            db.recurringTransactions.create_index([("userId", ASCENDING), ("nextPaymentDate", ASCENDING)])
            db.recurringTransactions.create_index([("userId", ASCENDING), ("nextExecutionDate", ASCENDING), ("status", ASCENDING)])
            db.notifications.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)])
            db.notifications.create_index([("userId", ASCENDING), ("isRead", ASCENDING)])
            db.auditLogs.create_index([("createdAt", DESCENDING)])
            db.auditLogs.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)])
            db.passwordResets.create_index([("expiresAt", ASCENDING)], expireAfterSeconds=0)
        except Exception as err:
            print(f"Index initialization skipped/deferred: {err}")

    def get_collection(self, collection_name):
        return self.db[collection_name]

    def close(self):
        if self.client:
            self.client.close()


mongo = MongoDB()
