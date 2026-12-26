import React, { useEffect, useState, useCallback } from "react";
import {
  Card,
  Tabs,
  Table,
  Tag,
  Select,
  Input,
  Button,
  Progress,
  Typography,
  Space,
  message,
} from "antd";
import {
  DatabaseOutlined,
  ReloadOutlined,
  SearchOutlined,
  RobotOutlined,
  TransactionOutlined,
  PieChartOutlined,
  AimOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import {
  getAdminAIUsage,
  getAdminBudgets,
  getAdminGoals,
  getAdminTransactions,
} from "../user/service";

const { Title, Paragraph } = Typography;

const renderStatusTag = (status: string) => {
  if (status === "removed") return <Tag color="red">removed</Tag>;
  if (status === "completed") return <Tag color="green">completed</Tag>;
  return <Tag color="blue">{status || "active"}</Tag>;
};

const PlatformRecords: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("transactions");
  const [loading, setLoading] = useState(false);

  // Transactions state
  const [txList, setTxList] = useState<any[]>([]);
  const [txTotal, setTxTotal] = useState(0);
  const [txPage, setTxPage] = useState(1);
  const [txStatus, setTxStatus] = useState("all");
  const [txType, setTxType] = useState("all");
  const [txSearch, setTxSearch] = useState("");

  // Budgets state
  const [budgetList, setBudgetList] = useState<any[]>([]);
  const [budgetTotal, setBudgetTotal] = useState(0);
  const [budgetPage, setBudgetPage] = useState(1);
  const [budgetStatus, setBudgetStatus] = useState("all");

  // Goals state
  const [goalList, setGoalList] = useState<any[]>([]);
  const [goalTotal, setGoalTotal] = useState(0);
  const [goalPage, setGoalPage] = useState(1);
  const [goalStatus, setGoalStatus] = useState("all");

  // AI Usage state
  const [aiList, setAiList] = useState<any[]>([]);
  const [aiTopUsers, setAiTopUsers] = useState<any[]>([]);
  const [aiTotal, setAiTotal] = useState(0);
  const [aiPage, setAiPage] = useState(1);

  const fetchTabData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "transactions") {
        const res: any = await getAdminTransactions({
          page: txPage,
          pageSize: 15,
          status: txStatus,
          type: txType,
          search: txSearch,
        });
        if (res?.data?.status === 1) {
          setTxList(res.data.payload.list || []);
          setTxTotal(res.data.payload.total || 0);
        }
      } else if (activeTab === "budgets") {
        const res: any = await getAdminBudgets({
          page: budgetPage,
          pageSize: 15,
          status: budgetStatus,
        });
        if (res?.data?.status === 1) {
          setBudgetList(res.data.payload.list || []);
          setBudgetTotal(res.data.payload.total || 0);
        }
      } else if (activeTab === "goals") {
        const res: any = await getAdminGoals({
          page: goalPage,
          pageSize: 15,
          status: goalStatus,
        });
        if (res?.data?.status === 1) {
          setGoalList(res.data.payload.list || []);
          setGoalTotal(res.data.payload.total || 0);
        }
      } else if (activeTab === "ai") {
        const res: any = await getAdminAIUsage({ page: aiPage, pageSize: 15 });
        if (res?.data?.status === 1) {
          setAiList(res.data.payload.list || []);
          setAiTopUsers(res.data.payload.topUsers || []);
          setAiTotal(res.data.payload.total || 0);
        }
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to load platform records");
    } finally {
      setLoading(false);
    }
  }, [activeTab, txPage, txStatus, txType, txSearch, budgetPage, budgetStatus, goalPage, goalStatus, aiPage]);

  useEffect(() => {
    fetchTabData();
  }, [fetchTabData]);

  const userCol = {
    title: "User",
    key: "user",
    render: (_: any, r: any) => (
      <div>
        <Button
          type="link"
          size="small"
          className="!p-0 font-semibold"
          onClick={() => navigate(`/admin/users/${r.userId}`)}
        >
          {r.userName}
        </Button>
        <div className="text-[11px] text-gray-400 font-mono">{r.userEmail}</div>
      </div>
    ),
  };

  const txColumns = [
    userCol,
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 120,
      render: (d: string) => <span className="font-mono text-xs">{d}</span>,
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      width: 90,
      render: (t: string) => <Tag color={t === "income" ? "green" : "purple"}>{t}</Tag>,
    },
    { title: "Category", dataIndex: "category", key: "category" },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (d: string) => <span className="text-xs text-gray-500">{d || "—"}</span>,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      render: (amt: number, r: any) => (
        <span className={`font-bold ${r.type === "income" ? "text-emerald-600" : "text-gray-900"}`}>
          {r.type === "income" ? "+" : "-"} ₹{Number(amt).toLocaleString()}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: renderStatusTag,
    },
  ];

  const budgetColumns = [
    userCol,
    { title: "Category", dataIndex: "category", key: "category" },
    {
      title: "Period",
      key: "period",
      render: (_: any, r: any) => <span>{r.month}/{r.year}</span>,
    },
    {
      title: "Monthly Limit",
      dataIndex: "budgetAmount",
      key: "budgetAmount",
      align: "right" as const,
      render: (amt: number) => <span className="font-bold">₹{Number(amt).toLocaleString()}</span>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: renderStatusTag,
    },
  ];

  const goalColumns = [
    userCol,
    { title: "Goal Title", dataIndex: "title", key: "title", render: (t: string) => <strong>{t}</strong> },
    {
      title: "Saved / Target",
      key: "amounts",
      render: (_: any, r: any) => (
        <span className="text-xs">
          ₹{Number(r.currentAmount).toLocaleString()} / ₹{Number(r.targetAmount).toLocaleString()}
        </span>
      ),
    },
    {
      title: "Progress",
      dataIndex: "percentage",
      key: "percentage",
      width: 160,
      render: (pct: number) => <Progress percent={pct} size="small" />,
    },
    { title: "Target Date", dataIndex: "targetDate", key: "targetDate", width: 120 },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: renderStatusTag,
    },
  ];

  const aiColumns = [
    userCol,
    {
      title: "Period",
      key: "period",
      width: 100,
      render: (_: any, r: any) => <span>{r.month}/{r.year}</span>,
    },
    {
      title: "AI Provider",
      dataIndex: "aiProvider",
      key: "aiProvider",
      render: (p: string) => <Tag color="purple">{p}</Tag>,
    },
    {
      title: "Summary",
      dataIndex: "summary",
      key: "summary",
      render: (s: string) => <span className="text-xs text-gray-600">{s || "—"}</span>,
    },
    {
      title: "Generated At",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 170,
      render: (d: string) => <span className="text-xs font-mono">{d ? new Date(d).toLocaleString() : "—"}</span>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: renderStatusTag,
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <DatabaseOutlined />
            </span>
            <Title level={4} className="!m-0 !font-bold text-gray-900">
              Platform Records &amp; AI Usage
            </Title>
          </div>
          <Paragraph className="!mb-0 !mt-1 text-xs text-gray-500">
            Inspect all user transactions, budgets, savings goals, and AI Insights usage across the platform (including soft-removed records with status &quot;removed&quot;).
          </Paragraph>
        </div>
        <Button icon={<ReloadOutlined />} onClick={fetchTabData} loading={loading}>
          Refresh
        </Button>
      </div>

      <Card className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: "transactions",
              label: (
                <span>
                  <TransactionOutlined className="mr-1.5" />
                  Transactions ({txTotal})
                </span>
              ),
              children: (
                <div className="space-y-4">
                  <Space wrap>
                    <Input
                      placeholder="Search category or description..."
                      prefix={<SearchOutlined />}
                      value={txSearch}
                      onChange={(e) => {
                        setTxSearch(e.target.value);
                        setTxPage(1);
                      }}
                      allowClear
                      className="w-60"
                    />
                    <Select
                      value={txType}
                      onChange={(v) => {
                        setTxType(v);
                        setTxPage(1);
                      }}
                      className="w-32"
                      options={[
                        { label: "All Types", value: "all" },
                        { label: "Income", value: "income" },
                        { label: "Expense", value: "expense" },
                      ]}
                    />
                    <Select
                      value={txStatus}
                      onChange={(v) => {
                        setTxStatus(v);
                        setTxPage(1);
                      }}
                      className="w-36"
                      options={[
                        { label: "All Status", value: "all" },
                        { label: "Active Only", value: "active" },
                        { label: "Removed Only", value: "removed" },
                      ]}
                    />
                  </Space>
                  <Table
                    dataSource={txList}
                    columns={txColumns}
                    rowKey="_id"
                    loading={loading}
                    pagination={{
                      current: txPage,
                      pageSize: 15,
                      total: txTotal,
                      onChange: setTxPage,
                    }}
                    scroll={{ x: 750 }}
                  />
                </div>
              ),
            },
            {
              key: "budgets",
              label: (
                <span>
                  <PieChartOutlined className="mr-1.5" />
                  Budgets ({budgetTotal})
                </span>
              ),
              children: (
                <div className="space-y-4">
                  <Select
                    value={budgetStatus}
                    onChange={(v) => {
                      setBudgetStatus(v);
                      setBudgetPage(1);
                    }}
                    className="w-40"
                    options={[
                      { label: "All Status", value: "all" },
                      { label: "Active Only", value: "active" },
                      { label: "Removed Only", value: "removed" },
                    ]}
                  />
                  <Table
                    dataSource={budgetList}
                    columns={budgetColumns}
                    rowKey="_id"
                    loading={loading}
                    pagination={{
                      current: budgetPage,
                      pageSize: 15,
                      total: budgetTotal,
                      onChange: setBudgetPage,
                    }}
                    scroll={{ x: 650 }}
                  />
                </div>
              ),
            },
            {
              key: "goals",
              label: (
                <span>
                  <AimOutlined className="mr-1.5" />
                  Savings Goals ({goalTotal})
                </span>
              ),
              children: (
                <div className="space-y-4">
                  <Select
                    value={goalStatus}
                    onChange={(v) => {
                      setGoalStatus(v);
                      setGoalPage(1);
                    }}
                    className="w-40"
                    options={[
                      { label: "All Status", value: "all" },
                      { label: "Active Only", value: "active" },
                      { label: "Completed", value: "completed" },
                      { label: "Removed Only", value: "removed" },
                    ]}
                  />
                  <Table
                    dataSource={goalList}
                    columns={goalColumns}
                    rowKey="_id"
                    loading={loading}
                    pagination={{
                      current: goalPage,
                      pageSize: 15,
                      total: goalTotal,
                      onChange: setGoalPage,
                    }}
                    scroll={{ x: 700 }}
                  />
                </div>
              ),
            },
            {
              key: "ai",
              label: (
                <span>
                  <RobotOutlined className="mr-1.5" />
                  AI Insights Usage ({aiTotal})
                </span>
              ),
              children: (
                <div className="space-y-6">
                  {aiTopUsers.length > 0 && (
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/70">
                      <h4 className="text-xs font-bold uppercase text-gray-500 mb-3">
                        Users Using AI Insights (Most Active First)
                      </h4>
                      <div className="flex flex-wrap gap-3">
                        {aiTopUsers.map((u) => (
                          <div
                            key={u.userId}
                            onClick={() => navigate(`/admin/users/${u.userId}`)}
                            className="cursor-pointer bg-white px-3.5 py-2 rounded-xl border border-gray-200 hover:border-blue-400 transition"
                          >
                            <div className="text-xs font-bold text-gray-900">{u.userName}</div>
                            <div className="text-[11px] text-gray-400 font-mono">{u.userEmail}</div>
                            <Tag color="purple" className="mt-1 text-[10px]">
                              {u.analysisCount} AI {u.analysisCount === 1 ? "run" : "runs"}
                            </Tag>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <Table
                    dataSource={aiList}
                    columns={aiColumns}
                    rowKey="_id"
                    loading={loading}
                    pagination={{
                      current: aiPage,
                      pageSize: 15,
                      total: aiTotal,
                      onChange: setAiPage,
                    }}
                    scroll={{ x: 750 }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};

export default PlatformRecords;
