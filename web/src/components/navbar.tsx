import { Avatar, Button, Dropdown } from "antd";
import {
  UserOutlined,
  LogoutOutlined,
  DashboardOutlined,
  TransactionOutlined,
  PieChartOutlined,
  BarChartOutlined,
  RobotOutlined,
  WalletOutlined,
  DownOutlined,
} from "@ant-design/icons";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoggedIn, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navLinks = [
    {
      label: "Dashboard",
      path: "/user/dashboard",
      icon: <DashboardOutlined />,
    },
    {
      label: "Transactions",
      path: "/user/transactions",
      icon: <TransactionOutlined />,
    },
    {
      label: "Budgets",
      path: "/user/budgets",
      icon: <PieChartOutlined />,
    },
    {
      label: "Analytics",
      path: "/user/analytics",
      icon: <BarChartOutlined />,
    },
    {
      label: "AI Insights",
      path: "/user/ai-insights",
      icon: <RobotOutlined />,
      badge: "AI",
    },
  ];

  const menuItems = [
    {
      key: "user-info",
      label: (
        <div className="px-2 py-1">
          <p className="font-semibold text-gray-900 leading-tight">
            {user?.fullName || "BudgetBrain User"}
          </p>
          <p className="text-xs text-gray-500">{user?.email || ""}</p>
        </div>
      ),
      disabled: true,
    },
    {
      type: "divider" as const,
    },
    {
      key: "profile",
      label: "My Profile",
      icon: <UserOutlined />,
      onClick: () => navigate("/user/profile"),
    },
    {
      type: "divider" as const,
    },
    {
      key: "logout",
      label: "Logout",
      icon: <LogoutOutlined />,
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200/80 bg-white/95 backdrop-blur-md shadow-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <Link to={isLoggedIn ? "/user/dashboard" : "/"} className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <WalletOutlined className="text-xl text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-gray-900 leading-tight">
              Budget<span className="text-blue-600">Brain</span>
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
              Personal Finance
            </span>
          </div>
        </Link>

        {/* Center: Nav Links for authenticated user */}
        {isLoggedIn && (
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-blue-50 text-blue-600 font-semibold"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/70"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="ml-0.5 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 px-1.5 py-0.2 text-[10px] font-bold text-white uppercase tracking-wider">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right Side: Auth controls */}
        <div className="flex items-center gap-3">
          {!isLoggedIn ? (
            <div className="flex items-center gap-2">
              <Button type="text" onClick={() => navigate("/login")}>
                Sign In
              </Button>
              <Button type="primary" onClick={() => navigate("/register")} className="!bg-blue-600 hover:!bg-blue-700">
                Register
              </Button>
            </div>
          ) : (
            <Dropdown menu={{ items: menuItems }} trigger={["click"]} placement="bottomRight">
              <button
                type="button"
                className="flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 hover:bg-gray-50 transition shadow-xs cursor-pointer"
              >
                <Avatar
                  size="small"
                  className="!bg-gradient-to-tr !from-blue-600 !to-indigo-600 !text-white !font-bold"
                >
                  {(user?.fullName || user?.email || "U")[0].toUpperCase()}
                </Avatar>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-xs font-semibold text-gray-800 leading-tight">
                    {user?.fullName || "User"}
                  </span>
                  <span className="text-[10px] text-gray-400">Personal</span>
                </div>
                <DownOutlined className="text-[10px] text-gray-400" />
              </button>
            </Dropdown>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
