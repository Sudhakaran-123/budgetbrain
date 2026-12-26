import React, { useEffect, useState, useCallback } from "react";
import {
  Table,
  Card,
  Input,
  Select,
  Tag,
  Switch,
  Button,
  Space,
  Avatar,
  Typography,
  message,
  Popconfirm,
  Modal,
  Form,
  Tooltip,
} from "antd";
import {
  SearchOutlined,
  ReloadOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  EditOutlined,
  TeamOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { getAdminUsers, updateAdminUser } from "../user/service";
import { useAuth } from "../../context/AuthContext";

const { Title, Paragraph } = Typography;
const { Option } = Select;

interface AdminUserData {
  _id: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
  currency: string;
  createdAt: string;
  totalTransactions: number;
  totalBudgets: number;
}

const UserManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user: currentAdmin } = useAuth();
  const [loading, setLoading] = useState<boolean>(false);
  const [users, setUsers] = useState<AdminUserData[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [search, setSearch] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Edit Role Modal State
  const [roleModalVisible, setRoleModalVisible] = useState<boolean>(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserData | null>(null);
  const [roleSubmitting, setRoleSubmitting] = useState<boolean>(false);
  const [form] = Form.useForm();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await getAdminUsers({
        page,
        pageSize,
        search,
        role: roleFilter,
        status: statusFilter,
      });
      if (res?.data?.status === 1) {
        setUsers(res.data.payload.list || []);
        setTotal(res.data.payload.total || 0);
      } else {
        message.error(res?.data?.msg || "Failed to load users");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error loading users");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, roleFilter, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleStatus = async (userRecord: AdminUserData, checked: boolean) => {
    if (userRecord._id === currentAdmin?._id) {
      message.warning("You cannot deactivate your own administrative account.");
      return;
    }
    try {
      const res: any = await updateAdminUser({
        userId: userRecord._id,
        isActive: checked,
      });
      if (res?.data?.status === 1) {
        message.success(
          `User account ${checked ? "activated" : "deactivated"} successfully`
        );
        fetchUsers();
      } else {
        message.error(res?.data?.msg || "Failed to update account status");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error updating status");
    }
  };

  const handleOpenRoleModal = (userRecord: AdminUserData) => {
    setSelectedUser(userRecord);
    form.setFieldsValue({ role: userRecord.role });
    setRoleModalVisible(true);
  };

  const handleSaveRole = async () => {
    if (!selectedUser) return;
    try {
      const values = await form.validateFields();
      setRoleSubmitting(true);
      const res: any = await updateAdminUser({
        userId: selectedUser._id,
        role: values.role,
      });
      if (res?.data?.status === 1) {
        message.success("User role updated successfully");
        setRoleModalVisible(false);
        fetchUsers();
      } else {
        message.error(res?.data?.msg || "Failed to update user role");
      }
    } catch (err: any) {
      if (err?.response?.data?.msg) {
        message.error(err.response.data.msg);
      }
    } finally {
      setRoleSubmitting(false);
    }
  };

  const columns = [
    {
      title: "User",
      key: "user",
      render: (_: any, record: AdminUserData) => (
        <div className="flex items-center gap-3">
          <Avatar
            size="large"
            className="!bg-gradient-to-tr !from-blue-600 !to-indigo-600 !text-white !font-bold shrink-0"
          >
            {(record.fullName || record.email || "U")[0].toUpperCase()}
          </Avatar>
          <div className="min-w-0">
            <div className="font-semibold text-gray-900 leading-tight">
              {record.fullName}
              {record._id === currentAdmin?._id && (
                <Tag color="cyan" className="ml-2 text-[10px]">
                  You
                </Tag>
              )}
            </div>
            <div className="text-xs text-gray-400 font-mono">{record.email}</div>
            <div className="text-[10px] text-gray-400 font-mono">ID: {record._id}</div>
          </div>
        </div>
      ),
    },
    {
      title: "Role",
      dataIndex: "role",
      key: "role",
      width: 120,
      render: (role: string, record: AdminUserData) => (
        <div className="flex items-center gap-1.5">
          <Tag
            color={role === "admin" ? "purple" : "default"}
            className="uppercase text-xs font-bold"
          >
            {role === "admin" ? (
              <span className="flex items-center gap-1">
                <SafetyCertificateOutlined /> ADMIN
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <UserOutlined /> USER
              </span>
            )}
          </Tag>
          <Tooltip title="Modify Role">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined className="text-xs text-gray-400 hover:text-blue-600" />}
              onClick={() => handleOpenRoleModal(record)}
            />
          </Tooltip>
        </div>
      ),
    },
    {
      title: "Account Status",
      dataIndex: "isActive",
      key: "isActive",
      width: 140,
      render: (isActive: boolean, record: AdminUserData) => {
        const isSelf = record._id === currentAdmin?._id;
        return (
          <div className="flex items-center gap-2">
            <Popconfirm
              title={
                isActive
                  ? "Deactivate this user account?"
                  : "Activate this user account?"
              }
              description={
                isActive
                  ? "Deactivated users cannot log in or access protected APIs."
                  : "The user will regain login access immediately."
              }
              onConfirm={() => handleToggleStatus(record, !isActive)}
              disabled={isSelf}
              okText="Yes"
              cancelText="No"
            >
              <Switch
                checked={isActive}
                disabled={isSelf}
                size="small"
                className={isActive ? "!bg-emerald-500" : "!bg-gray-300"}
              />
            </Popconfirm>
            <span
              className={`text-xs font-medium ${
                isActive ? "text-emerald-600" : "text-gray-400"
              }`}
            >
              {isActive ? "Active" : "Disabled"}
            </span>
          </div>
        );
      },
    },
    {
      title: "Activity Records",
      key: "records",
      width: 180,
      render: (_: any, record: AdminUserData) => (
        <div className="text-xs space-y-0.5">
          <div className="text-gray-700">
            <span className="font-semibold text-gray-900">{record.totalTransactions}</span> transactions
          </div>
          <div className="text-gray-500">
            <span className="font-semibold text-gray-900">{record.totalBudgets}</span> monthly budgets
          </div>
        </div>
      ),
    },
    {
      title: "Registered",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 120,
      render: (val: string) => (
        <span className="text-xs text-gray-500">
          {val ? new Date(val).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      title: "Details",
      key: "details",
      width: 120,
      render: (_: any, record: AdminUserData) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/admin/users/${record._id}`)}
          className="font-medium !px-0"
        >
          View Activity
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <TeamOutlined className="text-base" />
            </span>
            <Title level={4} className="!m-0 !font-bold text-gray-900">
              User Management
            </Title>
            <Tag color="blue" className="font-semibold">
              {total} Total Users
            </Tag>
          </div>
          <Paragraph className="!mb-0 !mt-1 text-xs text-gray-500">
            Manage user accounts, assign role permissions, and control access. User transactions and personal financial balances remain private and isolated to each user.
          </Paragraph>
        </div>
        <Button
          icon={<ReloadOutlined />}
          onClick={fetchUsers}
          loading={loading}
          className="rounded-lg shadow-xs"
        >
          Refresh
        </Button>
      </div>

      {/* Filter and Search Controls */}
      <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <Input
            placeholder="Search by full name, email, or user ID..."
            prefix={<SearchOutlined className="text-gray-400" />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            allowClear
            className="w-full md:max-w-md rounded-lg"
          />

          <div className="flex items-center gap-2 w-full md:w-auto">
            <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Role:</span>
            <Select
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val);
                setPage(1);
              }}
              className="w-32"
            >
              <Option value="all">All Roles</Option>
              <Option value="user">User</Option>
              <Option value="admin">Admin</Option>
            </Select>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <span className="text-xs font-medium text-gray-500 whitespace-nowrap">Status:</span>
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              className="w-32"
            >
              <Option value="all">All Status</Option>
              <Option value="active">Active</Option>
              <Option value="inactive">Disabled</Option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Users Table */}
      <Card className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        <Table
          dataSource={users}
          columns={columns}
          rowKey="_id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
            showTotal: (tot) => `Total ${tot} accounts`,
            showSizeChanger: true,
          }}
          scroll={{ x: 800 }}
          locale={{ emptyText: "No users matched the criteria." }}
        />
      </Card>

      {/* Edit Role Modal */}
      <Modal
        title="Change Account Role"
        open={roleModalVisible}
        onCancel={() => setRoleModalVisible(false)}
        onOk={handleSaveRole}
        confirmLoading={roleSubmitting}
        okText="Update Role"
        destroyOnClose
      >
        <div className="py-2">
          <Paragraph className="text-xs text-gray-500">
            Updating the role for{" "}
            <span className="font-semibold text-gray-800">{selectedUser?.fullName}</span> (
            <span className="font-mono text-gray-600">{selectedUser?.email}</span>).
          </Paragraph>

          <Form form={form} layout="vertical">
            <Form.Item
              name="role"
              label="Account Role"
              rules={[{ required: true, message: "Please select an account role" }]}
            >
              <Select>
                <Option value="user">User (Standard Access)</Option>
                <Option value="admin">Admin (System Access &amp; User Management)</Option>
              </Select>
            </Form.Item>
          </Form>

          {selectedUser?._id === currentAdmin?._id && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
              Note: You cannot demote your own administrator account.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default UserManagement;
