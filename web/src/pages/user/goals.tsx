import React, { useEffect, useState } from "react";
import {
  Card,
  Row,
  Col,
  Button,
  Progress,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  DatePicker,
  Empty,
  Spin,
  Alert,
  Popconfirm,
  Tabs,
  message,
  Space,
} from "antd";
import {
  AimOutlined,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  DollarOutlined,
  CheckCircleOutlined,
  MinusCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { contributeGoal, deleteGoal, getGoalsList, saveGoal, withdrawGoal } from "./service";

const Goals: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    totalGoals: 0,
    totalTarget: 0,
    totalSaved: 0,
    overallPercentage: 0,
  });

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const [contribModalOpen, setContribModalOpen] = useState(false);
  const [contribGoal, setContribGoal] = useState<any>(null);
  const [contribForm] = Form.useForm();

  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawTarget, setWithdrawTarget] = useState<any>(null);
  const [withdrawForm] = Form.useForm();
  const [goalTab, setGoalTab] = useState<string>("active");

  const fetchGoals = async () => {
    setLoading(true);
    try {
      const res: any = await getGoalsList();
      if (res?.data?.status === 1) {
        setGoals(res.data.payload.list || []);
        setSummary(res.data.payload.summary || {});
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to load savings goals");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const openGoalModal = (record: any = null) => {
    if (record) {
      setEditingGoal(record);
      form.setFieldsValue({
        title: record.title,
        category: record.category || "Savings",
        targetAmount: record.targetAmount,
        currentAmount: record.currentAmount,
        targetDate: record.targetDate ? dayjs(record.targetDate) : dayjs().add(3, "month"),
        notes: record.notes || "",
      });
    } else {
      setEditingGoal(null);
      form.resetFields();
      form.setFieldsValue({
        category: "Savings",
        currentAmount: 0,
        targetDate: dayjs().add(6, "month"),
      });
    }
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (values: any) => {
    setSubmitting(true);
    try {
      const res: any = await saveGoal({
        _id: editingGoal?._id || "new",
        title: values.title,
        category: values.category,
        targetAmount: Number(values.targetAmount),
        currentAmount: Number(values.currentAmount || 0),
        targetDate: values.targetDate.format("YYYY-MM-DD"),
        notes: values.notes || "",
      });
      if (res?.data?.status === 1) {
        message.success("Savings goal saved!");
        setGoalModalOpen(false);
        fetchGoals();
      } else {
        message.error(res?.data?.msg || "Could not save goal");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error saving goal");
    } finally {
      setSubmitting(false);
    }
  };

  const handleContribute = async (values: { amount: number }) => {
    if (!contribGoal) return;
    setSubmitting(true);
    try {
      const res: any = await contributeGoal({
        _id: contribGoal._id,
        amount: Number(values.amount),
      });
      if (res?.data?.status === 1) {
        message.success("Contribution recorded!");
        setContribModalOpen(false);
        contribForm.resetFields();
        fetchGoals();
      } else {
        message.error(res?.data?.msg || "Failed to add contribution");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error adding contribution");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (values: { amount: number }) => {
    if (!withdrawTarget) return;
    setSubmitting(true);
    try {
      const res: any = await withdrawGoal(withdrawTarget._id, Number(values.amount));
      if (res?.data?.status === 1) {
        message.success("Withdrawal recorded!");
        setWithdrawModalOpen(false);
        withdrawForm.resetFields();
        fetchGoals();
      } else {
        message.error(res?.data?.msg || "Failed to withdraw");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error processing withdrawal");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (_id: string) => {
    try {
      const res: any = await deleteGoal(_id);
      if (res?.data?.status === 1) {
        message.success("Savings goal deleted");
        fetchGoals();
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to delete goal");
    }
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight m-0">
            Financial Savings Goals
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Set personal savings targets, track your contributions, and monitor completion progress.
          </p>
        </div>
        <Button
          type="primary"
          size="large"
          icon={<PlusOutlined />}
          onClick={() => openGoalModal()}
          className="!bg-blue-600 hover:!bg-blue-700 !rounded-xl font-medium"
        >
          New Savings Goal
        </Button>
      </div>

      <Alert
        message="User-Defined Savings Tracking"
        description="Goals in BudgetBrain are personal savings milestones you set for yourself. BudgetBrain does not provide investment planning, stock advice, or financial return guarantees."
        type="info"
        showIcon
        className="rounded-xl"
      />

      {/* Summary Row */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
            <div className="text-xs font-semibold uppercase text-gray-400">Active Goals</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{summary.totalGoals || 0}</div>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
            <div className="text-xs font-semibold uppercase text-gray-400">Total Saved</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              ₹{Number(summary.totalSaved || 0).toLocaleString()}
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
            <div className="text-xs font-semibold uppercase text-gray-400">Total Target</div>
            <div className="text-2xl font-bold text-blue-600 mt-1">
              ₹{Number(summary.totalTarget || 0).toLocaleString()}
            </div>
          </Card>
        </Col>
      </Row>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spin size="large" tip="Loading savings goals..." />
        </div>
      ) : goals.length === 0 ? (
        <Card className="rounded-2xl border border-gray-200/80 shadow-xs py-12 text-center">
          <Empty description="No savings goals created yet. Start by creating your first goal!" />
        </Card>
      ) : (
        <Tabs
          activeKey={goalTab}
          onChange={setGoalTab}
          items={[
            {
              key: "active",
              label: `Active Goals (${goals.filter((g) => g.status !== "completed").length})`,
              children: (() => {
                const list = goals.filter((g) => g.status !== "completed");
                if (list.length === 0) return <Empty description="No active goals right now." />;
                return (
                  <Row gutter={[16, 16]}>
                    {list.map((g) => (
                      <Col xs={24} md={12} lg={8} key={g._id}>
                        <Card
                          className="rounded-2xl border border-gray-200/80 shadow-xs h-full flex flex-col justify-between"
                          title={
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-gray-900 truncate flex items-center gap-2">
                                <AimOutlined className="text-blue-600" />
                                {g.title}
                              </span>
                              <Tag color="blue">{g.percentage}%</Tag>
                            </div>
                          }
                          extra={
                            <Space size="small">
                              <Button
                                type="text"
                                size="small"
                                icon={<EditOutlined className="text-blue-600" />}
                                onClick={() => openGoalModal(g)}
                              />
                              <Popconfirm
                                title="Delete this goal?"
                                onConfirm={() => handleDelete(g._id)}
                                okButtonProps={{ danger: true }}
                              >
                                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                              </Popconfirm>
                            </Space>
                          }
                        >
                          <div className="space-y-4">
                            <div className="flex justify-between text-xs text-gray-500">
                              <span>Saved: <strong className="text-emerald-600">₹{Number(g.currentAmount).toLocaleString()}</strong></span>
                              <span>Target: <strong className="text-gray-900">₹{Number(g.targetAmount).toLocaleString()}</strong></span>
                            </div>
                            <Progress percent={g.percentage} status="active" strokeColor="#2563eb" />
                            <div className="flex justify-between items-center text-xs text-gray-500">
                              <span>Remaining: <strong>₹{Number(g.remainingAmount).toLocaleString()}</strong></span>
                              <span>Target Date: <strong>{g.targetDate}</strong></span>
                            </div>
                            {g.notes && <p className="text-xs text-gray-400 italic m-0">{g.notes}</p>}
                            <div className="grid grid-cols-2 gap-2">
                              <Button
                                type="primary"
                                icon={<DollarOutlined />}
                                onClick={() => {
                                  setContribGoal(g);
                                  contribForm.resetFields();
                                  setContribModalOpen(true);
                                }}
                                className="!rounded-xl font-medium"
                              >
                                Add Money
                              </Button>
                              <Button
                                icon={<MinusCircleOutlined />}
                                disabled={Number(g.currentAmount) <= 0}
                                onClick={() => {
                                  setWithdrawTarget(g);
                                  withdrawForm.resetFields();
                                  setWithdrawModalOpen(true);
                                }}
                                className="!rounded-xl font-medium"
                              >
                                Withdraw
                              </Button>
                            </div>
                          </div>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                );
              })(),
            },
            {
              key: "completed",
              label: `Completed Goals (${goals.filter((g) => g.status === "completed").length})`,
              children: (() => {
                const list = goals.filter((g) => g.status === "completed");
                if (list.length === 0) return <Empty description="No completed goals yet." />;
                return (
                  <Row gutter={[16, 16]}>
                    {list.map((g) => (
                      <Col xs={24} md={12} lg={8} key={g._id}>
                        <Card
                          className="rounded-2xl border border-emerald-200 shadow-xs h-full flex flex-col justify-between"
                          title={
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-gray-900 truncate flex items-center gap-2">
                                <AimOutlined className="text-emerald-600" />
                                {g.title}
                              </span>
                              <Tag color="success" icon={<CheckCircleOutlined />}>Completed</Tag>
                            </div>
                          }
                          extra={
                            <Popconfirm
                              title="Delete this goal?"
                              onConfirm={() => handleDelete(g._id)}
                              okButtonProps={{ danger: true }}
                            >
                              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                            </Popconfirm>
                          }
                        >
                          <div className="space-y-3">
                            <Alert
                              message="Congratulations! Goal target reached."
                              type="success"
                              showIcon
                              className="rounded-xl text-xs"
                            />
                            <div className="flex justify-between text-xs text-gray-500">
                              <span>Saved: <strong className="text-emerald-600">₹{Number(g.currentAmount).toLocaleString()}</strong></span>
                              <span>Target: <strong className="text-gray-900">₹{Number(g.targetAmount).toLocaleString()}</strong></span>
                            </div>
                            <Progress percent={100} status="success" strokeColor="#10b981" />
                            <Button
                              block
                              icon={<MinusCircleOutlined />}
                              onClick={() => {
                                setWithdrawTarget(g);
                                withdrawForm.resetFields();
                                setWithdrawModalOpen(true);
                              }}
                              className="!rounded-xl font-medium"
                            >
                              Withdraw Funds
                            </Button>
                          </div>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                );
              })(),
            },
          ]}
        />
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        title={editingGoal ? "Edit Savings Goal" : "Create Savings Goal"}
        open={goalModalOpen}
        onCancel={() => setGoalModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveGoal} requiredMark={false}>
          <Form.Item
            name="title"
            label="Goal Name"
            rules={[{ required: true, message: "Please enter goal title" }]}
          >
            <Input placeholder="e.g. Emergency Fund, Laptop Upgrade" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="targetAmount"
                label="Target Amount (₹)"
                rules={[{ required: true, message: "Enter target amount" }]}
              >
                <InputNumber className="w-full" min={1} prefix="₹" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="currentAmount" label="Already Saved (₹)">
                <InputNumber className="w-full" min={0} prefix="₹" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="targetDate"
            label="Target Date"
            rules={[{ required: true, message: "Select target date" }]}
          >
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="notes" label="Notes (Optional)">
            <Input.TextArea rows={2} placeholder="Optional savings notes..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Contribution Modal */}
      <Modal
        title={`Add Contribution — ${contribGoal?.title || ""}`}
        open={contribModalOpen}
        onCancel={() => setContribModalOpen(false)}
        onOk={() => contribForm.submit()}
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form form={contribForm} layout="vertical" onFinish={handleContribute} requiredMark={false}>
          <Form.Item
            name="amount"
            label="Contribution Amount (₹)"
            rules={[{ required: true, message: "Enter amount to add" }]}
          >
            <InputNumber className="w-full" min={1} prefix="₹" placeholder="e.g. 2000" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Withdraw Funds Modal */}
      <Modal
        title={`Withdraw Funds — ${withdrawTarget?.title || ""}`}
        open={withdrawModalOpen}
        onCancel={() => setWithdrawModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={withdrawForm} layout="vertical" onFinish={handleWithdraw} requiredMark={false}>
          <Alert
            message={`Available saved balance: ₹${Number(withdrawTarget?.currentAmount || 0).toLocaleString("en-IN")}`}
            type="warning"
            showIcon
            className="mb-3 rounded-xl"
          />
          <Form.Item
            name="amount"
            label="Withdrawal Amount (₹)"
            rules={[{ required: true, message: "Enter amount to withdraw" }]}
          >
            <InputNumber
              className="w-full"
              min={1}
              max={Number(withdrawTarget?.currentAmount || 0)}
              prefix="₹"
              placeholder="e.g. 1000"
            />
          </Form.Item>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setWithdrawModalOpen(false)}>Cancel</Button>
            <Popconfirm
              title="Confirm withdrawal from this savings goal?"
              okText="Confirm Withdraw"
              okButtonProps={{ danger: true }}
              onConfirm={() => withdrawForm.submit()}
            >
              <Button type="primary" danger loading={submitting}>
                Withdraw
              </Button>
            </Popconfirm>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default Goals;
