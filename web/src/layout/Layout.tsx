import { Outlet } from "react-router-dom";
import Navbar from "../components/navbar";

const Layout = () => {
  return (
    <div className="bg-gray-50/60 flex flex-col">
      <Navbar />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-gray-200/80 bg-white py-6 text-center text-xs text-gray-400">
        BudgetBrain &mdash; AI Personal Finance Tracker &bull; Powered by deterministic calculations &amp; local AI insights
      </footer>
    </div>
  );
};

export default Layout;
