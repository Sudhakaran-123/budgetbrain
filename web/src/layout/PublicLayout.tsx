import { Outlet } from "react-router-dom";
import Navbar from "../components/navbar";

const PublicLayout = () => {
  return (
    <div className="bg-white flex flex-col">
      <Navbar />
      <main className="flex-1 w-full">
        <Outlet />
      </main>
      <footer className="border-t border-gray-200 bg-gray-50 py-8 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-900">BudgetBrain</span>
            <span>&mdash; AI-Powered Personal Finance &amp; Budget Tracker</span>
          </div>
          <div className="text-gray-400">
            Smart AI Insights &bull; Accurate Financial Tracking &bull; 100% User Data Isolation
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
