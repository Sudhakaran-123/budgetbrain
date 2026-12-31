import { useEffect, useState } from "react";
import {
  Card,
  Row,
  Col,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Tabs,
  Popconfirm,
  Typography,
  Empty,
  Skeleton,
  message,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  TagsOutlined,
  LockOutlined,
} from "@ant-design/icons";
import {
  createCustomCategory,
  deleteCustomCategorySafe,
  getCategoriesList,
  updateCustomCategory,
} from "./service";

const { Title, Text } = Typography;

const ICON_OPTIONS = ["🏷️", "🍔", "🛒", "🚌", "🛍️", "💡", "🏡", "🏥", "📚", "🎮", "✈️", "🔄", "💼", "💻", "🎁", "🐾", "☕", "🏋️"];
const COLOR_OPTIONS = ["#2563EB", "#14B8A6", "#16A34A", "#D97706", "#DC2626", "#7C3AED", "#DB2777", "#0891B2"];

const CategoriesPage = () => {
  const [loading, setLoading] = useState(true);
  const [customCats, setCustomCats] = useState<any[]>([]);
  const [defaultExpense, setDefaultExpense] = useState<any[]>([]);
  const [defaultIncome, setDefaultIncome] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const [reassignTarget, setReassignTarget] = useState<any>(null);
  const [reassignTo, setReassignTo] = useState<string>("Other");
  const [deleting, setDeleting] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res: any = await getCategoriesList();
      if (res?.data?.status === 1) {
        setCustomCats(res.data.payload.custom || []);
        setDefaultExpense(res.data.payload.defaults?.expense || []);
        setDefaultIncome(res.data.payload.defaults?.income || []);
      }
    } catch {
      message.error("Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openModal = (cat: any = null) => {
    setEditingCat(cat);
    if (cat) {
      form.setFieldsValue({
        name: cat.name,
        type: cat.type,
        icon: cat.icon || "🏷️",
        color: cat.color || "#2563EB",
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ type: "expense", icon: "🏷️", color: "#2563EB" });
    }
    setModalOpen(true);
  };

  const handleSave = async (values: any) => {
    setSaving(true);
    try {
      const res: any = editingCat
        ? await updateCustomCategory({ _id: editingCat._id, ...values })
        : await createCustomCategory(values);
      if (res?.data?.status === 1) {
        message.success(res.data.msg);
        setModalOpen(false);
        fetchCategories();
      } else {
        message.error(res?.data?.msg || "Failed to save category");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error saving category");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: any, replacement?: string) => {
    setDeleting(true);
    try {
      const res: any = await deleteCustomCategorySafe(cat._id, replacement);
      if (res?.data?.status === 1) {
        message.success("Category deleted");
        setReassignTarget(null);
        fetchCategories();
      } else {
        message.error(res?.data?.msg || "Failed to delete category");
      }
    } catch (err: any) {
      if (err?.response?.status === 409 && err?.response?.data?.payload?.requiresReassign) {
        setReassignTo(cat.type === "income" ? "Other Income" : "Other");
        setReassignTarget({ ...cat, inUseCount: err.response.data.payload.inUseCount });
      } else {
        message.error(err?.response?.data?.msg || "Error deleting category");
      }
    } finally {
      setDeleting(false);
    }
  };

  const renderCategoryGrid = (items: any[], isCustom: boolean) => {
    if (loading) return <Skeleton active paragraph={{ rows: 3 }} />;
    if (items.length === 0) {
      return <Empty description={isCustom ? "No custom categories yet" : "No categories"} />;
    }
    return (
      <Row gutter={[12, 12]}>
        {items.map((cat) => (
          <Col xs={24} sm={12} md={8} lg={6} key={cat._id || cat.name}>
            <Card className="rounded-xl shadow-sm hover:shadow transition" size="small">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0"
                    style={{
                      backgroundColor: `${cat.color || "#2563EB"}20`,
                      border: `1px solid ${cat.color || "#2563EB"}40`,
                    }}
                  >
                    {cat.icon || "🏷️"}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{cat.name}</div>
                    <Tag color={cat.type === "income" ? "green" : "blue"} className="text-[10px] mt-0.5">
                      {cat.type}
                    </Tag>
                  </div>
                </div>
                {isCustom ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="small"
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => openModal(cat)}
                    />
                    <Popconfirm
                      title={`Delete '${cat.name}'?`}
                      okText="Delete"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => handleDelete(cat)}
                    >
                      <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </div>
                ) : (
                  <Tag icon={<LockOutlined />} className="text-[10px] m-0">
                    Default
                  </Tag>
                )}
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Title level={3} className="!mb-1 flex items-center gap-2">
            <TagsOutlined className="text-blue-600" /> Categories
          </Title>
          <Text type="secondary">
            Manage default and custom income/expense categories used across Transactions and Budgets.
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          size="large"
          onClick={() => openModal(null)}
          className="!rounded-xl"
        >
          Add Custom Category
        </Button>
      </div>

      <Card title={`Custom Categories (${customCats.length})`} className="rounded-2xl shadow-sm">
        {renderCategoryGrid(customCats, true)}
      </Card>

      <Card title="Default Categories" className="rounded-2xl shadow-sm">
        <Tabs
          items={[
            {
              key: "expense",
              label: `Expense (${defaultExpense.length})`,
              children: renderCategoryGrid(defaultExpense, false),
            },
            {
              key: "income",
              label: `Income (${defaultIncome.length})`,
              children: renderCategoryGrid(defaultIncome, false),
            },
          ]}
        />
      </Card>

      <Modal
        title={editingCat ? "Edit Custom Category" : "Create Custom Category"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText={editingCat ? "Update Category" : "Create Category"}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="mt-3">
          <Form.Item
            name="name"
            label="Category Name"
            rules={[{ required: true, message: "Enter category name" }]}
          >
            <Input placeholder="e.g., Pet Care, Side Hustle" />
          </Form.Item>
          <Form.Item name="type" label="Category Type" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="expense">Expense</Select.Option>
              <Select.Option value="income">Income</Select.Option>
            </Select>
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="icon" label="Icon">
                <Select>
                  {ICON_OPTIONS.map((ic) => (
                    <Select.Option key={ic} value={ic}>
                      {ic}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="color" label="Color Tag">
                <Select>
                  {COLOR_OPTIONS.map((col) => (
                    <Select.Option key={col} value={col}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full inline-block"
                          style={{ backgroundColor: col }}
                        />
                        {col}
                      </span>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="Category In Use — Reassign Records"
        open={!!reassignTarget}
        onCancel={() => setReassignTarget(null)}
        onOk={() => handleDelete(reassignTarget, reassignTo)}
        confirmLoading={deleting}
        okText="Reassign & Delete"
        okButtonProps={{ danger: true }}
      >
        {reassignTarget && (
          <div className="space-y-3 py-2">
            <p>
              <strong>{reassignTarget.name}</strong> is currently used in{" "}
              <strong>{reassignTarget.inUseCount}</strong> transaction/budget record(s). Choose a
              replacement category before deleting:
            </p>
            <Select value={reassignTo} onChange={setReassignTo} className="w-full">
              {(reassignTarget.type === "income" ? defaultIncome : defaultExpense).map((c) => (
                <Select.Option key={c.name} value={c.name}>
                  {c.icon} {c.name}
                </Select.Option>
              ))}
            </Select>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CategoriesPage;
