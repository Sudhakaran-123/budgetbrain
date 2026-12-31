import { useState, useEffect } from "react";
import { Layout, Menu, Button, Avatar, Dropdown, Badge, Tag, Drawer, Tooltip } from "antd";
import {
  DashboardOutlined,
  TransactionOutlined,
  PieChartOutlined,
  BarChartOutlined,
  RobotOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BellOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  AuditOutlined,
  HeartOutlined,
  WalletOutlined,
  MenuOutlined,
  AimOutlined,
  SyncOutlined,
  SunOutlined,
  MoonOutlined,
  DatabaseOutlined,
  BugOutlined,
  CalendarOutlined,
  SwapOutlined,
  TagsOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import { Outlet, useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NotificationDrawer from "../components/NotificationDrawer";

const { Header, Sider, Content } = Layout;

const AppLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [notificationOpen, setNotificationOpen] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Auto-collapse sidebar on smaller screens
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const userMenuItems = [
    {
      key: "/user/dashboard",
      icon: <DashboardOutlined />,
      label: "Dashboard",
    },
    {
      key: "/user/transactions",
      icon: <TransactionOutlined />,
      label: "Transactions",
    },
    {
      key: "/user/budgets",
      icon: <PieChartOutlined />,
      label: "Budgets",
    },
    {
      key: "/user/ai-insights",
      icon: <RobotOutlined />,
      label: "AI Insights",
    },
    {
      key: "/user/goals",
      icon: <AimOutlined />,
      label: "Savings Goals",
    },
    {
      key: "/user/bills",
      icon: <ClockCircleOutlined />,
      label: "Bill Reminders",
    },
    {
      key: "/user/recurring",
      icon: <SyncOutlined />,
      label: "Recurring Expenses",
    },
    {
      key: "/user/calendar",
      icon: <CalendarOutlined />,
      label: "Financial Calendar",
    },
    {
      key: "/user/comparison",
      icon: <SwapOutlined />,
      label: "Spending Comparison",
    },
    {
      key: "/user/categories",
      icon: <TagsOutlined />,
      label: "Categories",
    },
    {
      key: "/user/analytics",
      icon: <BarChartOutlined />,
      label: "Analytics",
    },
    {
      key: "/user/notifications",
      icon: <BellOutlined />,
      label: "Notifications",
    },
    {
      key: "/user/profile",
      icon: <UserOutlined />,
      label: "Account Settings",
    },
  ];

  const adminMenuItems = [
    {
      type: "divider" as const,
    },
    {
      key: "admin-section",
      type: "group" as const,
      label: "ADMIN PORTAL",
      children: [
        {
          key: "/admin/dashboard",
          icon: <SafetyCertificateOutlined />,
          label: "Admin Overview",
        },
        {
          key: "/admin/users",
          icon: <TeamOutlined />,
          label: "User Accounts",
        },
        {
          key: "/admin/records",
          icon: <DatabaseOutlined />,
          label: "Platform Records",
        },
        {
          key: "/admin/audit-logs",
          icon: <AuditOutlined />,
          label: "Audit Logs",
        },
        {
          key: "/admin/server-logs",
          icon: <BugOutlined />,
          label: "Server Error Logs",
        },
        {
          key: "/admin/system",
          icon: <HeartOutlined />,
          label: "System Health",
        },
      ],
    },
  ];

  const menuItems = isAdmin ? [...userMenuItems, ...adminMenuItems] : userMenuItems;

  const profileDropdownItems = [
    {
      key: "user-name",
      label: (
        <div className="px-2 py-1">
          <p className="font-semibold text-gray-900 leading-tight">
            {user?.fullName || "BudgetBrain User"}
          </p>
          <p className="text-xs text-gray-400">{user?.email}</p>
        </div>
      ),
      disabled: true,
    },
    {
      type: "divider" as const,
    },
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "My Profile",
      onClick: () => navigate("/user/profile"),
    },
    ...(isAdmin
      ? [
          {
            key: "admin-panel",
            icon: <SafetyCertificateOutlined />,
            label: "Admin Dashboard",
            onClick: () => navigate("/admin/dashboard"),
          },
        ]
      : []),
    {
      type: "divider" as const,
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Logout",
      danger: true,
      onClick: handleLogout,
    },
  ];

  // Helper to get active page title
  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes("/dashboard")) return isAdmin && path.includes("/admin") ? "Admin Overview" : "Dashboard";
    if (path.includes("/transactions")) return "Transactions";
    if (path.includes("/budgets")) return "Category Budgets";
    if (path.includes("/goals")) return "Savings Goals";
    if (path.includes("/bills")) return "Bill Reminders";
    if (path.includes("/recurring")) return "Recurring Expenses";
    if (path.includes("/calendar")) return "Financial Calendar";
    if (path.includes("/comparison")) return "Spending Comparison";
    if (path.includes("/categories")) return "Categories";
    if (path.includes("/notifications")) return "Notification Center";
    if (path.includes("/analytics")) return "Financial Analytics";
    if (path.includes("/ai-insights")) return "AI Spending Insights";
    if (path.includes("/profile")) return "Account Settings";
    if (path.includes("/admin/users")) return "User Management";
    if (path.includes("/admin/records")) return "Platform Records & AI Usage";
    if (path.includes("/admin/audit-logs")) return "System Audit Logs";
    if (path.includes("/admin/server-logs")) return "Server Error Logs";
    if (path.includes("/admin/system")) return "System & AI Diagnostics";
    return "BudgetBrain";
  };

  const handleMenuClick = ({ key }: { key: string }) => {
    if (key.startsWith("/")) {
      navigate(key);
      setMobileDrawerOpen(false);
    }
  };

  return (
    <Layout className="bg-slate-50">
      {/* Desktop Sider */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        className="hidden md:block !bg-white border-r border-gray-200/80 shadow-xs"
        width={240}
        collapsedWidth={80}
      >
        <div className="flex h-16 items-center px-4 gap-2.5 border-b border-gray-100">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold shadow-md shadow-blue-500/20">
              <WalletOutlined className="text-lg" />
            </div>
            {!collapsed && (
              <span className="text-base font-bold tracking-tight text-gray-900 whitespace-nowrap">
                Budget<span className="text-blue-600">Brain</span>
              </span>
            )}
          </Link>
        </div>

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
          className="!border-0 pt-3"
        />
      </Sider>

      {/* Mobile Drawer Navigation */}
      <Drawer
        placement="left"
        onClose={() => setMobileDrawerOpen(false)}
        open={mobileDrawerOpen}
        width={260}
        styles={{ body: { padding: 0 } }}
      >
        <div className="flex h-16 items-center px-4 gap-2.5 border-b border-gray-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold">
            <WalletOutlined className="text-lg" />
          </div>
          <span className="text-base font-bold tracking-tight text-gray-900">
            Budget<span className="text-blue-600">Brain</span>
          </span>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
          className="!border-0 pt-2"
        />
      </Drawer>

      {/* Main Layout Area */}
      <Layout className={isDark ? "!bg-[#0b1120]" : "!bg-slate-50"}>
        {/* Top Header */}
        <Header
          className={`${
            isDark ? "!bg-[#111827] border-slate-800" : "!bg-white border-gray-200/80"
          } !h-16 !px-4 sm:!px-6 border-b flex items-center justify-between shadow-xs sticky top-0 z-30`}
        >
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Button */}
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={() => setMobileDrawerOpen(true)}
              className="md:!hidden text-gray-600"
            />

            {/* Desktop Sider Collapse Toggle */}
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="hidden md:!inline-flex text-gray-600"
            />

            {/* Page Title */}
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 m-0 leading-tight">
                {getPageTitle()}
              </h2>
              {location.pathname.startsWith("/admin") && (
                <Tag color="purple" className="!mr-0 text-[10px] uppercase font-bold">
                  Admin
                </Tag>
              )}
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3">
            {/* Theme Toggle */}
            <Tooltip title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 transition cursor-pointer text-gray-600"
              >
                {isDark ? <SunOutlined className="text-amber-400" /> : <MoonOutlined />}
              </button>
            </Tooltip>

            {/* Notification Bell */}
            <Tooltip title="Notifications">
              <button
                type="button"
                onClick={() => setNotificationOpen(true)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 transition cursor-pointer text-gray-600"
              >
                <Badge count={unreadCount} size="small" offset={[2, -2]}>
                  <BellOutlined className="text-base" />
                </Badge>
              </button>
            </Tooltip>

            {/* Role Tag */}
            {isAdmin ? (
              <Tag color="purple" className="hidden sm:inline-block font-semibold">
                Administrator
              </Tag>
            ) : (
              <Tag color="blue" className="hidden sm:inline-block font-semibold">
                Personal
              </Tag>
            )}

            {/* Profile Menu Dropdown */}
            <Dropdown menu={{ items: profileDropdownItems }} trigger={["click"]} placement="bottomRight">
              <button
                type="button"
                className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 hover:bg-gray-50 transition cursor-pointer shadow-xs"
              >
                <Avatar
                  size="small"
                  className="!bg-gradient-to-tr !from-blue-600 !to-indigo-600 !text-white !font-bold"
                >
                  {(user?.fullName || user?.email || "U")[0].toUpperCase()}
                </Avatar>
                <span className="hidden sm:inline text-xs font-semibold text-gray-800">
                  {user?.fullName?.split(" ")[0] || "User"}
                </span>
              </button>
            </Dropdown>
          </div>
        </Header>

        {/* Full-width Responsive Content Viewport */}
        <Content className="w-full flex-1">
          <Outlet />
        </Content>

        <footer
          className={`border-t py-4 text-center text-xs ${
            isDark
              ? "border-slate-800 bg-[#111827] text-slate-400"
              : "border-gray-200/80 bg-white text-gray-400"
          }`}
        >
          BudgetBrain &bull; Full-stack personal finance tracker &bull; All financial data isolated to your user account
        </footer>
      </Layout>

      {/* Notification Drawer Component */}
      <NotificationDrawer
        open={notificationOpen}
        onClose={() => setNotificationOpen(false)}
        onCountChange={(count) => setUnreadCount(count)}
      />
    </Layout>
  );
};

export default AppLayout;
