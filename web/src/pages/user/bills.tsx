import { useEffect, useState } from "react";
import {
  Card,
  Row,
  Col,
  Button,
  Table,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Tabs,
  Popconfirm,
  Checkbox,
  Typography,
  Empty,
  Skeleton,
  message,
} from "antd";
import {
  PlusOutlined,
  CheckCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  BellOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  deleteBillReminder,
  getBillReminders,
  getCategoriesList,
  markBillPaid,
  saveBillReminder,
} from "./service";

const { Title, Text } = Typography;

const BillReminders = () => {
  const [loading, setLoading] = useState(true);
  const [bills, setBills] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [categories, setCategories] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("upcoming");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const [payModalBill, setPayModalBill] = useState<any>(null);
  const [recordTxOnPay, setRecordTxOnPay] = useState(true);
  const [paying, setPaying] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [billsRes, catRes]: any = await Promise.all([
        getBillReminders(),
        getCategoriesList(),
      ]);
      if (billsRes?.data?.status === 1) {
        setBills(billsRes.data.payload.list || []);
        setSummary(billsRes.data.payload.summary || {});
      }
      if (catRes?.data?.status === 1) {
        const expCats = (catRes.data.payload.list || []).filter(
          (c: any) => c.type === "expense"
        );
        setCategories(expCats);
      }
    } catch {
      message.error("Failed to load bill reminders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openModal = (bill: any = null) => {
    setEditingBill(bill);
    if (bill) {
      form.setFieldsValue({
        billName: bill.billName,
        amount: bill.amount,
        category: bill.category,
        dueDate: bill.dueDate ? dayjs(bill.dueDate) : dayjs(),
        description: bill.description || "",
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        category: "Bills",
        dueDate: dayjs().add(3, "day"),
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (values: any) => {
    setSubmitting(true);
    try {
      const res: any = await saveBillReminder({
        _id: editingBill?._id || "new",
        billName: values.billName,
        amount: values.amount,
        category: values.category,
        dueDate: values.dueDate.format("YYYY-MM-DD"),
        description: values.description || "",
      });
      if (res?.data?.status === 1) {
        message.success(res.data.msg);
        setModalOpen(false);
        fetchAll();
      } else {
        message.error(res?.data?.msg || "Failed to save bill");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error saving bill");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res: any = await deleteBillReminder(id);
      if (res?.data?.status === 1) {
        message.success("Bill reminder deleted");
        fetchAll();
      } else {
        message.error(res?.data?.msg || "Failed to delete bill");
      }
    } catch {
      message.error("Error deleting bill");
    }
  };

  const handleMarkPaid = async () => {
    if (!payModalBill) return;
    setPaying(true);
    try {
      const res: any = await markBillPaid(payModalBill._id, recordTxOnPay);
      if (res?.data?.status === 1) {
        message.success(res.data.msg);
        setPayModalBill(null);
        fetchAll();
      } else {
        message.error(res?.data?.msg || "Failed to mark bill as paid");
      }
    } catch {
      message.error("Error updating bill status");
    } finally {
      setPaying(false);
    }
  };

  const upcomingBills = bills.filter((b) => b.status === "upcoming");
  const overdueBills = bills.filter((b) => b.status === "overdue");
  const paidBills = bills.filter((b) => b.status === "paid");

  const columns = [
    {
      title: "Bill",
      dataIndex: "billName",
      key: "billName",
      render: (name: string, record: any) => (
        <div>
          <div className="font-semibold text-gray-900">{name}</div>
          {record.description && (
            <div className="text-xs text-gray-500">{record.description}</div>
          )}
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (cat: string) => <Tag color="blue">{cat}</Tag>,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      render: (amt: number) => (
        <span className="font-semibold text-gray-900">
          ₹{Number(amt || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: "Due Date",
      dataIndex: "dueDate",
      key: "dueDate",
      render: (dt: string, record: any) => {
        if (record.status === "paid") {
          return <Tag color="green">Paid ({dt})</Tag>;
        }
        const days = record.daysRemaining;
        if (days < 0) {
          return (
            <Tag color="red" icon={<ExclamationCircleOutlined />}>
              {Math.abs(days)} day(s) overdue ({dt})
            </Tag>
          );
        }
        if (days === 0) {
          return (
            <Tag color="orange" icon={<ClockCircleOutlined />}>
              Due Today ({dt})
            </Tag>
          );
        }
        return (
          <Tag color={days <= 3 ? "gold" : "default"} icon={<ClockCircleOutlined />}>
            In {days} day(s) ({dt})
          </Tag>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: any) => (
        <Space size="small">
          {record.status !== "paid" && (
            <Button
              size="small"
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={() => {
                setRecordTxOnPay(true);
                setPayModalBill(record);
              }}
            >
              Mark Paid
            </Button>
          )}
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openModal(record)}
          />
          <Popconfirm
            title="Delete this bill reminder?"
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record._id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const renderTable = (list: any[], emptyMsg: string) =>
    loading ? (
      <Skeleton active paragraph={{ rows: 4 }} />
    ) : list.length === 0 ? (
      <Empty description={emptyMsg} />
    ) : (
      <Table
        rowKey="_id"
        columns={columns}
        dataSource={list}
        pagination={{ pageSize: 8 }}
        scroll={{ x: 680 }}
        rowClassName={(record) =>
          record.status === "overdue" ? "bg-red-50/50" : ""
        }
      />
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Title level={3} className="!mb-1 flex items-center gap-2">
            <BellOutlined className="text-blue-600" /> Bill Reminders
          </Title>
          <Text type="secondary">
            Track upcoming bills, spot overdue payments, and get automatic alerts before due dates.
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          size="large"
          onClick={() => openModal(null)}
          className="!rounded-xl"
        >
          Add Bill Reminder
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card className="rounded-2xl shadow-sm">
            <Text type="secondary" className="text-xs uppercase font-semibold">
              Upcoming Bills
            </Text>
            <div className="text-2xl font-bold text-blue-600 mt-1">
              {summary.upcomingCount || 0}
            </div>
            <Text type="secondary" className="text-xs">
              Total: ₹{Number(summary.totalUpcomingAmount || 0).toLocaleString("en-IN")}
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="rounded-2xl shadow-sm border-red-200">
            <Text type="secondary" className="text-xs uppercase font-semibold">
              Overdue Bills
            </Text>
            <div className="text-2xl font-bold text-red-600 mt-1">
              {summary.overdueCount || 0}
            </div>
            <Text type="secondary" className="text-xs">
              Total: ₹{Number(summary.totalOverdueAmount || 0).toLocaleString("en-IN")}
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="rounded-2xl shadow-sm">
            <Text type="secondary" className="text-xs uppercase font-semibold">
              Paid Bills
            </Text>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {summary.paidCount || 0}
            </div>
            <Text type="secondary" className="text-xs">Completed payments</Text>
          </Card>
        </Col>
      </Row>

      <Card className="rounded-2xl shadow-sm">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: "upcoming",
              label: `Upcoming (${upcomingBills.length})`,
              children: renderTable(upcomingBills, "No upcoming bills"),
            },
            {
              key: "overdue",
              label: (
                <span className={overdueBills.length > 0 ? "text-red-600 font-semibold" : ""}>
                  Overdue ({overdueBills.length})
                </span>
              ),
              children: renderTable(overdueBills, "No overdue bills"),
            },
            {
              key: "paid",
              label: `Paid (${paidBills.length})`,
              children: renderTable(paidBills, "No paid bills yet"),
            },
          ]}
        />
      </Card>

      <Modal
        title={editingBill ? "Edit Bill Reminder" : "Add Bill Reminder"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        okText={editingBill ? "Update Bill" : "Save Bill"}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-3">
          <Form.Item
            name="billName"
            label="Bill Name"
            rules={[{ required: true, message: "Please enter bill name" }]}
          >
            <Input placeholder="e.g., Electricity Bill, Broadband" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="amount"
                label="Amount (₹)"
                rules={[{ required: true, message: "Enter amount" }]}
              >
                <InputNumber min={1} className="w-full" placeholder="1500" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="category"
                label="Category"
                rules={[{ required: true, message: "Select category" }]}
              >
                <Select>
                  {categories.map((c) => (
                    <Select.Option key={c.name} value={c.name}>
                      {c.icon} {c.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="dueDate"
            label="Due Date"
            rules={[{ required: true, message: "Select due date" }]}
          >
            <DatePicker className="w-full" />
          </Form.Item>
          <Form.Item name="description" label="Description (Optional)">
            <Input.TextArea rows={2} placeholder="Account number or notes" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Confirm Bill Payment"
        open={!!payModalBill}
        onCancel={() => setPayModalBill(null)}
        onOk={handleMarkPaid}
        confirmLoading={paying}
        okText="Confirm Paid"
      >
        {payModalBill && (
          <div className="space-y-3 py-2">
            <p>
              Mark <strong>{payModalBill.billName}</strong> (₹
              {Number(payModalBill.amount || 0).toLocaleString("en-IN")}) as paid?
            </p>
            <Checkbox
              checked={recordTxOnPay}
              onChange={(e) => setRecordTxOnPay(e.target.checked)}
            >
              Also record this payment as an Expense in Transactions
            </Checkbox>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default BillReminders;
