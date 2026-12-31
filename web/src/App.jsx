import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import PublicLayout from "./layout/PublicLayout";
import AppLayout from "./layout/AppLayout";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";

// Public pages
import LandingPage from "./pages/landing/LandingPage";
import LoginPage from "./pages/loginAndRegister/login";
import RegisterPage from "./pages/loginAndRegister/register";
import ForgotPasswordPage from "./pages/loginAndRegister/forgotPassword";
import ResetPasswordPage from "./pages/loginAndRegister/resetPassword";

// User pages
import UserDashboard from "./pages/user/dashboard";
import Transactions from "./pages/user/transactions";
import Budgets from "./pages/user/budgets";
import Goals from "./pages/user/goals";
import BillReminders from "./pages/user/bills";
import Recurring from "./pages/user/recurring";
import FinancialCalendar from "./pages/user/calendar";
import SpendingComparison from "./pages/user/comparison";
import CategoriesPage from "./pages/user/categories";
import NotificationsPage from "./pages/user/notifications";
import Analytics from "./pages/user/analytics";
import AIInsights from "./pages/user/aiInsights";
import Profile from "./pages/user/profile";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import UserManagement from "./pages/admin/UserManagement";
import UserDetails from "./pages/admin/UserDetails";
import PlatformRecords from "./pages/admin/PlatformRecords";
import AuditLogs from "./pages/admin/AuditLogs";
import ServerLogs from "./pages/admin/ServerLogs";
import SystemHealth from "./pages/admin/SystemHealth";

const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Landing & Authentication Views */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>

            {/* Protected User Tracker Portal - Authenticated Users Only */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/user/dashboard" element={<UserDashboard />} />
                <Route path="/user/transactions" element={<Transactions />} />
                <Route path="/user/budgets" element={<Budgets />} />
                <Route path="/user/goals" element={<Goals />} />
                <Route path="/user/bills" element={<BillReminders />} />
                <Route path="/user/recurring" element={<Recurring />} />
                <Route path="/user/calendar" element={<FinancialCalendar />} />
                <Route path="/user/comparison" element={<SpendingComparison />} />
                <Route path="/user/categories" element={<CategoriesPage />} />
                <Route path="/user/notifications" element={<NotificationsPage />} />
                <Route path="/user/analytics" element={<Analytics />} />
                <Route path="/user/ai-insights" element={<AIInsights />} />
                <Route path="/user/profile" element={<Profile />} />
              </Route>
            </Route>

            {/* Protected Admin Portal - Strict Role Verification */}
            <Route element={<AdminRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/users" element={<UserManagement />} />
                <Route path="/admin/users/:userId" element={<UserDetails />} />
                <Route path="/admin/records" element={<PlatformRecords />} />
                <Route path="/admin/audit-logs" element={<AuditLogs />} />
                <Route path="/admin/server-logs" element={<ServerLogs />} />
                <Route path="/admin/system" element={<SystemHealth />} />
              </Route>
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
