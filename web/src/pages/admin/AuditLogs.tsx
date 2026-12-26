import React, { useEffect, useState, useCallback } from "react";
import {
  Table,
  Card,
  Select,
  Tag,
  Button,
  Space,
  Typography,
  Modal,
  Tooltip,
  message,
} from "antd";
import {
  AuditOutlined,
  ReloadOutlined,
  EyeOutlined,
  FilterOutlined,
} from "@ant-design/icons";
import { getAdminAuditLogs } from "../user/service";

const { Title, Paragraph } = Typography;
const { Option } = Select;

interface AuditLogEntry {
  _id: string;
  userId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  status: string;
  createdAt: string;
  metadata?: any;
}

const AuditLogs: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(false);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(15);
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Metadata inspection modal
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await getAdminAuditLogs({
        page,
        pageSize,
        action: actionFilter,
        actorRole: roleFilter,
        status: statusFilter,
      });
      if (res?.data?.status === 1) {
        setLogs(res.data.payload.list || []);
        setTotal(res.data.payload.total || 0);
      } else {
        message.error(res?.data?.msg || "Failed to load audit logs");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error loading audit logs");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, actionFilter, roleFilter, statusFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const getActionColor = (action: string) => {
    if (action.includes("delete")) return "red";
    if (action.includes("create") || action.includes("registered") || action.includes("saved")) return "green";
    if (action.includes("login") || action.includes("auth")) return "blue";
    if (action.includes("admin")) return "purple";
    if (action.includes("ai")) return "magenta";
    return "default";
  };

  const handleViewMetadata = (log: AuditLogEntry) => {
    setSelectedLog(log);
    setModalVisible(true);
  };

  const columns = [
    {
      title: "Timestamp",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 180,
      render: (val: string) => (
        <span className="text-xs font-mono text-gray-600">
          {val ? new Date(val).toLocaleString() : "—"}
        </span>
      ),
    },
    {
      title: "Actor",
      key: "actor",
      width: 150,
      render: (_: any, record: AuditLogEntry) => (
        <div className="flex items-center gap-1.5">
          <Tag
            color={record.actorRole === "admin" ? "purple" : "cyan"}
            className="text-[10px] uppercase font-bold"
          >
            {record.actorRole}
          </Tag>
          <span className="text-xs font-mono text-gray-500 truncate max-w-[90px]">
            {record.userId || "system"}
          </span>
        </div>
      ),
    },
    {
      title: "Action",
      dataIndex: "action",
      key: "action",
      render: (action: string) => (
        <Tag color={getActionColor(action)} className="font-medium text-xs">
          {action.replace(/_/g, " ")}
        </Tag>
      ),
    },
    {
      title: "Entity",
      key: "entity",
      width: 180,
      render: (_: any, record: AuditLogEntry) => (
        <div className="text-xs">
          <span className="font-semibold text-gray-800 capitalize">{record.entityType}</span>
          {record.entityId && (
            <span className="text-gray-400 font-mono ml-1">
              ({record.entityId.slice(0, 8)}...)
            </span>
          )}
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => (
        <Tag color={status === "success" ? "success" : "error"} className="capitalize text-xs">
          {status}
        </Tag>
      ),
    },
    {
      title: "Details",
      key: "details",
      width: 90,
      render: (_: any, record: AuditLogEntry) => (
        <Tooltip title="View Event Payload">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewMetadata(record)}
            className="text-gray-500 hover:text-blue-600"
          >
            Inspect
          </Button>
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <AuditOutlined className="text-base" />
            </span>
            <Title level={4} className="!m-0 !font-bold text-gray-900">
              Platform Audit Logs
            </Title>
            <Tag color="amber" className="font-semibold">
              {total} Total Events
            </Tag>
          </div>
          <Paragraph className="!mb-0 !mt-1 text-xs text-gray-500">
            Immutable application activity log capturing authentication events, transaction changes, budget updates, AI analysis requests, and administrative actions.
          </Paragraph>
        </div>
        <Button
          icon={<ReloadOutlined />}
          onClick={fetchLogs}
          loading={loading}
          className="rounded-lg shadow-xs"
        >
          Refresh
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <FilterOutlined className="text-gray-400" />
            <span className="text-xs font-medium text-gray-500">Action:</span>
            <Select
              value={actionFilter}
              onChange={(val) => {
                setActionFilter(val);
                setPage(1);
              }}
              className="w-48"
            >
              <Option value="all">All Actions</Option>
              <Option value="login_success">Login Success</Option>
              <Option value="register_success">Register Success</Option>
              <Option value="create_transaction">Create Transaction</Option>
              <Option value="delete_transaction">Delete Transaction</Option>
              <Option value="save_budget">Save Budget</Option>
              <Option value="delete_budget">Delete Budget</Option>
              <Option value="ai_analysis_generated">AI Analysis</Option>
              <Option value="admin_updated_user">Admin User Update</Option>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500">Role:</span>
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

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500">Status:</span>
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              className="w-32"
            >
              <Option value="all">All Status</Option>
              <Option value="success">Success</Option>
              <Option value="error">Error</Option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Logs Table */}
      <Card className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        <Table
          dataSource={logs}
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
            showTotal: (tot) => `Total ${tot} audit entries`,
            showSizeChanger: true,
          }}
          scroll={{ x: 800 }}
          locale={{ emptyText: "No audit logs matching this filter." }}
        />
      </Card>

      {/* Metadata Detail Modal */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <AuditOutlined className="text-blue-600" />
            <span>Audit Log Event Details</span>
          </div>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setModalVisible(false)}>
            Close
          </Button>,
        ]}
        width={600}
      >
        {selectedLog && (
          <div className="space-y-3 py-2 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200/70">
              <div>
                <span className="text-gray-400 block">Log ID:</span>
                <span className="font-mono text-gray-800">{selectedLog._id}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Timestamp:</span>
                <span className="font-mono text-gray-800">
                  {new Date(selectedLog.createdAt).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Actor Role / User ID:</span>
                <span className="font-medium text-gray-800">
                  {selectedLog.actorRole.toUpperCase()} ({selectedLog.userId})
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Target Entity:</span>
                <span className="font-medium text-gray-800">
                  {selectedLog.entityType} ({selectedLog.entityId || "N/A"})
                </span>
              </div>
            </div>

            <div>
              <span className="font-semibold text-gray-700 block mb-1">
                Event Payload / Metadata:
              </span>
              <pre className="bg-slate-900 text-emerald-400 p-4 rounded-xl text-xs font-mono overflow-x-auto max-h-64">
                {JSON.stringify(selectedLog.metadata || {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AuditLogs;
