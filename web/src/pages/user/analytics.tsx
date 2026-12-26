import { useEffect, useState } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  Progress,
  Select,
  Table,
  Empty,
  Spin,
  Tag,
} from "antd";
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  WalletOutlined,
  CalendarOutlined,
  RiseOutlined,
  FallOutlined,
} from "@ant-design/icons";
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

const Analytics = () => {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);

  const fetchAnalytics = async (m = selectedMonth, y = selectedYear) => {
    setLoading(true);
    try {
      const res = await getDashboardAnalytics({ month: m, year: y });
      if (res.data?.status === 1) {
        setData(res.data.payload);
      }
    } catch (err) {
      console.error("Failed to load analytics:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear]);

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

  const categoryColumns = [
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (cat: string) => (
        <span className="font-semibold text-gray-800 flex items-center gap-2">
          <span>{CATEGORY_ICONS[cat] || "📦"}</span>
          <span>{cat}</span>
        </span>
      ),
    },
    {
      title: "Amount Spent",
      dataIndex: "amount",
      key: "amount",
      render: (amt: number) => <span className="font-bold">₹{Number(amt).toLocaleString()}</span>,
    },
    {
      title: "Share of Total",
      dataIndex: "percentage",
      key: "percentage",
      width: 250,
      render: (pct: number) => (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-gray-500 font-medium">
            <span>{pct}%</span>
          </div>
          <Progress
            percent={pct}
            size="small"
            showInfo={false}
            strokeColor={{ "0%": "#3b82f6", "100%": "#6366f1" }}
          />
        </div>
      ),
    },
    {
      title: "Transactions",
      dataIndex: "transactionCount",
      key: "transactionCount",
      align: "center" as const,
      render: (count: number) => <Tag color="blue">{count} tx</Tag>,
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Financial Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Deep dive into your monthly spending patterns, savings rate, and multi-month trends.
          </p>
        </div>

        <div className="flex items-center gap-2.5 bg-white p-1.5 rounded-xl border border-gray-200/80 shadow-xs">
          <CalendarOutlined className="text-gray-400 ml-2" />
          <Select
            value={selectedMonth}
            onChange={(m) => setSelectedMonth(m)}
            options={monthOptions}
            className="w-32"
            variant="borderless"
          />
          <span className="text-gray-300">/</span>
          <Select
            value={selectedYear}
            onChange={(y) => setSelectedYear(y)}
            options={[
              { label: "2024", value: 2024 },
              { label: "2025", value: 2025 },
              { label: "2026", value: 2026 },
              { label: "2027", value: 2027 },
            ]}
            className="w-24"
            variant="borderless"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Spin size="large" tip="Loading analytics..." />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top KPI Summary */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={8}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs">
                <Statistic
                  title={<span className="text-xs uppercase text-gray-400 font-semibold">Income Tracked</span>}
                  value={data?.monthlyIncome || 0}
                  prefix="₹"
                  valueStyle={{ color: "#059669", fontWeight: "bold" }}
                />
                <span className="text-xs text-gray-400 mt-1 block">
                  {data?.monthName} {data?.year}
                </span>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs">
                <Statistic
                  title={<span className="text-xs uppercase text-gray-400 font-semibold">Expenses Tracked</span>}
                  value={data?.monthlyExpenses || 0}
                  prefix="₹"
                  valueStyle={{ color: "#111827", fontWeight: "bold" }}
                />
                <span className="text-xs text-gray-400 mt-1 block">
                  Top: {data?.topCategory !== "None" ? `${data?.topCategory} (₹${data?.topCategoryAmount})` : "None"}
                </span>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card className="rounded-2xl border border-gray-100 shadow-xs">
                <Statistic
                  title={<span className="text-xs uppercase text-gray-400 font-semibold">Savings Rate</span>}
                  value={data?.savingsRate || 0}
                  suffix="%"
                  valueStyle={{
                    color: (data?.savingsRate || 0) >= 20 ? "#2563eb" : "#f59e0b",
                    fontWeight: "bold",
                  }}
                />
                <span className="text-xs text-gray-500 mt-1 block">
                  {(data?.savingsRate || 0) >= 20 ? "🌟 Healthy savings rate" : "💡 Target at least 20%"}
                </span>
              </Card>
            </Col>
          </Row>

          {/* 6-Month Visual Trends Chart */}
          <Card
            title={
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-900">Multi-Month Income vs Expense Comparison</span>
                <span className="text-xs text-gray-400 font-normal">Last 6 Months</span>
              </div>
            }
            className="rounded-2xl border border-gray-100 shadow-xs"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-end gap-4 text-xs font-medium">
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs bg-emerald-500" />
                  <span>Income</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs bg-rose-500" />
                  <span>Expenses</span>
                </div>
              </div>

              <div className="space-y-4">
                {data?.monthlyTrends?.map((trend: any) => {
                  const maxVal = Math.max(
                    ...data.monthlyTrends.map((t: any) =>
                      Math.max(t.income || 0, t.expense || 0)
                    ),
                    1
                  );
                  const incPct = Math.round(((trend.income || 0) / maxVal) * 100);
                  const expPct = Math.round(((trend.expense || 0) / maxVal) * 100);

                  return (
                    <div key={trend.month} className="p-3 rounded-xl bg-gray-50/50 border border-gray-100/60">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-bold text-gray-800 text-sm">{trend.month}</span>
                        <div className="flex items-center gap-4 text-xs font-semibold">
                          <span className="text-emerald-600">+₹{Number(trend.income).toLocaleString()}</span>
                          <span className="text-rose-600">-₹{Number(trend.expense).toLocaleString()}</span>
                          <span className="text-blue-600">Net: ₹{Number(trend.savings).toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                            <span>Income</span>
                            <span>{incPct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${incPct}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                            <span>Expense</span>
                            <span>{expPct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                            <div className="h-full bg-rose-500 rounded-full" style={{ width: `${expPct}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* Category Table */}
          <Card
            title={<span className="font-bold text-gray-900">Spending Breakdown by Category</span>}
            className="rounded-2xl border border-gray-100 shadow-xs"
          >
            {data?.categoryBreakdown?.length === 0 ? (
              <Empty description="No category spending recorded for this month" />
            ) : (
              <Table
                rowKey="category"
                columns={categoryColumns}
                dataSource={data?.categoryBreakdown}
                pagination={false}
              />
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default Analytics;
