import request from "../../utils/request";

// Transactions
export async function getTransactionsList(params: any = {}) {
  return request.get("/server/api/get/transactions/list", { params });
}

export async function createTransaction(params: any) {
  return request.post("/server/api/create/transaction", params);
}

export async function deleteTransaction(params: any) {
  return request.delete("/server/api/delete/transaction", { params });
}

export async function exportTransactionsCSV() {
  return request.get("/server/api/transactions/export", { responseType: "blob" });
}

export async function importTransactionsCSV(csvContent: string) {
  return request.post("/server/api/transactions/import", { csvContent });
}

export async function uploadTransactionReceipt(formData: FormData) {
  return request.post("/server/api/transactions/receipt", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

// Custom & Default Categories
export async function getCategoriesList() {
  return request.get("/server/api/categories");
}

export async function createCustomCategory(params: { name: string; type: string; icon?: string }) {
  return request.post("/server/api/categories", params);
}

export async function deleteCustomCategory(_id: string) {
  return request.delete("/server/api/categories", { params: { _id } });
}

// Budgets
export async function getBudgetsList(params: any = {}) {
  return request.get("/server/api/get/budgets/list", { params });
}

export async function saveBudget(params: any) {
  return request.post("/server/api/save/budget", params);
}

export async function deleteBudget(params: any) {
  return request.delete("/server/api/delete/budget", { params });
}

// Financial Goals (Savings Tracking)
export async function getGoalsList() {
  return request.get("/server/api/goals");
}

export async function saveGoal(params: any) {
  return request.post("/server/api/goals", params);
}

export async function contributeGoal(params: { _id: string; amount: number }) {
  return request.post("/server/api/goals", { actionType: "contribute", ...params });
}

export async function deleteGoal(_id: string) {
  return request.delete("/server/api/goals", { params: { _id } });
}

// Recurring Transactions
export async function getRecurringList() {
  return request.get("/server/api/recurring");
}

export async function saveRecurring(params: any) {
  return request.post("/server/api/recurring", params);
}

export async function processDueRecurring() {
  return request.post("/server/api/recurring", { actionType: "process_due" });
}

export async function deleteRecurring(_id: string) {
  return request.delete("/server/api/recurring", { params: { _id } });
}

// Analytics & Dashboard
export async function getDashboardAnalytics(params: any = {}) {
  return request.get("/server/api/analytics/dashboard", { params });
}

// AI Spending Analysis & Conversational Q&A
export async function analyzeSpending(params: any = {}) {
  return request.post("/server/api/ai/analyze", params);
}

export async function getSavedAIAnalysis(params: any = {}) {
  return request.get("/server/api/ai/analyze", { params });
}

export async function askAIFinancialQuestion(params: {
  question: string;
  month?: number;
  year?: number;
  aiConsent?: boolean;
}) {
  return request.post("/server/api/ai/ask", params);
}

// In-App Notifications
export async function getUserNotifications() {
  return request.get("/server/api/notifications");
}

export async function markNotificationsRead(params: any = {}) {
  return request.put("/server/api/notifications", params);
}

export async function deleteNotification(params: any = {}) {
  return request.delete("/server/api/notifications", { params });
}

// User Profile, Export & Account Deletion
export async function getUserProfile() {
  return request.get("/server/api/auth/me");
}

export async function updateUserProfile(params: any) {
  return request.put("/server/api/auth/profile", params);
}

export async function exportUserData() {
  return request.get("/server/api/auth/export");
}

export async function deleteUserAccount() {
  return request.delete("/server/api/auth/account");
}

// Administrator APIs (Protected by server-side @adminRequired)
export async function getAdminStats() {
  return request.get("/server/api/admin/stats");
}

export async function getAdminUsers(params: any = {}) {
  return request.get("/server/api/admin/users", { params });
}

export async function getAdminUserDetails(userId: string, month?: number, year?: number) {
  return request.get("/server/api/admin/user/details", { params: { userId, month, year } });
}

export async function updateAdminUser(params: any) {
  return request.put("/server/api/admin/users", params);
}

export async function getAdminAuditLogs(params: any = {}) {
  return request.get("/server/api/admin/audit-logs", { params });
}

export async function getAdminSystemHealth() {
  return request.get("/server/api/admin/system/health");
}

export async function getAdminTransactions(params: any = {}) {
  return request.get("/server/api/admin/transactions", { params });
}

export async function getAdminBudgets(params: any = {}) {
  return request.get("/server/api/admin/budgets", { params });
}

export async function getAdminGoals(params: any = {}) {
  return request.get("/server/api/admin/goals", { params });
}

export async function getAdminAIUsage(params: any = {}) {
  return request.get("/server/api/admin/ai-usage", { params });
}

export async function getAdminServerLogs(params: any = {}) {
  return request.get("/server/api/admin/server-logs", { params });
}

export async function clearAdminServerLogs() {
  return request.delete("/server/api/admin/server-logs");
}
