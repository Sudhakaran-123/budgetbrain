import React, { useEffect, useState, useCallback } from "react";
import {
  Card,
  Table,
  Tag,
  Button,
  Select,
  Input,
  Space,
  Typography,
  Modal,
  Popconfirm,
  message,
} from "antd";
import {
  BugOutlined,
  ReloadOutlined,
  SearchOutlined,
  DeleteOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import { clearAdminServerLogs, getAdminServerLogs } from "../user/service";

const { Title, Paragraph } = Typography;

const ServerLogs: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState<any>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await getAdminServerLogs({
        page,
        pageSize: 15,
        level,
        search,
      });
      if (res?.data?.status === 1) {
        setLogs(res.data.payload.list || []);
        setTotal(res.data.payload.total || 0);
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to load server error logs");
    } finally {
      setLoading(false);
    }
  }, [page, level, search]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleClear = async () => {
    try {
      const res: any = await clearAdminServerLogs();
      if (res?.data?.status === 1) {
        message.success("Server error logs cleared");
        fetchLogs();
      }
    } catch {
      message.error("Failed to clear server logs");
    }
  };

  const columns = [
    {
      title: "Timestamp",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 175,
      render: (val: string) => (
        <span className="text-xs font-mono text-gray-500">
          {val ? new Date(val).toLocaleString() : "—"}
        </span>
      ),
    },
    {
      title: "Level",
      dataIndex: "level",
      key: "level",
      width: 95,
      render: (lvl: string) => (
        <Tag color={lvl === "error" ? "red" : lvl === "warning" ? "orange" : "blue"} className="uppercase text-[10px] font-bold">
          {lvl}
        </Tag>
      ),
    },
    {
      title: "Source",
      dataIndex: "source",
      key: "source",
      width: 130,
      render: (s: string) => <Tag color="purple">{s}</Tag>,
    },
    {
      title: "Endpoint",
      dataIndex: "endpoint",
      key: "endpoint",
      width: 190,
      render: (ep: string) => <span className="font-mono text-xs text-gray-600">{ep || "—"}</span>,
    },
    {
      title: "Status",
      dataIndex: "statusCode",
      key: "statusCode",
      width: 80,
      render: (code: number) => <Tag color={code >= 500 ? "error" : "warning"}>{code}</Tag>,
    },
    {
      title: "Error Message",
      dataIndex: "message",
      key: "message",
      render: (msg: string) => (
        <span className="text-xs text-gray-800 line-clamp-2">{msg}</span>
      ),
    },
    {
      title: "Inspect",
      key: "inspect",
      width: 90,
      render: (_: any, r: any) => (
        <Button
          type="text"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedLog(r)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
              <BugOutlined />
            </span>
            <Title level={4} className="!m-0 !font-bold text-gray-900">
              Server Error Logs
            </Title>
            <Tag color="red" className="font-semibold">
              {total} Errors Logged
            </Tag>
          </div>
          <Paragraph className="!mb-0 !mt-1 text-xs text-gray-500">
            Captures backend exceptions, Gemini AI API errors (404 / 503 / 429), and service failures without exposing API keys or secrets.
          </Paragraph>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchLogs} loading={loading}>
            Refresh
          </Button>
          {logs.length > 0 && (
            <Popconfirm
              title="Clear server error logs?"
              description="Are you sure you want to archive all server error logs?"
              okText="Clear"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
              onConfirm={handleClear}
            >
              <Button danger icon={<DeleteOutlined />}>
                Clear Logs
              </Button>
            </Popconfirm>
          )}
        </Space>
      </div>

      <Card className="rounded-2xl border border-gray-200/80 shadow-xs">
        <Space wrap>
          <Input
            placeholder="Search source, endpoint, or error..."
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            allowClear
            className="w-72"
          />
          <Select
            value={level}
            onChange={(v) => {
              setLevel(v);
              setPage(1);
            }}
            className="w-36"
            options={[
              { label: "All Levels", value: "all" },
              { label: "Error Only", value: "error" },
              { label: "Warning Only", value: "warning" },
            ]}
          />
        </Space>
      </Card>

      <Card className="rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        <Table
          dataSource={logs}
          columns={columns}
          rowKey="_id"
          loading={loading}
          pagination={{
            current: page,
            pageSize: 15,
            total,
            onChange: setPage,
          }}
          scroll={{ x: 850 }}
          locale={{ emptyText: "No server error logs recorded." }}
        />
      </Card>

      <Modal
        title="Server Error Log Details"
        open={!!selectedLog}
        onCancel={() => setSelectedLog(null)}
        footer={[
          <Button key="close" type="primary" onClick={() => setSelectedLog(null)}>
            Close
          </Button>,
        ]}
        width={650}
      >
        {selectedLog && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200/70">
              <div><strong>Source:</strong> {selectedLog.source}</div>
              <div><strong>Status Code:</strong> {selectedLog.statusCode}</div>
              <div><strong>Endpoint:</strong> {selectedLog.endpoint || "—"}</div>
              <div><strong>Time:</strong> {new Date(selectedLog.createdAt).toLocaleString()}</div>
            </div>
            <div>
              <strong>Full Error Message:</strong>
              <pre className="mt-1 bg-slate-900 text-rose-300 p-4 rounded-xl text-xs font-mono whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
                {selectedLog.message}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ServerLogs;
