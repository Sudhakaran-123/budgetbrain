import React, { useEffect, useState } from "react";
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Popconfirm,
  Tabs,
  message,
  Alert,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  deleteRecurring,
  getCategoriesList,
  getRecurringList,
  processDueRecurring,
  saveRecurring,
  toggleRecurringStatus,
} from "./service";

const Recurring: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [categories, setCategories] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusTab, setStatusTab] = useState("all");
  const [form] = Form.useForm();

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [recRes, catRes]: any = await Promise.all([
        getRecurringList(),
        getCategoriesList(),
      ]);
      if (recRes?.data?.status === 1) {
        setItems(recRes.data.payload.list || []);
        setUpcomingCount(recRes.data.payload.upcomingCount || 0);
      }
      if (catRes?.data?.status === 1) {
        setCategories(catRes.data.payload.list || []);
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to load recurring transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openModal = (record: any = null) => {
    if (record) {
      setEditingItem(record);
      form.setFieldsValue({
        title: record.title || record.description || record.category,
        type: record.type,
        amount: record.amount,
        category: record.category,
        paymentMethod: record.paymentMethod || "UPI",
        frequency: record.frequency,
        startDate: record.startDate ? dayjs(record.startDate) : dayjs(),
        endDate: record.endDate ? dayjs(record.endDate) : null,
        nextPaymentDate: record.nextPaymentDate ? dayjs(record.nextPaymentDate) : dayjs(),
        status: record.status || "active",
        description: record.description || "",
      });
    } else {
      setEditingItem(null);
      form.resetFields();
      form.setFieldsValue({
        type: "expense",
        paymentMethod: "UPI",
        frequency: "monthly",
        startDate: dayjs(),
        nextPaymentDate: dayjs(),
        status: "active",
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (values: any) => {
    setSubmitting(true);
    try {
      const res: any = await saveRecurring({
        _id: editingItem?._id || "new",
        title: values.title || values.category,
        type: values.type,
        amount: Number(values.amount),
        category: values.category,
        paymentMethod: values.paymentMethod,
        frequency: values.frequency,
        startDate: values.startDate ? values.startDate.format("YYYY-MM-DD") : values.nextPaymentDate.format("YYYY-MM-DD"),
        endDate: values.endDate ? values.endDate.format("YYYY-MM-DD") : "",
        nextPaymentDate: values.nextPaymentDate.format("YYYY-MM-DD"),
        status: values.status,
        description: values.description || "",
      });
      if (res?.data?.status === 1) {
        message.success("Recurring rule saved!");
        setModalOpen(false);
        fetchAll();
      } else {
        message.error(res?.data?.msg || "Failed to save rule");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error saving rule");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessDue = async () => {
    setProcessing(true);
    try {
      const res: any = await processDueRecurring();
      if (res?.data?.status === 1) {
        message.success(res.data.msg);
        fetchAll();
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to process due recurring transactions");
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async (_id: string) => {
    try {
      const res: any = await deleteRecurring(_id);
      if (res?.data?.status === 1) {
        message.success("Recurring transaction deleted");
        fetchAll();
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to delete");
    }
  };

  const handleToggleStatus = async (r: any) => {
    const nextStatus = r.status === "paused" ? "active" : "paused";
    try {
      const res: any = await toggleRecurringStatus(r._id, nextStatus);
      if (res?.data?.status === 1) {
        message.success(`Recurring rule ${nextStatus}`);
        fetchAll();
      }
    } catch {
      message.error("Failed to update status");
    }
  };

  const columns = [
    {
      title: "Title & Category",
      key: "category",
      render: (_: any, r: any) => (
        <div>
          <div className="font-semibold text-gray-900">{r.title || r.category}</div>
          <div className="text-xs text-gray-500">
            {r.category} {r.description ? `• ${r.description}` : ""}
          </div>
        </div>
      ),
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      render: (t: string) => (
        <Tag color={t === "income" ? "green" : "purple"} className="uppercase text-[10px] font-bold">
          {t}
        </Tag>
      ),
    },
    {
      title: "Frequency",
      dataIndex: "frequency",
      key: "frequency",
      render: (f: string) => <Tag color="blue" className="capitalize">{f}</Tag>,
    },
    {
      title: "Next Payment",
      dataIndex: "nextPaymentDate",
      key: "nextPaymentDate",
      render: (dt: string, r: any) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs">{dt}</span>
          {r.isDue && <Tag color="error">Due</Tag>}
          {!r.isDue && r.isUpcoming && <Tag color="warning">Upcoming</Tag>}
        </div>
      ),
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
      render: (s: string) => (
        <Tag color={s === "active" ? "success" : "default"} className="capitalize">
          {s}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, r: any) => (
        <Space size="small">
          {r.status !== "completed" && (
            <Button
              type="text"
              size="small"
              icon={r.status === "paused" ? <PlayCircleOutlined className="text-emerald-600" /> : <PauseCircleOutlined className="text-amber-600" />}
              onClick={() => handleToggleStatus(r)}
              title={r.status === "paused" ? "Resume" : "Pause"}
            />
          )}
          <Button
            type="text"
            size="small"
            icon={<EditOutlined className="text-blue-600" />}
            onClick={() => openModal(r)}
          />
          <Popconfirm
            title="Delete recurring rule?"
            onConfirm={() => handleDelete(r._id)}
            okButtonProps={{ danger: true }}
          >
            <Button type="text" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight m-0">
            Recurring Transactions
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Automate rent, subscriptions, bills, and salary schedules with duplicate-safe execution.
          </p>
        </div>
        <Space>
          <Button
            icon={<PlayCircleOutlined />}
            loading={processing}
            onClick={handleProcessDue}
            className="!rounded-xl"
          >
            Process Due Now
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openModal()}
            className="!bg-blue-600 hover:!bg-blue-700 !rounded-xl font-medium"
          >
            Add Recurring Rule
          </Button>
        </Space>
      </div>

      {upcomingCount > 0 && (
        <Alert
          message={`You have ${upcomingCount} due or upcoming recurring transaction(s) within the next 7 days.`}
          type="warning"
          showIcon
          className="rounded-xl"
        />
      )}

      <Card className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        <Tabs
          activeKey={statusTab}
          onChange={setStatusTab}
          items={[
            { key: "all", label: `All (${items.length})` },
            { key: "active", label: `Active (${items.filter((i) => i.status === "active").length})` },
            { key: "paused", label: `Paused (${items.filter((i) => i.status === "paused").length})` },
          ]}
        />
        <Table
          dataSource={statusTab === "all" ? items : items.filter((i) => i.status === statusTab)}
          columns={columns}
          rowKey="_id"
          loading={loading}
          scroll={{ x: 750 }}
          pagination={{ pageSize: 10 }}
          locale={{ emptyText: "No recurring transactions scheduled yet." }}
        />
      </Card>

      <Modal
        title={editingItem ? "Edit Recurring Rule" : "New Recurring Transaction"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave} requiredMark={false}>
          <Form.Item name="title" label="Schedule Title" rules={[{ required: true, message: "Enter a title" }]}>
            <Input placeholder="e.g. House Rent, Netflix, Monthly Salary" />
          </Form.Item>
          <Form.Item name="type" label="Type" rules={[{ required: true }]}>
            <Select
              options={[
                { label: "Expense", value: "expense" },
                { label: "Income", value: "income" },
              ]}
            />
          </Form.Item>
          <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true }]}>
            <InputNumber className="w-full" min={1} prefix="₹" />
          </Form.Item>
          <Form.Item name="category" label="Category" rules={[{ required: true }]}>
            <Select
              showSearch
              options={categories.map((c) => ({
                label: `${c.icon} ${c.name}`,
                value: c.name,
              }))}
            />
          </Form.Item>
          <Form.Item name="frequency" label="Frequency" rules={[{ required: true }]}>
            <Select
              options={[
                { label: "Daily", value: "daily" },
                { label: "Weekly", value: "weekly" },
                { label: "Monthly", value: "monthly" },
                { label: "Yearly", value: "yearly" },
              ]}
            />
          </Form.Item>
          <Form.Item name="startDate" label="Start Date" rules={[{ required: true }]}>
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="endDate" label="End Date (Optional)">
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="nextPaymentDate" label="Next Execution Date" rules={[{ required: true }]}>
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="status" label="Status">
            <Select
              options={[
                { label: "Active", value: "active" },
                { label: "Paused", value: "paused" },
              ]}
            />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="e.g. Netflix Subscription, House Rent" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Recurring;
