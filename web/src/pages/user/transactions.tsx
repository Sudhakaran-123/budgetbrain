import { useEffect, useState } from "react";
import {
  Card,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Table,
  Tag,
  Space,
  Popconfirm,
  message,
  Row,
  Col,
  Modal,
  Upload,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  FilterOutlined,
  ReloadOutlined,
  DownloadOutlined,
  UploadOutlined,
  TagsOutlined,
  PaperClipOutlined,
  FilePdfOutlined,
  EyeOutlined,
  CloseCircleOutlined,
} from "@ant-design/icons";
import {
  createCustomCategory,
  createTransaction,
  deleteCustomCategory,
  deleteTransaction,
  exportTransactionsCSV,
  getCategoriesList,
  getTransactionsList,
  importTransactionsCSV,
  uploadTransactionReceipt,
} from "./service";
import dayjs from "dayjs";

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

const CATEGORIES = [
  { label: "🍔 Food", value: "Food" },
  { label: "🚌 Transport", value: "Transport" },
  { label: "🛍️ Shopping", value: "Shopping" },
  { label: "💡 Bills", value: "Bills" },
  { label: "🎮 Entertainment", value: "Entertainment" },
  { label: "📚 Education", value: "Education" },
  { label: "🏥 Health", value: "Health" },
  { label: "💼 Salary", value: "Salary" },
  { label: "💻 Freelance", value: "Freelance" },
  { label: "🏢 Business", value: "Business" },
  { label: "📦 Other", value: "Other" },
];

