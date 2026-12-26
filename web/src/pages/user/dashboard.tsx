import { useEffect, useRef, useState } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  Progress,
  Tag,
  Button,
  Select,
  Table,
  Empty,
  Spin,
  Alert,
  DatePicker,
  Tour,
} from "antd";
import type { TourProps } from "antd";
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  WalletOutlined,
  PieChartOutlined,
  PlusOutlined,
  RobotOutlined,
  RightOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  SyncOutlined,
  CompassOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getDashboardAnalytics } from "./service";

const CATEGORY_ICONS: Record<string, string> = {
  Food: "🍔",
  Transport: "🚌",
  Shopping: "🛍️",
  Bills: "💡",
  Entertainment: "🎮",
  Education: "📚",
  Health: "🏥",
  Salary: "💼",
  Freelance: "💻",
  Business: "🏢",
  Other: "📦",
};

const UserDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [rangePreset, setRangePreset] = useState<string>("current_month");
  const [customRange, setCustomRange] = useState<[string, string] | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [analytics, setAnalytics] = useState<any>(null);

  // Interactive Guided Tour for new users
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const kpiRef = useRef<HTMLDivElement>(null);
  const quickActionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const done = localStorage.getItem("bb_dashboard_tour_done");
    if (!done) {
      const timer = setTimeout(() => setTourOpen(true), 600);
      return () => clearTimeout(timer);
    }
  }, []);

  const closeTour = () => {
    localStorage.setItem("bb_dashboard_tour_done", "true");
    setTourOpen(false);
  };

  const tourSteps: TourProps["steps"] = [
    {
      title: "Welcome to Budget Brain! 👋",
      description:
        "Step 1: Use this selector to switch between months, view the last 3 or 6 months, or pick a custom date range.",
      target: () => filterRef.current!,
    },
    {
      title: "Your Monthly Financial Snapshot",
      description:
        "Step 2: Once you add your monthly salary (Income) and expenses, your Remaining Balance, Savings Rate, and Budget Utilization update automatically here.",
      target: () => kpiRef.current!,
    },
    {
      title: "Start Here: Add Salary & Expenses",
      description:
        "Step 3: Click 'Add Transaction' to record your monthly salary or daily expenses. You can also set Category Budgets, Recurring Bills, and Savings Goals from the left sidebar.",
      target: () => quickActionRef.current!,
    },
  ];

  const fetchDashboard = async (m: number, y: number, preset = rangePreset, range = customRange) => {
    setLoading(true);
    try {
      const params: any = { month: m, year: y, rangePreset: preset };
      if (preset === "custom" && range) {
        params.startDate = range[0];
        params.endDate = range[1];
      }
      const res = await getDashboardAnalytics(params);
      if (res.data?.status === 1) {
        setAnalytics(res.data.payload);
      }
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard(selectedMonth, selectedYear, rangePreset, customRange);
  }, [selectedMonth, selectedYear, rangePreset, customRange]);

  const monthOptions = [
    { label: "January", value: 1 },
    { label: "February", value: 2 },
    { label: "March", value: 3 },
    { label: "April", value: 4 },
    { label: "May", value: 5 },
    { label: "June", value: 6 },
    { label: "July", value: 7 },
    { label: "August", value: 8 },
    { label: "September", value: 9 },
    { label: "October", value: 10 },
    { label: "November", value: 11 },
    { label: "December", value: 12 },
  ];

  const yearOptions = [
    { label: "2024", value: 2024 },
    { label: "2025", value: 2025 },
    { label: "2026", value: 2026 },
    { label: "2027", value: 2027 },
  ];

  const recentTxColumns = [
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (cat: string) => (
        <span className="font-medium text-gray-800 flex items-center gap-1.5">
          <span>{CATEGORY_ICONS[cat] || "📦"}</span>
          <span>{cat}</span>
        </span>
      ),
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (desc: string) => <span className="text-gray-500 text-xs">{desc || "-"}</span>,
    },
    {
      title: "Date",
      dataIndex: "formatted_date",
      key: "formatted_date",
      render: (date: string) => <span className="text-gray-400 text-xs">{date}</span>,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      render: (amt: number, record: any) => (
        <span
          className={`font-semibold ${
            record.type === "income" ? "text-emerald-600" : "text-gray-900"
          }`}
        >
          {record.type === "income" ? "+" : "-"} ₹{Number(amt).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Welcome & Month Selector Bar */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Hello, {user?.fullName || "Welcome back"}! 👋
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Here is your financial snapshot and monthly budget progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            icon={<CompassOutlined />}
            onClick={() => setTourOpen(true)}
            className="!rounded-xl"
          >
            Take Tour
          </Button>
          <div ref={quickActionRef}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate("/user/transactions")}
              className="!bg-[#172554] hover:!bg-[#2563EB] !rounded-xl font-medium"
            >
              Add Salary / Expense
            </Button>
          </div>
          <div ref={filterRef} className="flex flex-wrap items-center gap-2.5 bg-white p-1.5 rounded-xl border border-gray-200/80 shadow-xs">
          <CalendarOutlined className="text-gray-400 ml-2" />
          <Select
            value={rangePreset}
            onChange={(val) => setRangePreset(val)}
            options={[
              { label: "Selected Month", value: "current_month" },
              { label: "Previous Month", value: "previous_month" },
              { label: "Last 3 Months", value: "last_3_months" },
              { label: "Last 6 Months", value: "last_6_months" },
              { label: "Custom Range", value: "custom" },
            ]}
            className="w-36"
            variant="borderless"
          />
          {rangePreset === "current_month" && (
            <>
              <span className="text-gray-300">|</span>
              <Select
                value={selectedMonth}
                onChange={(m) => setSelectedMonth(m)}
                options={monthOptions}
                className="w-28"
                variant="borderless"
              />
              <span className="text-gray-300">/</span>
              <Select
                value={selectedYear}
                onChange={(y) => setSelectedYear(y)}
                options={yearOptions}
                className="w-20"
                variant="borderless"
              />
            </>
          )}
          {rangePreset === "custom" && (
            <DatePicker.RangePicker
              size="small"
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  setCustomRange([
                    dates[0].format("YYYY-MM-DD"),
                    dates[1].format("YYYY-MM-DD"),
                  ]);
                }
              }}
            />
          )}
          </div>
        </div>
      </div>

      {loading && !analytics ? (
        <div className="flex h-64 items-center justify-center">
          <Spin size="large" tip="Loading dashboard data..." />
        </div>
      ) : (
        <>
          {/* Key Metric Stats Cards */}
          <div ref={kpiRef}>
          <Row gutter={[16, 16]} className="mb-6">
            {/* Income */}
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Monthly Income
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <ArrowUpOutlined />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-bold text-gray-900">
                    ₹{(analytics?.monthlyIncome || 0).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 text-xs text-gray-500">
                  Earned in {analytics?.monthName || "this month"}
                </div>
              </Card>
            </Col>

            {/* Expenses */}
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Monthly Expenses
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <ArrowDownOutlined />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-bold text-gray-900">
                    ₹{(analytics?.monthlyExpenses || 0).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 text-xs text-gray-500">
                  {analytics?.monthlyIncome > 0
                    ? `${Math.round(
                        (analytics.monthlyExpenses / analytics.monthlyIncome) * 100
                      )}% of income spent`
                    : "Tracked expenses"}
                </div>
              </Card>
            </Col>

            {/* Net Savings */}
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Net Savings
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <WalletOutlined />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span
                    className={`text-2xl font-bold ${
                      (analytics?.savings || 0) >= 0 ? "text-blue-600" : "text-rose-600"
                    }`}
                  >
                    ₹{(analytics?.savings || 0).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                  <Tag
                    color={(analytics?.savingsRate || 0) >= 20 ? "green" : "orange"}
                    className="!mr-0 font-medium"
                  >
                    {analytics?.savingsRate || 0}% Savings Rate
                  </Tag>
                </div>
              </Card>
            </Col>

            {/* Budget Usage */}
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Monthly Budget
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <PieChartOutlined />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-gray-900">
                    ₹{(analytics?.budgets?.totalSpent || 0).toLocaleString()}
                  </span>
                  <span className="text-xs text-gray-400">
                    / ₹{(analytics?.budgets?.totalBudget || 0).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2">
                  <Progress
                    percent={analytics?.budgets?.overallPercentage || 0}
                    size="small"
                    status={
                      (analytics?.budgets?.overallPercentage || 0) > 100
                        ? "exception"
                        : "normal"
                    }
                    strokeColor={
                      (analytics?.budgets?.overallPercentage || 0) > 90
                        ? "#ef4444"
                        : (analytics?.budgets?.overallPercentage || 0) > 75
                        ? "#f59e0b"
                        : "#3b82f6"
                    }
                  />
                </div>
              </Card>
            </Col>
          </Row>
          </div>

          {/* AI Spending Insight Prompt Banner */}
          <div className="mb-6 rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-6 text-white shadow-lg">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-2xl backdrop-blur-sm">
                  🤖
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white">AI Spending Insights</h3>
                    <Tag color="success" className="!mr-0 font-semibold text-[10px]">
                      AI Insights Ready
                    </Tag>
                  </div>
                  <p className="mt-1 text-sm text-gray-300 max-w-2xl">
                    Top expense category is{" "}
                    <span className="font-semibold text-white">
                      {analytics?.topCategory !== "None" ? analytics?.topCategory : "Not yet recorded"}
                    </span>{" "}
                    {analytics?.topCategoryAmount > 0 &&
                      `(₹${analytics?.topCategoryAmount.toLocaleString()})`}
                    . Let BudgetBrain explain your spending habits, evaluate budget health, and suggest optimization tips.
                  </p>
                </div>
              </div>
              <Button
                type="primary"
                icon={<RobotOutlined />}
                size="large"
                onClick={() => navigate("/user/ai-insights")}
                className="!bg-white !text-blue-900 !font-semibold hover:!bg-blue-50 border-0 shadow-md shrink-0"
              >
                Analyze My Spending
              </Button>
            </div>
          </div>

          {/* Category Spending Breakdown and Income vs Expense Trends */}
          <Row gutter={[16, 16]} className="mb-6">
            {/* Spending by Category */}
            <Col xs={24} lg={12}>
              <Card
                title={
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">Spending by Category</span>
                    <span className="text-xs text-gray-400 font-normal">
                      {analytics?.monthName} {analytics?.year}
                    </span>
                  </div>
                }
                className="rounded-2xl border border-gray-100 shadow-xs h-full"
              >
                {analytics?.categoryBreakdown?.length === 0 ? (
                  <Empty
                    description="No expenses recorded for this month"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ) : (
                  <div className="space-y-4">
                    {analytics?.categoryBreakdown?.map((item: any) => (
                      <div key={item.category} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-gray-700 flex items-center gap-2">
                            <span>{CATEGORY_ICONS[item.category] || "📦"}</span>
                            <span>{item.category}</span>
                            <span className="text-xs text-gray-400 font-normal">
                              ({item.transactionCount} tx)
                            </span>
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-gray-900">
                              ₹{Number(item.amount).toLocaleString()}
                            </span>
                            <span className="text-xs font-medium text-gray-500 w-12 text-right">
                              {item.percentage}%
                            </span>
                          </div>
                        </div>
                        <Progress
                          percent={item.percentage}
                          showInfo={false}
                          size="small"
                          strokeColor={{
                            "0%": "#3b82f6",
                            "100%": "#6366f1",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            {/* 6-Month Income vs Expense Trend Chart */}
            <Col xs={24} lg={12}>
              <Card
                title={
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">Monthly Spending Trends</span>
                    <span className="text-xs text-gray-400 font-normal">Last 6 Months</span>
                  </div>
                }
                className="rounded-2xl border border-gray-100 shadow-xs h-full"
              >
                {analytics?.monthlyTrends?.length === 0 ? (
                  <Empty description="No trend data available" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <div className="space-y-5">
                    <div className="flex items-center justify-end gap-4 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded-xs bg-emerald-500" />
                        <span className="text-gray-600 font-medium">Income</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded-xs bg-rose-500" />
                        <span className="text-gray-600 font-medium">Expense</span>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {analytics?.monthlyTrends?.map((trend: any) => {
                        const maxVal = Math.max(
                          ...analytics.monthlyTrends.map((t: any) =>
                            Math.max(t.income || 0, t.expense || 0)
                          ),
                          1
                        );
                        const incPct = Math.round(((trend.income || 0) / maxVal) * 100);
                        const expPct = Math.round(((trend.expense || 0) / maxVal) * 100);

                        return (
                          <div key={trend.month} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-gray-700 w-20">
                                {trend.month}
                              </span>
                              <div className="flex items-center gap-4 text-[11px]">
                                <span className="text-emerald-600 font-medium">
                                  +₹{Number(trend.income).toLocaleString()}
                                </span>
                                <span className="text-rose-600 font-medium">
                                  -₹{Number(trend.expense).toLocaleString()}
                                </span>
                              </div>
                            </div>

                            {/* Dual Bar representation */}
                            <div className="grid grid-cols-2 gap-2">
                              <div className="h-2 rounded-full bg-gray-100 overflow-hidden flex justify-end">
                                <div
                                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                  style={{ width: `${incPct}%` }}
                                />
                              </div>
                              <div className="h-2 rounded-full bg-gray-100 overflow-hidden flex justify-start">
                                <div
                                  className="h-full bg-rose-500 rounded-full transition-all duration-500"
                                  style={{ width: `${expPct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </Card>
            </Col>
          </Row>

          {/* Budgets Tracker & Recent Transactions */}
          <Row gutter={[16, 16]}>
            {/* Active Category Budgets */}
            <Col xs={24} lg={12}>
              <Card
                title={
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">Category Budgets</span>
                    <Button
                      type="link"
                      size="small"
                      onClick={() => navigate("/user/budgets")}
                      className="!p-0"
                    >
                      Manage Budgets <RightOutlined />
                    </Button>
                  </div>
                }
                className="rounded-2xl border border-gray-100 shadow-xs h-full"
              >
                {analytics?.budgets?.list?.length === 0 ? (
                  <div className="py-6 text-center">
                    <Empty
                      description="No budgets set for this month"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      size="small"
                      onClick={() => navigate("/user/budgets")}
                      className="mt-3 !bg-blue-600"
                    >
                      Create Category Budget
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {analytics?.budgets?.list?.map((b: any) => (
                      <div
                        key={b.category}
                        className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50 space-y-2"
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-gray-800 flex items-center gap-1.5">
                            <span>{CATEGORY_ICONS[b.category] || "📦"}</span>
                            <span>{b.category}</span>
                          </span>
                          <div className="flex items-center gap-2">
                            {b.isExceeded ? (
                              <Tag color="error" className="!mr-0 font-medium">
                                Exceeded
                              </Tag>
                            ) : b.isWarning ? (
                              <Tag color="warning" className="!mr-0 font-medium">
                                Near Limit
                              </Tag>
                            ) : (
                              <Tag color="success" className="!mr-0 font-medium">
                                On Track
                              </Tag>
                            )}
                            <span className="font-bold text-gray-900">
                              ₹{Number(b.spentAmount).toLocaleString()}{" "}
                              <span className="text-gray-400 font-normal text-xs">
                                / ₹{Number(b.budgetAmount).toLocaleString()}
                              </span>
                            </span>
                          </div>
                        </div>
                        <Progress
                          percent={b.percentageUsed}
                          size="small"
                          status={b.isExceeded ? "exception" : "normal"}
                          strokeColor={
                            b.isExceeded ? "#ef4444" : b.isWarning ? "#f59e0b" : "#10b981"
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            {/* Recent Transactions Table */}
            <Col xs={24} lg={12}>
              <Card
                title={
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">Recent Transactions</span>
                    <Button
                      type="link"
                      size="small"
                      onClick={() => navigate("/user/transactions")}
                      className="!p-0"
                    >
                      View All <RightOutlined />
                    </Button>
                  </div>
                }
                className="rounded-2xl border border-gray-100 shadow-xs h-full"
              >
                {analytics?.recentTransactions?.length === 0 ? (
                  <Empty
                    description="No transactions yet"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ) : (
                  <Table
                    rowKey="_id"
                    columns={recentTxColumns}
                    dataSource={analytics?.recentTransactions}
                    pagination={false}
                    size="small"
                  />
                )}
              </Card>
            </Col>
          </Row>

          {/* Upcoming Recurring Transactions */}
          {analytics?.upcomingRecurring && analytics.upcomingRecurring.length > 0 && (
            <Card
              title={
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-900 flex items-center gap-2">
                    <SyncOutlined className="text-blue-600" />
                    Upcoming Recurring Transactions
                  </span>
                  <Button
                    type="link"
                    size="small"
                    onClick={() => navigate("/user/recurring")}
                    className="!p-0"
                  >
                    Manage Recurring <RightOutlined />
                  </Button>
                </div>
              }
              className="rounded-2xl border border-gray-100 shadow-xs mt-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {analytics.upcomingRecurring.map((rec: any) => (
                  <div
                    key={rec._id}
                    className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50/60"
                  >
                    <div>
                      <div className="font-semibold text-gray-900 text-sm">{rec.category}</div>
                      <div className="text-xs text-gray-500">
                        {rec.frequency} • Next: {rec.nextPaymentDate}
                      </div>
                    </div>
                    <span
                      className={`font-bold text-sm ${
                        rec.type === "income" ? "text-emerald-600" : "text-gray-900"
                      }`}
                    >
                      {rec.type === "income" ? "+" : "-"} ₹{Number(rec.amount).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      <Tour open={tourOpen} onClose={closeTour} steps={tourSteps} />
    </div>
  );
};

export default UserDashboard;
