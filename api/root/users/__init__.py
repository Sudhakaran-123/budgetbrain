from flask import Blueprint
from flask_restful import Api

from root.users.users import (
    CurrentUserProfile,
    DeleteAccount,
    ExportUserData,
    ForgotPassword,
    GenerateRefreshToken,
    LoginByEmailForm,
    LogoutUser,
    RegisterByEmailForm,
    ResetPassword,
    UpdateUserProfile,
)
from root.users.transactions import (
    CreateTransaction,
    DeleteTransaction,
    GetTranasactions,
)
from root.users.transactions_io import (
    ExportTransactionsCSV,
    ImportTransactionsCSV,
    UploadTransactionReceipt,
)
from root.users.budgets import (
    DeleteBudget,
    GetBudgetsList,
    SaveBudgets,
)
from root.users.categories import UserCategories
from root.users.goals import FinancialGoals
from root.users.recurring import RecurringTransactions
from root.users.bills import BillReminders
from root.users.calendar import FinancialCalendar
from root.users.comparison import SpendingComparison
from root.users.analytics import DashboardAnalytics
from root.users.ai import AnalyzeSpending, AskAIFinancialQuestion
from root.users.notifications import UserNotifications
from root.admin.routes import (
    AdminAIUsage,
    AdminAuditLogs,
    AdminBudgets,
    AdminGoals,
    AdminServerLogs,
    AdminStats,
    AdminSystemHealth,
    AdminTransactions,
    AdminUserDetails,
    AdminUsers,
)

users_bp = Blueprint("users", __name__)
users_api = Api(users_bp)

# Authentication, Password Reset & User Profile
users_api.add_resource(RegisterByEmailForm, "/server/api/auth/register")
users_api.add_resource(LoginByEmailForm, "/server/api/auth/login")
users_api.add_resource(GenerateRefreshToken, "/server/api/auth/refresh")
users_api.add_resource(CurrentUserProfile, "/server/api/auth/me")
users_api.add_resource(UpdateUserProfile, "/server/api/auth/profile")
users_api.add_resource(LogoutUser, "/server/api/auth/logout")
users_api.add_resource(ForgotPassword, "/server/api/auth/forgot-password")
users_api.add_resource(ResetPassword, "/server/api/auth/reset-password")
users_api.add_resource(ExportUserData, "/server/api/auth/export")
users_api.add_resource(DeleteAccount, "/server/api/auth/account")

# Transactions & CSV / Receipt IO
users_api.add_resource(CreateTransaction, "/server/api/create/transaction")
users_api.add_resource(GetTranasactions, "/server/api/get/transactions/list")
users_api.add_resource(DeleteTransaction, "/server/api/delete/transaction")
users_api.add_resource(ExportTransactionsCSV, "/server/api/transactions/export")
users_api.add_resource(ImportTransactionsCSV, "/server/api/transactions/import")
users_api.add_resource(UploadTransactionReceipt, "/server/api/transactions/receipt")

# Categories, Budgets, Goals & Recurring
users_api.add_resource(UserCategories, "/server/api/categories")
users_api.add_resource(SaveBudgets, "/server/api/save/budget")
users_api.add_resource(GetBudgetsList, "/server/api/get/budgets/list")
users_api.add_resource(DeleteBudget, "/server/api/delete/budget")
users_api.add_resource(FinancialGoals, "/server/api/goals")
users_api.add_resource(RecurringTransactions, "/server/api/recurring")
users_api.add_resource(BillReminders, "/server/api/bills")
users_api.add_resource(FinancialCalendar, "/server/api/calendar")
users_api.add_resource(SpendingComparison, "/server/api/comparison")

# Analytics & Dashboard
users_api.add_resource(DashboardAnalytics, "/server/api/analytics/dashboard")

# In-App Notifications
users_api.add_resource(UserNotifications, "/server/api/notifications")

# AI Insights & Q&A
users_api.add_resource(AnalyzeSpending, "/server/api/ai/analyze")
users_api.add_resource(AskAIFinancialQuestion, "/server/api/ai/ask")

# Administrative Endpoints (Protected by @adminRequired)
users_api.add_resource(AdminStats, "/server/api/admin/stats")
users_api.add_resource(AdminUsers, "/server/api/admin/users")
users_api.add_resource(AdminUserDetails, "/server/api/admin/user/details")
users_api.add_resource(AdminTransactions, "/server/api/admin/transactions")
users_api.add_resource(AdminBudgets, "/server/api/admin/budgets")
users_api.add_resource(AdminGoals, "/server/api/admin/goals")
users_api.add_resource(AdminAIUsage, "/server/api/admin/ai-usage")
users_api.add_resource(AdminAuditLogs, "/server/api/admin/audit-logs")
users_api.add_resource(AdminServerLogs, "/server/api/admin/server-logs")
users_api.add_resource(AdminSystemHealth, "/server/api/admin/system/health")
