import { useEffect, useState } from "react";
import {
  Card,
  Button,
  Drawer,
  Form,
  InputNumber,
  Select,
  Table,
  Tag,
  Space,
  Progress,
  Row,
  Col,
  Popconfirm,
  message,
  Empty,
  Spin,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
} from "@ant-design/icons";
import { deleteBudget, getBudgetsList, saveBudget } from "./service";

const CATEGORY_ICONS: Record<string, string> = {
  Food: "🍔",
  Transport: "🚌",
  Shopping: "🛍️",
  Bills: "💡",
  Entertainment: "🎮",
  Education: "📚",
  Health: "🏥",
  Other: "📦",
};

const CATEGORIES = [
  { label: "🍔 Food", value: "Food" },
  { label: "🚌 Transport", value: "Transport" },
  { label: "🛍️ Shopping", value: "Shopping" },
  { label: "💡 Bills", value: "Bills" },
  { label: "🎮 Entertainment", value: "Entertainment" },
  { label: "📚 Education", value: "Education" },
  { label: "🏥 Health", value: "Health" },
  { label: "📦 Other", value: "Other" },
];

const Budgets = () => {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [budgets, setBudgets] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    totalBudget: 0,
    totalSpent: 0,
    totalRemaining: 0,
    overallPercentage: 0,
  });
  const [editingRecord, setEditingRecord] = useState<any>(null);

  const fetchBudgets = async (m = selectedMonth, y = selectedYear) => {
    setLoading(true);
    try {
      const response = await getBudgetsList({ month: m, year: y });
      if (response?.data?.status === 1) {
        setBudgets(response.data.payload.list || []);
        if (response.data.payload.summary) {
          setSummary(response.data.payload.summary);
        }
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Failed to load budgets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBudgets(selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear]);

  const showDrawer = (record: any = null) => {
    if (record) {
      setEditingRecord(record);
      form.setFieldsValue({
        category: record.category,
        budgetAmount: record.budgetAmount,
        month: record.month,
        year: record.year,
      });
    } else {
      setEditingRecord(null);
      form.resetFields();
      form.setFieldsValue({
        month: selectedMonth,
        year: selectedYear,
      });
    }
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    form.resetFields();
    setEditingRecord(null);
    setDrawerOpen(false);
  };

  const handleSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      const payload = {
        _id: editingRecord?._id || "new",
        category: values.category,
        budgetAmount: Number(values.budgetAmount),
        month: Number(values.month),
        year: Number(values.year),
      };

      const response = await saveBudget(payload);
      if (response?.data?.status === 1) {
        message.success(
          editingRecord ? "Budget updated successfully" : "Monthly budget created successfully"
        );
        closeDrawer();
        fetchBudgets();
      } else {
        message.error(response?.data?.msg || "Failed to save budget");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "An error occurred while saving budget");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (recordId: string) => {
    try {
      const response = await deleteBudget({ _id: recordId });
      if (response?.data?.status === 1) {
        message.success("Budget deleted successfully");
        fetchBudgets();
      } else {
        message.error(response?.data?.msg || "Failed to delete budget");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Could not delete budget");
    }
  };

  const columns = [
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
      title: "Budget Limit",
      dataIndex: "budgetAmount",
      key: "budgetAmount",
      render: (val: number) => <span className="font-medium">₹{Number(val).toLocaleString()}</span>,
    },
    {
      title: "Spent Amount",
      dataIndex: "spentAmount",
      key: "spentAmount",
      render: (val: number, record: any) => (
        <span
          className={`font-semibold ${
            record.isExceeded ? "text-rose-600" : "text-gray-900"
          }`}
        >
          ₹{Number(val).toLocaleString()}
        </span>
      ),
    },
    {
      title: "Remaining",
      dataIndex: "remainingAmount",
      key: "remainingAmount",
      render: (val: number, record: any) => (
        <span
          className={`font-semibold ${
            record.isExceeded ? "text-rose-500" : "text-emerald-600"
          }`}
        >
          {record.isExceeded ? "Exceeded" : `₹${Number(val).toLocaleString()}`}
        </span>
      ),
    },
    {
      title: "Usage %",
      dataIndex: "percentageUsed",
      key: "percentageUsed",
      width: 200,
      render: (pct: number, record: any) => (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-gray-500 font-medium">
            <span>{pct}%</span>
            <span>
              {record.isExceeded ? "100%+" : `${Math.round(100 - pct)}% left`}
            </span>
          </div>
          <Progress
            percent={pct}
            size="small"
            status={record.isExceeded ? "exception" : "normal"}
            strokeColor={
              record.isExceeded ? "#ef4444" : record.isWarning ? "#f59e0b" : "#10b981"
            }
          />
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      render: (_: any, record: any) => {
        if (record.isExceeded) {
          return (
            <Tag color="error" icon={<CloseCircleOutlined />} className="!rounded-md font-medium">
              Over Limit
            </Tag>
          );
        }
        if (record.isWarning) {
          return (
            <Tag color="warning" icon={<WarningOutlined />} className="!rounded-md font-medium">
              Warning (80%+)
            </Tag>
          );
        }
        return (
          <Tag color="success" icon={<CheckCircleOutlined />} className="!rounded-md font-medium">
            On Track
          </Tag>
        );
      },
    },
    {
      title: "Action",
      key: "action",
      width: 90,
      render: (_: any, record: any) => (
        <Space size="small">
          <Button
            type="text"
            icon={<EditOutlined className="text-blue-600" />}
            size="small"
            onClick={() => showDrawer(record)}
          />
          <Popconfirm
            title="Delete category budget?"
            description="Are you sure you want to delete this budget?"
            onConfirm={() => handleDelete(record._id)}
            okButtonProps={{ danger: true }}
            okText="Delete"
            cancelText="Cancel"
          >
            <Button type="text" danger icon={<DeleteOutlined />} size="small" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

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

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Category Budgets</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Set planned spending limits by category and get warned before you overspend.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-gray-200/80 shadow-xs">
            <CalendarOutlined className="text-gray-400" />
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

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => showDrawer()}
            className="!bg-blue-600 hover:!bg-blue-700 !h-10 !px-5 !rounded-lg !font-semibold shadow-md shadow-blue-500/20"
          >
            Add Budget
          </Button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={6}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Total Budget Limit
            </span>
            <div className="text-xl font-bold text-gray-900 mt-1">
              ₹{(summary.totalBudget || 0).toLocaleString()}
            </div>
          </div>
        </Col>
        <Col xs={24} sm={6}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Total Spent
            </span>
            <div className="text-xl font-bold text-rose-600 mt-1">
              ₹{(summary.totalSpent || 0).toLocaleString()}
            </div>
          </div>
        </Col>
        <Col xs={24} sm={6}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Remaining Budget
            </span>
            <div className="text-xl font-bold text-emerald-600 mt-1">
              ₹{(summary.totalRemaining || 0).toLocaleString()}
            </div>
          </div>
        </Col>
        <Col xs={24} sm={6}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Overall Utilization
            </span>
            <div className="text-xl font-bold text-blue-600 mt-1">
              {summary.overallPercentage || 0}%
            </div>
          </div>
        </Col>
      </Row>

      {/* Visual Budget Cards Grid */}
      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Spin size="large" tip="Loading budgets..." />
        </div>
      ) : budgets.length === 0 ? (
        <Card className="rounded-2xl border border-gray-100 shadow-xs py-10 text-center">
          <Empty
            description={
              <div>
                <p className="text-gray-600 font-medium text-base">No budgets set for this month</p>
                <p className="text-gray-400 text-xs mt-1">
                  Create planned spending limits for Food, Transport, Bills, etc.
                </p>
              </div>
            }
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => showDrawer()}
            className="mt-4 !bg-blue-600"
          >
            Create Category Budget
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          <Row gutter={[16, 16]}>
            {budgets.map((b) => (
              <Col xs={24} sm={12} lg={6} key={b._id}>
                <Card
                  className={`rounded-2xl border shadow-xs transition hover:shadow-md ${
                    b.isExceeded
                      ? "border-rose-200 bg-rose-50/20"
                      : b.isWarning
                      ? "border-amber-200 bg-amber-50/20"
                      : "border-gray-100 bg-white"
                  }`}
                  styles={{ body: { padding: "20px" } }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{CATEGORY_ICONS[b.category] || "📦"}</span>
                      <div>
                        <h4 className="font-bold text-gray-900 leading-tight">{b.category}</h4>
                        <span className="text-[11px] text-gray-400 font-medium">Monthly Target</span>
                      </div>
                    </div>
                    <Space size="small">
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => showDrawer(b)}
                      />
                      <Popconfirm
                        title="Delete budget?"
                        onConfirm={() => handleDelete(b._id)}
                        okButtonProps={{ danger: true }}
                      >
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Space>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <div>
                      <span className="text-xl font-bold text-gray-900">
                        ₹{Number(b.spentAmount).toLocaleString()}
                      </span>
                      <span className="text-xs text-gray-400">
                        {" "}
                        / ₹{Number(b.budgetAmount).toLocaleString()}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-gray-600">{b.percentageUsed}%</span>
                  </div>

                  <div className="mt-2">
                    <Progress
                      percent={b.percentageUsed}
                      showInfo={false}
                      size="small"
                      status={b.isExceeded ? "exception" : "normal"}
                      strokeColor={
                        b.isExceeded ? "#ef4444" : b.isWarning ? "#f59e0b" : "#10b981"
                      }
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-gray-500">
                      {b.isExceeded ? (
                        <span className="text-rose-600 font-semibold">Exceeded by ₹{(b.spentAmount - b.budgetAmount).toLocaleString()}</span>
                      ) : (
                        <span>₹{Number(b.remainingAmount).toLocaleString()} remaining</span>
                      )}
                    </span>
                    {b.isExceeded ? (
                      <Tag color="error" className="!mr-0 font-medium text-[10px]">
                        Over Limit
                      </Tag>
                    ) : b.isWarning ? (
                      <Tag color="warning" className="!mr-0 font-medium text-[10px]">
                        Warning
                      </Tag>
                    ) : (
                      <Tag color="success" className="!mr-0 font-medium text-[10px]">
                        Healthy
                      </Tag>
                    )}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>

          {/* Full Table View */}
          <Card
            title={<span className="font-bold text-gray-900">Budget Details Table</span>}
            className="rounded-2xl border border-gray-100 shadow-xs"
          >
            <Table
              rowKey="_id"
              columns={columns}
              dataSource={budgets}
              pagination={false}
            />
          </Card>
        </div>
      )}

      {/* Add / Edit Budget Drawer */}
      <Drawer
        title={editingRecord ? "Edit Category Budget" : "Create Monthly Budget"}
        open={drawerOpen}
        onClose={closeDrawer}
        width={420}
        destroyOnClose
        footer={
          <div className="flex justify-end gap-2.5 py-2">
            <Button onClick={closeDrawer}>Cancel</Button>
            <Button
              type="primary"
              loading={submitting}
              onClick={() => form.submit()}
              className="!bg-blue-600 hover:!bg-blue-700 !font-medium"
            >
              {editingRecord ? "Update Budget" : "Create Budget"}
            </Button>
          </div>
        }
      >
        <Form
          form={form}
          layout="vertical"
          size="large"
          requiredMark={false}
          onFinish={handleSubmit}
        >
          {/* Category */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Category</span>}
            name="category"
            rules={[{ required: true, message: "Please select a category" }]}
          >
            <Select placeholder="Select category" options={CATEGORIES} className="!rounded-lg" />
          </Form.Item>

          {/* Budget Amount */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Monthly Budget Amount</span>}
            name="budgetAmount"
            rules={[
              { required: true, message: "Please enter budget amount" },
              { type: "number", min: 1, message: "Amount must be at least ₹1" },
            ]}
          >
            <InputNumber
              className="!w-full !rounded-lg"
              placeholder="e.g. 5000"
              min={1}
              prefix="₹"
            />
          </Form.Item>

          {/* Month */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Month</span>}
            name="month"
            rules={[{ required: true, message: "Please select month" }]}
          >
            <Select placeholder="Select month" options={monthOptions} className="!rounded-lg" />
          </Form.Item>

          {/* Year */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Year</span>}
            name="year"
            rules={[{ required: true, message: "Please enter year" }]}
          >
            <InputNumber className="!w-full !rounded-lg" min={2020} max={2100} />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
};

export default Budgets;
