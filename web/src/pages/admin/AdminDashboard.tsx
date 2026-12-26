import React, { useEffect, useState } from "react";
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  Tag,
  Button,
  Spin,
  Space,
  Typography,
  Alert,
} from "antd";
import {
  TeamOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  TransactionOutlined,
  RobotOutlined,
  AuditOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
  DatabaseOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { getAdminStats } from "../user/service";

const { Title, Text, Paragraph } = Typography;

interface AdminStatsData {
  users: {
    total: number;
    active: number;
    inactive: number;
    admins: number;
  };
  records: {
    totalTransactions: number;
    totalBudgets: number;
    totalAiInsights: number;
    totalAuditLogs: number;
  };
  recentLogs: Array<{
    _id: string;
    userId: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    status: string;
    createdAt: string;
  }>;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<AdminStatsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const res: any = await getAdminStats();
      if (res?.data?.status === 1) {
        setStats(res.data.payload);
      } else {
        setError(res?.data?.msg || "Failed to load admin statistics");
      }
    } catch (err: any) {
      setError(err?.response?.data?.msg || "Network error loading admin stats");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const getActionColor = (action: string) => {
    if (action.includes("delete")) return "red";
    if (action.includes("create") || action.includes("registered")) return "green";
    if (action.includes("login") || action.includes("auth")) return "blue";
    if (action.includes("admin")) return "purple";
    return "default";
  };

  const columns = [
    {
      title: "Timestamp",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 170,
      render: (val: string) => (
        <span className="text-xs text-gray-500 font-mono">
          {val ? new Date(val).toLocaleString() : "—"}
        </span>
      ),
    },
    {
      title: "Action",
      dataIndex: "action",
      key: "action",
      render: (val: string) => (
        <Tag color={getActionColor(val)} className="font-medium text-xs">
          {val.replace(/_/g, " ")}
        </Tag>
      ),
    },
    {
      title: "Role",
      dataIndex: "actorRole",
      key: "actorRole",
      width: 90,
      render: (val: string) => (
        <Tag color={val === "admin" ? "purple" : "cyan"} className="uppercase text-[10px] font-bold">
          {val}
        </Tag>
      ),
    },
    {
      title: "Entity",
      key: "entity",
      render: (_: any, record: any) => (
        <span className="text-xs text-gray-600">
          <span className="font-semibold">{record.entityType}</span> ({record.entityId?.slice(0, 8)}...)
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 90,
      render: (val: string) => (
        <Tag color={val === "success" ? "success" : "error"} className="capitalize text-xs">
          {val}
        </Tag>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
              <SafetyCertificateOutlined className="text-base" />
            </span>
            <Title level={4} className="!m-0 !font-bold text-gray-900">
              Administrator Overview
            </Title>
            <Tag color="purple" className="font-bold">
              SYSTEM LEVEL
            </Tag>
          </div>
          <Paragraph className="!mb-0 !mt-1 text-xs text-gray-500">
            System health, active user aggregates, and activity monitoring. Financial privacy is strictly enforced: individual transaction histories remain private to each respective user.
          </Paragraph>
        </div>
        <Space orientation="horizontal" size="middle">
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchStats}
            loading={loading}
            className="rounded-lg shadow-xs"
          >
            Refresh
          </Button>
          <Button
            type="primary"
            className="!bg-purple-600 hover:!bg-purple-700 rounded-lg shadow-xs"
            onClick={() => navigate("/admin/users")}
          >
            Manage Users
          </Button>
        </Space>
      </div>

      {error && (
        <Alert
          message="System Error"
          description={error}
          type="error"
          showIcon
          className="rounded-xl shadow-xs"
        />
      )}

      {loading && !stats ? (
        <div className="flex items-center justify-center py-20">
          <Spin size="large" tip="Loading administrative data..." />
        </div>
      ) : (
        <>
          {/* Key Metric Cards */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <Statistic
                    title={<span className="text-xs uppercase font-bold text-gray-500">Total Users</span>}
                    value={stats?.users?.total || 0}
                    valueStyle={{ color: "#1e293b", fontWeight: 700, fontSize: "1.75rem" }}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 text-xl">
                    <TeamOutlined />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500 border-t border-gray-100 pt-2.5">
                  <span className="flex items-center gap-1 text-emerald-600 font-medium">
                    <CheckCircleOutlined /> {stats?.users?.active || 0} active
                  </span>
                  <span className="text-gray-400">
                    {stats?.users?.inactive || 0} inactive
                  </span>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <Statistic
                    title={<span className="text-xs uppercase font-bold text-gray-500">Total Transactions</span>}
                    value={stats?.records?.totalTransactions || 0}
                    valueStyle={{ color: "#1e293b", fontWeight: 700, fontSize: "1.75rem" }}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 text-xl">
                    <TransactionOutlined />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500 border-t border-gray-100 pt-2.5">
                  <span>Across all user accounts</span>
                  <Tag color="green" className="!mr-0">Real-time</Tag>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <Statistic
                    title={<span className="text-xs uppercase font-bold text-gray-500">AI Analyses Generated</span>}
                    value={stats?.records?.totalAiInsights || 0}
                    valueStyle={{ color: "#1e293b", fontWeight: 700, fontSize: "1.75rem" }}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600 text-xl">
                    <RobotOutlined />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500 border-t border-gray-100 pt-2.5">
                  <span>Local Ollama Llama 3</span>
                  <Tag color="purple" className="!mr-0">Offline AI</Tag>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <Statistic
                    title={<span className="text-xs uppercase font-bold text-gray-500">Audit Events</span>}
                    value={stats?.records?.totalAuditLogs || 0}
                    valueStyle={{ color: "#1e293b", fontWeight: 700, fontSize: "1.75rem" }}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 text-xl">
                    <AuditOutlined />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500 border-t border-gray-100 pt-2.5">
                  <span>Security & Activity Trail</span>
                  <Tag color="amber" className="!mr-0">Logged</Tag>
                </div>
              </Card>
            </Col>
          </Row>

          {/* Quick Action Portals */}
          <Row gutter={[16, 16]}>
            <Col xs={24} md={8}>
              <Card
                hoverable
                onClick={() => navigate("/admin/users")}
                className="rounded-2xl border border-gray-200/80 shadow-xs h-full"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600 text-xl">
                    <TeamOutlined />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-gray-900 m-0">User Accounts</h4>
                    <p className="text-xs text-gray-500 mt-1 mb-3">
                      View all registered users, activate/deactivate accounts, and manage role assignments.
                    </p>
                    <span className="text-xs font-semibold text-blue-600 flex items-center gap-1">
                      Manage Users <ArrowRightOutlined />
                    </span>
                  </div>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={8}>
              <Card
                hoverable
                onClick={() => navigate("/admin/audit-logs")}
                className="rounded-2xl border border-gray-200/80 shadow-xs h-full"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 text-xl">
                    <AuditOutlined />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-gray-900 m-0">Audit Logs</h4>
                    <p className="text-xs text-gray-500 mt-1 mb-3">
                      Review platform-wide system events, authentication traces, and administrative actions.
                    </p>
                    <span className="text-xs font-semibold text-amber-600 flex items-center gap-1">
                      Inspect Logs <ArrowRightOutlined />
                    </span>
                  </div>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={8}>
              <Card
                hoverable
                onClick={() => navigate("/admin/system")}
                className="rounded-2xl border border-gray-200/80 shadow-xs h-full"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-600 text-xl">
                    <DatabaseOutlined />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-gray-900 m-0">System Health</h4>
                    <p className="text-xs text-gray-500 mt-1 mb-3">
                      Check MongoDB connectivity, collection metrics, and local Ollama model diagnostics.
                    </p>
                    <span className="text-xs font-semibold text-purple-600 flex items-center gap-1">
                      System Diagnostics <ArrowRightOutlined />
                    </span>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>

          {/* Recent Activity Log Stream */}
          <Card
            title={
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-900 text-base">Recent Platform Activity</span>
                <Button
                  type="link"
                  size="small"
                  onClick={() => navigate("/admin/audit-logs")}
                  className="font-semibold"
                >
                  View All Logs &rarr;
                </Button>
              </div>
            }
            className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden"
          >
            <Table
              dataSource={stats?.recentLogs || []}
              columns={columns}
              rowKey="_id"
              pagination={false}
              size="middle"
              scroll={{ x: 600 }}
              locale={{ emptyText: "No recent activity recorded." }}
            />
          </Card>
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
