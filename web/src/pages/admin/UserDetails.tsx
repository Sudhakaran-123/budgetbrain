import React, { useEffect, useState, useCallback } from "react";
import {
  Card,
  Row,
  Col,
  Tag,
  Button,
  Table,
  Descriptions,
  Avatar,
  Spin,
  Alert,
  Statistic,
  Switch,
  Popconfirm,
  message,
  Space,
  Select,
  Tabs,
} from "antd";
import {
  ArrowLeftOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
  ReloadOutlined,
  WalletOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import { useNavigate, useParams } from "react-router-dom";
import { getAdminUserDetails, updateAdminUser } from "../user/service";
import { useAuth } from "../../context/AuthContext";

const UserDetails: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user: currentAdmin } = useAuth();

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchDetails = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const res: any = await getAdminUserDetails(userId, selectedMonth, selectedYear);
      if (res?.data?.status === 1) {
        setData(res.data.payload);
      } else {
        setError(res?.data?.msg || "Failed to load user details");
      }
    } catch (err: any) {
      setError(err?.response?.data?.msg || "Error loading user details");
    } finally {
      setLoading(false);
    }
  }, [userId, selectedMonth, selectedYear]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleToggleStatus = async (checked: boolean) => {
    if (!data?.user?._id) return;
    try {
      const res: any = await updateAdminUser({
        userId: data.user._id,
        isActive: checked,
      });
      if (res?.data?.status === 1) {
        message.success(`Account ${checked ? "activated" : "deactivated"}`);
        fetchDetails();
      } else {
        message.error(res?.data?.msg || "Failed to update status");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error updating status");
    }
  };

  const salaryColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 130,
      render: (val: string) => <span className="font-mono text-xs">{val}</span>,
    },
    {
      title: "Category / Source",
      dataIndex: "category",
      key: "category",
      render: (cat: string) => <Tag color="green">{cat}</Tag>,
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (d: string) => <span className="text-xs text-gray-600">{d || "—"}</span>,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      render: (amt: number) => (
        <span className="font-bold text-emerald-600">+ ₹{Number(amt).toLocaleString()}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (s: string) => <Tag color={s === "removed" ? "red" : "green"}>{s || "active"}</Tag>,
    },
  ];

  const expenseColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 130,
      render: (val: string) => <span className="font-mono text-xs">{val}</span>,
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (cat: string) => <Tag color="blue">{cat}</Tag>,
    },
    {
      title: "Method",
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      width: 100,
      render: (m: string) => <Tag>{m || "UPI"}</Tag>,
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (d: string) => <span className="text-xs text-gray-600">{d || "—"}</span>,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      render: (amt: number) => (
        <span className="font-bold text-rose-600">- ₹{Number(amt).toLocaleString()}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (s: string) => <Tag color={s === "removed" ? "red" : "blue"}>{s || "active"}</Tag>,
    },
  ];

  const activityColumns = [
    {
      title: "Timestamp",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 180,
      render: (val: string) => (
        <span className="text-xs font-mono text-gray-500">
          {val ? new Date(val).toLocaleString() : "—"}
        </span>
      ),
    },
    {
      title: "Action Performed",
      dataIndex: "action",
      key: "action",
      render: (action: string) => (
        <Tag color="blue" className="font-medium text-xs">
          {String(action || "").replace(/_/g, " ")}
        </Tag>
      ),
    },
    {
      title: "Module / Entity",
      key: "entity",
      render: (_: any, r: any) => (
        <span className="text-xs text-gray-700 capitalize">
          {r.entityType} {r.entityId ? `(${String(r.entityId).slice(0, 10)})` : ""}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (s: string) => (
        <Tag color={s === "success" ? "success" : "error"} className="capitalize text-xs">
          {s}
        </Tag>
      ),
    },
  ];

  const targetUser = data?.user;
  const fin = data?.financialSummary || {};
  const isSelf = targetUser?._id === currentAdmin?._id;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate("/admin/users")}
            className="rounded-lg"
          >
            Back to Users
          </Button>
          <div>
            <h2 className="text-lg font-bold text-gray-900 m-0">
              Individual User Details &amp; Financial Summary
            </h2>
            <p className="text-xs text-gray-500 m-0">
              Strictly isolated view for this selected user only (audited admin access).
            </p>
          </div>
        </div>
        <Space wrap>
          <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-2 py-1">
            <CalendarOutlined className="text-gray-400" />
            <Select
              value={selectedMonth}
              onChange={setSelectedMonth}
              variant="borderless"
              className="w-28"
              options={[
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
              ]}
            />
            <Select
              value={selectedYear}
              onChange={setSelectedYear}
              variant="borderless"
              className="w-20"
              options={[
                { label: "2024", value: 2024 },
                { label: "2025", value: 2025 },
                { label: "2026", value: 2026 },
                { label: "2027", value: 2027 },
              ]}
            />
          </div>
          <Button icon={<ReloadOutlined />} onClick={fetchDetails} loading={loading}>
            Refresh
          </Button>
        </Space>
      </div>

      {error && <Alert type="error" message={error} showIcon className="rounded-xl" />}

      {loading && !data ? (
        <div className="py-20 flex justify-center">
          <Spin size="large" tip="Loading user details..." />
        </div>
      ) : targetUser ? (
        <>
          {/* Profile Summary Card */}
          <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <Avatar
                  size={64}
                  className="!bg-gradient-to-tr !from-[#172554] !to-[#2563EB] !text-white !text-2xl !font-bold"
                >
                  {(targetUser.fullName || targetUser.email || "U")[0].toUpperCase()}
                </Avatar>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-bold text-gray-900 m-0">{targetUser.fullName}</h3>
                    <Tag color={targetUser.role === "admin" ? "purple" : "blue"} className="uppercase font-bold">
                      {targetUser.role === "admin" ? (
                        <span className="flex items-center gap-1">
                          <SafetyCertificateOutlined /> ADMIN
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <UserOutlined /> USER
                        </span>
                      )}
                    </Tag>
                    <Tag color={targetUser.isActive ? "success" : "default"}>
                      {targetUser.isActive ? "Active" : "Disabled"}
                    </Tag>
                  </div>
                  <p className="text-sm text-gray-500 font-mono m-0">{targetUser.email}</p>
                </div>
              </div>

              <Space>
                <span className="text-xs font-medium text-gray-500">Account Active:</span>
                <Popconfirm
                  title={targetUser.isActive ? "Deactivate this account?" : "Activate this account?"}
                  onConfirm={() => handleToggleStatus(!targetUser.isActive)}
                  disabled={isSelf}
                >
                  <Switch checked={targetUser.isActive} disabled={isSelf} />
                </Popconfirm>
              </Space>
            </div>

            <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 3 }}>
              <Descriptions.Item label="User ID">{targetUser._id}</Descriptions.Item>
              <Descriptions.Item label="Currency">{targetUser.currency || "INR"}</Descriptions.Item>
              <Descriptions.Item label="Registered">
                {targetUser.createdAt ? new Date(targetUser.createdAt).toLocaleString() : "—"}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* Monthly Financial Summary KPIs for Selected User */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
                <Statistic
                  title={<span className="text-xs font-semibold text-gray-500 uppercase">Monthly Salary</span>}
                  value={fin.monthlySalary || 0}
                  prefix={<ArrowUpOutlined className="text-emerald-600" />}
                  formatter={(v) => `₹${Number(v).toLocaleString()}`}
                  valueStyle={{ color: "#059669", fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
                <Statistic
                  title={<span className="text-xs font-semibold text-gray-500 uppercase">Total Expenses</span>}
                  value={fin.totalExpenses || 0}
                  prefix={<ArrowDownOutlined className="text-rose-600" />}
                  formatter={(v) => `₹${Number(v).toLocaleString()}`}
                  valueStyle={{ color: "#e11d48", fontWeight: 700 }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
                <Statistic
                  title={<span className="text-xs font-semibold text-gray-500 uppercase">Remaining Balance / Savings</span>}
                  value={fin.remainingBalance || 0}
                  prefix={<WalletOutlined className="text-[#2563EB]" />}
                  formatter={(v) => `₹${Number(v).toLocaleString()}`}
                  valueStyle={{
                    color: (fin.remainingBalance || 0) >= 0 ? "#2563EB" : "#e11d48",
                    fontWeight: 700,
                  }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
                <Statistic
                  title={<span className="text-xs font-semibold text-gray-500 uppercase">Expense Percentage</span>}
                  value={fin.expensePercentage || 0}
                  suffix="%"
                  valueStyle={{
                    color: (fin.expensePercentage || 0) > 80 ? "#d97706" : "#1E293B",
                    fontWeight: 700,
                  }}
                />
              </Card>
            </Col>
          </Row>

          {/* User Records Tabs */}
          <Card className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
            <Tabs
              items={[
                {
                  key: "salaries",
                  label: `Monthly Salary Records (${data?.salaryRecords?.length || 0})`,
                  children: (
                    <Table
                      dataSource={data?.salaryRecords || []}
                      columns={salaryColumns}
                      rowKey="_id"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 600 }}
                      locale={{ emptyText: "No salary/income records for this user." }}
                    />
                  ),
                },
                {
                  key: "expenses",
                  label: `Expense History (${data?.expenseHistory?.length || 0})`,
                  children: (
                    <Table
                      dataSource={data?.expenseHistory || []}
                      columns={expenseColumns}
                      rowKey="_id"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 650 }}
                      locale={{ emptyText: "No expenses recorded for this user." }}
                    />
                  ),
                },
                {
                  key: "budgets",
                  label: `Budgets (${data?.budgets?.length || 0})`,
                  children: (
                    <Table
                      dataSource={data?.budgets || []}
                      columns={[
                        { title: "Category", dataIndex: "category", key: "category" },
                        { title: "Period", key: "period", render: (_: any, r: any) => `${r.month}/${r.year}` },
                        { title: "Limit", dataIndex: "budgetAmount", key: "budgetAmount", render: (a: number) => `₹${Number(a).toLocaleString()}` },
                        { title: "Status", dataIndex: "status", key: "status", render: (s: string) => <Tag color={s === "removed" ? "red" : "blue"}>{s || "active"}</Tag> },
                      ]}
                      rowKey="_id"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 500 }}
                      locale={{ emptyText: "No budgets created by this user." }}
                    />
                  ),
                },
                {
                  key: "goals",
                  label: `Savings Goals (${data?.goals?.length || 0})`,
                  children: (
                    <Table
                      dataSource={data?.goals || []}
                      columns={[
                        { title: "Title", dataIndex: "title", key: "title" },
                        { title: "Saved / Target", key: "amt", render: (_: any, r: any) => `₹${Number(r.currentAmount).toLocaleString()} / ₹${Number(r.targetAmount).toLocaleString()}` },
                        { title: "Target Date", dataIndex: "targetDate", key: "targetDate" },
                        { title: "Status", dataIndex: "status", key: "status", render: (s: string) => <Tag color={s === "removed" ? "red" : s === "completed" ? "green" : "blue"}>{s || "active"}</Tag> },
                      ]}
                      rowKey="_id"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 550 }}
                      locale={{ emptyText: "No savings goals created by this user." }}
                    />
                  ),
                },
                {
                  key: "ai",
                  label: `AI Insights (${data?.aiInsights?.length || 0})`,
                  children: (
                    <Table
                      dataSource={data?.aiInsights || []}
                      columns={[
                        { title: "Period", key: "period", render: (_: any, r: any) => `${r.month}/${r.year}` },
                        { title: "Provider", dataIndex: "aiProvider", key: "aiProvider", render: (p: string) => <Tag color="purple">{p}</Tag> },
                        { title: "Summary", dataIndex: "summary", key: "summary" },
                        { title: "Status", dataIndex: "status", key: "status", render: (s: string) => <Tag color={s === "removed" ? "red" : "green"}>{s || "active"}</Tag> },
                      ]}
                      rowKey="_id"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 600 }}
                      locale={{ emptyText: "This user has not generated AI insights yet." }}
                    />
                  ),
                },
                {
                  key: "activity",
                  label: `Audit Activity (${data?.recentActivity?.length || 0})`,
                  children: (
                    <Table
                      dataSource={data?.recentActivity || []}
                      columns={activityColumns}
                      rowKey="_id"
                      pagination={{ pageSize: 10 }}
                      scroll={{ x: 600 }}
                      locale={{ emptyText: "No recorded activity for this user yet." }}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </>
      ) : null}
    </div>
  );
};

export default UserDetails;
