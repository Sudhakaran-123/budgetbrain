import React, { useEffect, useState } from "react";
import {
  Row,
  Col,
  Card,
  Tag,
  Button,
  Typography,
  Space,
  Spin,
  Alert,
  Divider,
} from "antd";
import {
  HeartOutlined,
  ReloadOutlined,
  DatabaseOutlined,
  RobotOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  SafetyCertificateOutlined,
  CodeOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { getAdminSystemHealth } from "../user/service";

const { Title, Paragraph, Text } = Typography;

interface SystemHealthData {
  database: {
    name: string;
    status: string;
    collections: string[];
  };
  aiService: {
    baseUrl: string;
    configuredModel: string;
    status: string;
    installedModels: string[];
  };
  timestamp: string;
}

const SystemHealth: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const res: any = await getAdminSystemHealth();
      if (res?.data?.status === 1) {
        setHealth(res.data.payload);
      } else {
        setError(res?.data?.msg || "Failed to fetch health status");
      }
    } catch (err: any) {
      setError(err?.response?.data?.msg || "Network error fetching health status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const isDbOnline = health?.database?.status === "Connected";
  const isAiOnline = health?.aiService?.status === "Online";

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <HeartOutlined className="text-base" />
            </span>
            <Title level={4} className="!m-0 !font-bold text-gray-900">
              System Health &amp; Diagnostics
            </Title>
            <Tag color={isDbOnline && isAiOnline ? "success" : "warning"} className="font-bold">
              {isDbOnline && isAiOnline ? "ALL SYSTEMS OPERATIONAL" : "DEGRADED / CHECK REQUIRED"}
            </Tag>
          </div>
          <Paragraph className="!mb-0 !mt-1 text-xs text-gray-500">
            Real-time connectivity diagnostics for MongoDB Atlas / Local Database and the local Ollama Llama 3 engine.
          </Paragraph>
        </div>
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchHealth}
            loading={loading}
            className="rounded-lg shadow-xs"
          >
            Run Diagnostic Ping
          </Button>
        </Space>
      </div>

      {error && (
        <Alert
          message="Diagnostic Warning"
          description={error}
          type="warning"
          showIcon
          className="rounded-xl shadow-xs"
        />
      )}

      {loading && !health ? (
        <div className="flex items-center justify-center py-20">
          <Spin size="large" tip="Running system diagnostic checks..." />
        </div>
      ) : (
        <Row gutter={[16, 16]}>
          {/* MongoDB Diagnostic Card */}
          <Col xs={24} lg={12}>
            <Card
              className="rounded-2xl border border-gray-200/80 shadow-xs h-full"
              title={
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DatabaseOutlined className="text-emerald-600 text-lg" />
                    <span className="font-bold text-gray-900">MongoDB Database</span>
                  </div>
                  {isDbOnline ? (
                    <Tag icon={<CheckCircleFilled />} color="success">
                      Connected
                    </Tag>
                  ) : (
                    <Tag icon={<CloseCircleFilled />} color="error">
                      Disconnected
                    </Tag>
                  )}
                </div>
              }
            >
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200/70">
                  <div>
                    <span className="text-gray-400 block mb-0.5">Database Name:</span>
                    <span className="font-mono font-bold text-gray-800">
                      {health?.database?.name || "bb"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-0.5">Connection State:</span>
                    <span className={`font-semibold ${isDbOnline ? "text-emerald-600" : "text-rose-600"}`}>
                      {health?.database?.status}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="font-bold text-gray-800 block mb-2">
                    Active Collections Inventory:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {health?.database?.collections && health.database.collections.length > 0 ? (
                      health.database.collections.map((col) => (
                        <Tag key={col} color="blue" className="px-2.5 py-1 font-mono text-xs">
                          {col}
                        </Tag>
                      ))
                    ) : (
                      <span className="text-gray-400">No collections detected</span>
                    )}
                  </div>
                </div>

                <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 text-blue-900">
                  <p className="font-semibold mb-1 flex items-center gap-1">
                    <SafetyCertificateOutlined /> Data Isolation Standard
                  </p>
                  <p className="text-gray-600 m-0">
                    All document operations strictly filter by <code>userId</code>. Administrators cannot view personal transaction details or account ledgers from other users.
                  </p>
                </div>
              </div>
            </Card>
          </Col>

          {/* Ollama Local AI Diagnostic Card */}
          <Col xs={24} lg={12}>
            <Card
              className="rounded-2xl border border-gray-200/80 shadow-xs h-full"
              title={
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RobotOutlined className="text-purple-600 text-lg" />
                    <span className="font-bold text-gray-900">Local Ollama AI Service</span>
                  </div>
                  {isAiOnline ? (
                    <Tag icon={<CheckCircleFilled />} color="purple">
                      Online (Llama 3)
                    </Tag>
                  ) : (
                    <Tag icon={<CloseCircleFilled />} color="default">
                      Offline
                    </Tag>
                  )}
                </div>
              }
            >
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200/70">
                  <div>
                    <span className="text-gray-400 block mb-0.5">Ollama Endpoint:</span>
                    <span className="font-mono font-bold text-gray-800">
                      {health?.aiService?.baseUrl || "http://localhost:11434"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-0.5">Configured Model:</span>
                    <span className="font-mono font-bold text-purple-700">
                      {health?.aiService?.configuredModel || "llama3"}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="font-bold text-gray-800 block mb-2">
                    Locally Installed Models:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {health?.aiService?.installedModels && health.aiService.installedModels.length > 0 ? (
                      health.aiService.installedModels.map((m) => (
                        <Tag key={m} color="purple" className="px-2.5 py-1 font-mono text-xs">
                          {m}
                        </Tag>
                      ))
                    ) : (
                      <span className="text-gray-400 italic">
                        {isAiOnline ? "None reported" : "Service unreachable — start Ollama to inspect"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between text-slate-400 border-b border-slate-700 pb-1 mb-2">
                    <span className="flex items-center gap-1">
                      <CodeOutlined /> CLI Setup Quick Reference
                    </span>
                    <ThunderboltOutlined className="text-amber-400" />
                  </div>
                  <div><span className="text-emerald-400">$</span> ollama serve</div>
                  <div><span className="text-emerald-400">$</span> ollama pull llama3</div>
                  <div><span className="text-emerald-400">$</span> ollama run llama3</div>
                </div>
              </div>
            </Card>
          </Col>
        </Row>
      )}

      {/* Footer Diagnostic Metadata */}
      {health?.timestamp && (
        <div className="text-center text-xs text-gray-400">
          Last health check executed: {new Date(health.timestamp).toLocaleString()}
        </div>
      )}
    </div>
  );
};

export default SystemHealth;