const Transactions = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Table Data & Pagination State
  const [transactions, setTransactions] = useState<any[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [summary, setSummary] = useState<any>({ totalIncome: 0, totalExpenses: 0, balance: 0 });

  // Filters & Sort State
  const [search, setSearch] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("date");
  const [sortOrder, setSortOrder] = useState<string>("desc");
  const [editingRecord, setEditingRecord] = useState<any>(null);

  // Categories, CSV Import, & Receipt State
  const [categoryOptions, setCategoryOptions] = useState<any[]>(CATEGORIES);
  const [customCategories, setCustomCategories] = useState<any[]>([]);
  const [catModalOpen, setCatModalOpen] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>("");
  const [newCatType, setNewCatType] = useState<string>("expense");

  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [csvText, setCsvText] = useState<string>("");
  const [importReport, setImportReport] = useState<any>(null);
  const [importing, setImporting] = useState<boolean>(false);

  const [receiptInfo, setReceiptInfo] = useState<any>(null);
  const [receiptLocalPreview, setReceiptLocalPreview] = useState<string | null>(null);
  const [receiptImageError, setReceiptImageError] = useState<boolean>(false);
  const [uploadingReceipt, setUploadingReceipt] = useState<boolean>(false);

  const fetchCategories = async () => {
    try {
      const res: any = await getCategoriesList();
      if (res?.data?.status === 1) {
        const list = res.data.payload.list || [];
        setCategoryOptions(
          list.map((c: any) => ({
            label: `${c.icon || "🏷️"} ${c.name}`,
            value: c.name,
          }))
        );
        setCustomCategories(res.data.payload.custom || []);
      }
    } catch {
      // keep defaults
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchTransactions = async (page = currentPage, limit = pageSize) => {
    setLoading(true);
    try {
      const params: any = {
        page,
        pageSize: limit,
        sortBy,
        sortOrder,
      };
      if (typeFilter && typeFilter !== "all") params.type = typeFilter;
      if (categoryFilter && categoryFilter !== "all") params.category = categoryFilter;
      if (search.trim()) params.search = search.trim();

      const response = await getTransactionsList(params);
      if (response?.data?.status === 1) {
        const payload = response.data.payload;
        setTransactions(payload.list || []);
        setTotal(payload.total || 0);
        setCurrentPage(payload.page || 1);
        if (payload.summary) {
          setSummary(payload.summary);
        }
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Failed to load transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions(1, pageSize);
  }, [typeFilter, categoryFilter, sortBy, sortOrder]);

  const handleSearch = () => {
    fetchTransactions(1, pageSize);
  };

  const handleResetFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setCurrentPage(1);
  };

  const handleExportCSV = async () => {
    try {
      const res: any = await exportTransactionsCSV();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "budgetbrain_transactions.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      message.success("Transactions exported to CSV");
    } catch {
      message.error("Failed to export CSV");
    }
  };

  const handleImportCSV = async () => {
    if (!csvText.trim()) {
      message.warning("Please paste CSV content or upload a .csv file");
      return;
    }
    setImporting(true);
    try {
      const res: any = await importTransactionsCSV(csvText);
      if (res?.data?.status === 1) {
        setImportReport(res.data.payload);
        message.success(res.data.msg);
        fetchTransactions(1, pageSize);
      } else {
        message.error(res?.data?.msg || "CSV import failed");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "CSV import error");
    } finally {
      setImporting(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const res: any = await createCustomCategory({ name: newCatName.trim(), type: newCatType });
      if (res?.data?.status === 1) {
        message.success("Custom category added");
        setNewCatName("");
        fetchCategories();
      } else {
        message.error(res?.data?.msg || "Failed to add category");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error adding category");
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    try {
      const res: any = await deleteCustomCategory(catId);
      if (res?.data?.status === 1) {
        message.success("Category removed");
        fetchCategories();
      }
    } catch {
      message.error("Failed to remove category");
    }
  };

  const isPdfReceipt = (info: any) => {
    if (!info) return false;
    const contentType = String(info.contentType || "").toLowerCase();
    const fileName = String(info.fileName || "").toLowerCase();
    const urlPath = String(info.receiptUrl || "").toLowerCase().split("?")[0];
    return contentType.includes("pdf") || fileName.endsWith(".pdf") || urlPath.endsWith(".pdf");
  };

  const showDrawer = (record: any = null) => {
    setReceiptImageError(false);
    setReceiptLocalPreview(null);
    if (record) {
      setEditingRecord(record);
      setReceiptInfo(
        record.receiptMetadata || record.receiptUrl
          ? {
              ...(record.receiptMetadata || {}),
              receiptUrl: record.receiptUrl || record.receiptMetadata?.receiptUrl,
            }
          : null
      );
      form.setFieldsValue({
        type: record.type,
        amount: record.amount,
        category: record.category,
        paymentMethod: record.paymentMethod || "UPI",
        description: record.description || "",
        date: record.date ? dayjs(record.date) : dayjs(),
      });
    } else {
      setEditingRecord(null);
      setReceiptInfo(null);
      form.resetFields();
      form.setFieldsValue({
        type: "expense",
        paymentMethod: "UPI",
        date: dayjs(),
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
        type: values.type,
        amount: Number(values.amount),
        category: values.category,
        paymentMethod: values.paymentMethod || "UPI",
        description: values.description || "",
        date: values.date ? values.date.format("YYYY-MM-DD HH:mm:ss") : dayjs().format("YYYY-MM-DD HH:mm:ss"),
      };

      const res = await createTransaction(payload);
      if (res?.data?.status === 1) {
        message.success(
          editingRecord ? "Transaction updated successfully" : "Transaction created successfully"
        );
        closeDrawer();
        fetchTransactions();
      } else {
        message.error(res?.data?.msg || "Failed to save transaction");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "An error occurred while saving transaction");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (recordId: string) => {
    try {
      const res = await deleteTransaction({ _id: recordId });
      if (res?.data?.status === 1) {
        message.success("Transaction deleted successfully");
        fetchTransactions();
      } else {
        message.error(res?.data?.msg || "Failed to delete transaction");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Could not delete transaction");
    }
  };

  const columns = [
    {
      title: "Date",
      dataIndex: "formatted_date",
      key: "date",
      width: 120,
      render: (val: string, record: any) => (
        <span className="text-xs font-medium text-gray-600">
          {val || (record.date ? dayjs(record.date).format("DD MMM YYYY") : "-")}
        </span>
      ),
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      width: 100,
      render: (type: string) => (
        <Tag
          color={type === "income" ? "green" : "purple"}
          className="uppercase font-semibold text-[10px] !rounded-md"
        >
          {type}
        </Tag>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      width: 140,
      render: (cat: string) => (
        <span className="font-semibold text-gray-800 flex items-center gap-1.5">
          <span>{CATEGORY_ICONS[cat] || "📦"}</span>
          <span>{cat}</span>
        </span>
      ),
    },
    {
      title: "Method",
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      width: 110,
      render: (method: string) => {
        const m = method || "UPI";
        const color = m === "UPI" ? "blue" : m === "Cash" ? "green" : m === "Card" ? "purple" : "orange";
        return (
          <Tag color={color} className="text-[10px] font-semibold !rounded-md">
            {m}
          </Tag>
        );
      },
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (desc: string) => (
        <span className="text-gray-600 text-xs">{desc || <span className="text-gray-400 italic">No description</span>}</span>
      ),
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      width: 140,
      render: (amt: number, record: any) => (
        <span
          className={`font-bold text-sm ${
            record.type === "income" ? "text-emerald-600" : "text-gray-900"
          }`}
        >
          {record.type === "income" ? "+" : "-"} ₹{Number(amt).toLocaleString()}
        </span>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 90,
      align: "center" as const,
      render: (_: any, record: any) => (
        <Space size="small">
          <Button
            type="text"
            icon={<EditOutlined className="text-blue-600" />}
            size="small"
            onClick={() => showDrawer(record)}
          />
          <Popconfirm
            title="Delete transaction?"
            description="Are you sure you want to permanently delete this record?"
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record._id)}
          >
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              size="small"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Transactions</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Record, categorize, and review all your financial inflows and outflows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            icon={<TagsOutlined />}
            onClick={() => setCatModalOpen(true)}
            className="!h-10 !rounded-lg"
          >
            Categories
          </Button>
          <Button
            icon={<UploadOutlined />}
            onClick={() => {
              setImportReport(null);
              setImportModalOpen(true);
            }}
            className="!h-10 !rounded-lg"
          >
            Import CSV
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportCSV}
            className="!h-10 !rounded-lg"
          >
            Export CSV
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => showDrawer()}
            className="!bg-blue-600 hover:!bg-blue-700 !h-10 !px-5 !rounded-lg !font-semibold shadow-md shadow-blue-500/20"
          >
            Add Transaction
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={8}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Total Recorded Income
            </span>
            <div className="text-xl font-bold text-emerald-600 mt-1">
              + ₹{(summary?.totalIncome || 0).toLocaleString()}
            </div>
          </div>
        </Col>
        <Col xs={24} sm={8}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Total Recorded Expenses
            </span>
            <div className="text-xl font-bold text-gray-900 mt-1">
              - ₹{(summary?.totalExpenses || 0).toLocaleString()}
            </div>
          </div>
        </Col>
        <Col xs={24} sm={8}>
          <div className="rounded-xl border border-gray-200/80 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Net Balance
            </span>
            <div
              className={`text-xl font-bold mt-1 ${
                (summary?.balance || 0) >= 0 ? "text-blue-600" : "text-rose-600"
              }`}
            >
              ₹{(summary?.balance || 0).toLocaleString()}
            </div>
          </div>
        </Col>
      </Row>

      {/* Filter and Search Bar */}
      <Card className="mb-6 rounded-2xl border border-gray-100 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search */}
          <div className="w-full md:w-72">
            <Input
              prefix={<SearchOutlined className="text-gray-400" />}
              placeholder="Search description or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
              className="!rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Type Filter */}
            <Select
              value={typeFilter}
              onChange={(val) => setTypeFilter(val)}
              className="w-32"
              options={[
                { label: "All Types", value: "all" },
                { label: "Income Only", value: "income" },
                { label: "Expense Only", value: "expense" },
              ]}
            />

            {/* Category Filter */}
            <Select
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val)}
              className="w-40"
              options={[{ label: "All Categories", value: "all" }, ...categoryOptions]}
            />

            {/* Sort Order */}
            <Select
              value={`${sortBy}_${sortOrder}`}
              onChange={(val) => {
                const [field, ord] = val.split("_");
                setSortBy(field);
                setSortOrder(ord);
              }}
              className="w-44"
              options={[
                { label: "Newest First", value: "date_desc" },
                { label: "Oldest First", value: "date_asc" },
                { label: "Amount: High to Low", value: "amount_desc" },
                { label: "Amount: Low to High", value: "amount_asc" },
              ]}
            />

            <Button icon={<SearchOutlined />} onClick={handleSearch}>
              Search
            </Button>

            <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {/* Transactions Table with Server Pagination */}
      <Card className="rounded-2xl border border-gray-100 shadow-xs">
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={transactions}
          loading={loading}
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: total,
            showSizeChanger: true,
            pageSizeOptions: ["5", "10", "20", "50"],
            showTotal: (totalCount) => `Total ${totalCount} transactions`,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
              fetchTransactions(page, size);
            },
          }}
          locale={{
            emptyText: "No transactions match your search criteria.",
          }}
        />
      </Card>

      {/* Add / Edit Transaction Drawer */}
      <Drawer
        title={editingRecord ? "Edit Transaction" : "Record New Transaction"}
        open={drawerOpen}
        onClose={closeDrawer}
        width={440}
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
              {editingRecord ? "Save Changes" : "Record Transaction"}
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
          {/* Transaction Type */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Transaction Type</span>}
            name="type"
            rules={[{ required: true, message: "Please select transaction type" }]}
          >
            <Select
              placeholder="Select Type"
              options={[
                { label: "💳 Expense", value: "expense" },
                { label: "💰 Income", value: "income" },
              ]}
              className="!rounded-lg"
            />
          </Form.Item>

          {/* Amount */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Amount</span>}
            name="amount"
            rules={[
              { required: true, message: "Please enter transaction amount" },
              { type: "number", min: 0.01, message: "Amount must be greater than 0" },
            ]}
          >
            <InputNumber
              className="!w-full !rounded-lg"
              placeholder="e.g. 500"
              min={0.01}
              prefix="₹"
            />
          </Form.Item>

          {/* Category */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Category</span>}
            name="category"
            rules={[{ required: true, message: "Please select a category" }]}
          >
            <Select
              placeholder="Choose category"
              showSearch
              options={categoryOptions}
              className="!rounded-lg"
            />
          </Form.Item>

          {/* Payment Method */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Payment Method</span>}
            name="paymentMethod"
            rules={[{ required: true, message: "Please select payment method" }]}
          >
            <Select
              placeholder="Select payment method"
              options={[
                { label: "⚡ UPI", value: "UPI" },
                { label: "💵 Cash", value: "Cash" },
                { label: "💳 Card (Debit / Credit)", value: "Card" },
                { label: "🏦 Net Banking", value: "Net Banking" },
              ]}
              className="!rounded-lg"
            />
          </Form.Item>

          {/* Description */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Description (Optional)</span>}
            name="description"
          >
            <Input.TextArea
              rows={3}
              placeholder="e.g. Grocery shopping at DMart, Client invoice #102..."
              className="!rounded-lg"
            />
          </Form.Item>

          {/* Date */}
          <Form.Item
            label={<span className="font-medium text-gray-700">Date</span>}
            name="date"
            rules={[{ required: true, message: "Please select date" }]}
          >
            <DatePicker className="w-full !rounded-lg !h-10" format="YYYY-MM-DD" />
          </Form.Item>

          {/* Receipt Attachment */}
          <Form.Item label={<span className="font-medium text-gray-700">Receipt Attachment (Optional)</span>}>
            <Upload
              showUploadList={false}
              accept=".png,.jpg,.jpeg,.webp,.pdf"
              className="w-full [&_.ant-upload]:w-full"
              customRequest={async ({ file, onSuccess, onError }: any) => {
                setUploadingReceipt(true);
                setReceiptImageError(false);
                try {
                  const fd = new FormData();
                  fd.append("file", file);
                  fd.append("transactionId", editingRecord?._id || "new");
                  const res: any = await uploadTransactionReceipt(fd);
                  if (res?.data?.status === 1) {
                    const localUrl = file instanceof File ? URL.createObjectURL(file) : null;
                    setReceiptLocalPreview(localUrl);
                    setReceiptInfo({
                      ...res.data.payload.receiptMetadata,
                      receiptUrl: res.data.payload.receiptUrl,
                    });
                    message.success(res.data.msg);
                    onSuccess?.(res.data);
                  } else {
                    message.error(res?.data?.msg || "Upload failed");
                    onError?.(new Error("Upload failed"));
                  }
                } catch (err: any) {
                  message.error(err?.response?.data?.msg || "Receipt upload error");
                  onError?.(err);
                } finally {
                  setUploadingReceipt(false);
                }
              }}
            >
              <Button
                icon={<PaperClipOutlined />}
                loading={uploadingReceipt}
                block
                className="!rounded-lg w-full flex items-center justify-center overflow-hidden"
              >
                <span className="truncate">
                  {receiptInfo ? `Attached: ${receiptInfo.fileName}` : "Upload Receipt (PNG/JPG/PDF, max 2MB)"}
                </span>
              </Button>
            </Upload>
            {receiptInfo && (() => {
              const previewSrc = receiptLocalPreview || receiptInfo.receiptUrl;
              const isPdf = isPdfReceipt(receiptInfo);
              const sizeKb = receiptInfo.fileSize ? `${(receiptInfo.fileSize / 1024).toFixed(1)} KB` : "";
              return (
                <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
                  {!isPdf && previewSrc && !receiptImageError ? (
                    <img
                      src={previewSrc}
                      alt="Receipt preview"
                      onError={() => setReceiptImageError(true)}
                      className="max-h-36 w-full rounded-md object-contain bg-white"
                    />
                  ) : (
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isPdf ? (
                        <FilePdfOutlined className="text-red-500 text-xl shrink-0" />
                      ) : (
                        <PaperClipOutlined className="text-blue-500 text-lg shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-gray-800 truncate">
                          {receiptInfo.fileName || "Attached receipt"}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {isPdf ? "PDF Document" : "Attachment"}
                          {sizeKb ? ` • ${sizeKb}` : ""}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                    {previewSrc ? (
                      <a
                        href={previewSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                      >
                        <EyeOutlined /> {isPdf ? "Open PDF" : "Open Full Preview"}
                      </a>
                    ) : (
                      <span className="text-gray-400">Preview stored as metadata</span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptInfo(null);
                        setReceiptLocalPreview(null);
                        setReceiptImageError(false);
                      }}
                      className="inline-flex items-center gap-1 text-red-500 hover:text-red-700"
                    >
                      <CloseCircleOutlined /> Remove
                    </button>
                  </div>
                </div>
              );
            })()}
          </Form.Item>
        </Form>
      </Drawer>

      {/* Custom Category Manager Modal */}
      <Modal
        title="Manage Categories"
        open={catModalOpen}
        onCancel={() => setCatModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setCatModalOpen(false)}>
            Close
          </Button>,
        ]}
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="New category name..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <Select
              value={newCatType}
              onChange={setNewCatType}
              className="w-32"
              options={[
                { label: "Expense", value: "expense" },
                { label: "Income", value: "income" },
              ]}
            />
            <Button type="primary" onClick={handleCreateCategory} className="!bg-blue-600">
              Add
            </Button>
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase mb-2">Your Custom Categories</div>
            {customCategories.length === 0 ? (
              <p className="text-xs text-gray-400">No custom categories created yet.</p>
            ) : (
              <div className="space-y-1.5">
                {customCategories.map((c) => (
                  <div key={c._id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50 border border-gray-100">
                    <span className="text-sm font-medium">
                      {c.icon} {c.name} <Tag className="ml-1 text-[10px]">{c.type}</Tag>
                    </span>
                    <Popconfirm
                      title="Delete custom category?"
                      description="Are you sure you want to delete this custom category?"
                      okText="Delete"
                      cancelText="Cancel"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => handleDeleteCategory(c._id)}
                    >
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                      />
                    </Popconfirm>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        title="Import Transactions from CSV"
        open={importModalOpen}
        onCancel={() => setImportModalOpen(false)}
        onOk={handleImportCSV}
        confirmLoading={importing}
        okText="Import CSV"
        width={600}
      >
        <div className="space-y-3">
          <p className="text-xs text-gray-500">
            Expected CSV columns: <code>Date,Type,Category,PaymentMethod,Amount,Description</code> (Date format: <code>YYYY-MM-DD</code>). Duplicate transactions on the same day with matching type, category, and amount are automatically skipped.
          </p>
          <Upload
            accept=".csv"
            showUploadList={false}
            beforeUpload={(file) => {
              const reader = new FileReader();
              reader.onload = (e) => setCsvText(String(e.target?.result || ""));
              reader.readAsText(file);
              return false;
            }}
          >
            <Button icon={<UploadOutlined />}>Load .CSV File</Button>
          </Upload>
          <Input.TextArea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={"Date,Type,Category,PaymentMethod,Amount,Description\n2026-12-01,expense,Food,UPI,450,Lunch"}
            className="font-mono text-xs"
          />
          {importReport && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-100 text-xs space-y-1">
              <div><strong>Imported:</strong> {importReport.imported}</div>
              <div><strong>Duplicates Skipped:</strong> {importReport.duplicates}</div>
              {importReport.errors?.length > 0 && (
                <div className="text-rose-600">
                  <strong>Errors:</strong> {importReport.errors.join("; ")}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Transactions;
