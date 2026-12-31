import { useEffect, useState } from "react";
import {
  Card,
  Button,
  Select,
  Tag,
  Row,
  Col,
  Alert,
  Spin,
  Collapse,
  Typography,
  message,
  Progress,
  Tooltip,
  Checkbox,
  Input,
} from "antd";
import {
  RobotOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  BulbOutlined,
  WarningOutlined,
  CodeOutlined,
  ThunderboltOutlined,
  CopyOutlined,
  ReloadOutlined,
  SparklesOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { analyzeSpending, askAIFinancialQuestion, getSavedAIAnalysis } from "./service";
import { useAuth } from "../../context/AuthContext";

const { Text, Paragraph } = Typography;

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

// Formatter to render Markdown text cleanly with rich badges, bolding, and lists
const FormattedAIResponse = ({ content }: { content: string }) => {
  if (!content) return null;

  // Split into paragraphs / lines
  const lines = content.split("\n");

  return (
    <div className="space-y-3 text-gray-800 leading-relaxed text-sm">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={index} className="h-1.5" />;
        }

        // Section Headers like **Insights:** or **Practical Tips:**
        if (
          trimmed.startsWith("**") &&
          trimmed.endsWith("**") &&
          !trimmed.includes(". ")
        ) {
          const headerText = trimmed.replace(/\*\*/g, "");
          const isTips = headerText.toLowerCase().includes("tip");
          return (
            <div
              key={index}
              className="pt-2 pb-1 flex items-center gap-2 border-b border-gray-100"
            >
              <span className="text-base">{isTips ? "💡" : "🔍"}</span>
              <h4 className="font-bold text-gray-900 text-base tracking-tight">
                {headerText}
              </h4>
            </div>
          );
        }

        // Numbered list items like: 1. **Transport is a significant expense:** You're spending...
        const numberedMatch = trimmed.match(/^(\d+)\.\s+(\*\*.*?\*\*:?)(.*)$/);
        if (numberedMatch) {
          const num = numberedMatch[1];
          const boldTitle = numberedMatch[2].replace(/\*\*/g, "");
          const restText = numberedMatch[3];
          return (
            <div
              key={index}
              className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-50/80 border border-gray-100 transition hover:bg-gray-50"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold text-xs mt-0.5">
                {num}
              </span>
              <div className="flex-1">
                <span className="font-semibold text-gray-900">{boldTitle}</span>
                <span className="text-gray-700 ml-1.5">{restText}</span>
              </div>
            </div>
          );
        }

        // Regular bullet points like: - **Point:** text
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          const bulletContent = trimmed.substring(2);
          const parts = bulletContent.split("**");
          return (
            <div key={index} className="flex items-start gap-2.5 pl-2">
              <span className="text-blue-500 font-bold mt-0.5">•</span>
              <p className="flex-1 text-gray-700">
                {parts.map((p, i) =>
                  i % 2 === 1 ? (
                    <strong key={i} className="font-semibold text-gray-900">
                      {p}
                    </strong>
                  ) : (
                    p
                  )
                )}
              </p>
            </div>
          );
        }

        // Default paragraph with bold parts formatted
        const boldParts = trimmed.split("**");
        return (
          <p key={index} className="text-gray-700">
            {boldParts.map((part, i) =>
              i % 2 === 1 ? (
                <strong key={i} className="font-semibold text-gray-900">
                  {part}
                </strong>
              ) : (
                part
              )
            )}
          </p>
        );
      })}
    </div>
  );
};

const AIInsights = () => {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  // Check if saved analysis exists for this period
  const fetchSavedInsight = async (m = selectedMonth, y = selectedYear) => {
    setInitialLoading(true);
    try {
      const res = await getSavedAIAnalysis({ month: m, year: y });
      if (res?.data?.status === 1 && res.data.payload?.hasSaved) {
        setAnalysisResult(res.data.payload);
      } else {
        setAnalysisResult(null);
      }
    } catch {
      setAnalysisResult(null);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedInsight(selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear]);

  const { user } = useAuth();
  const [aiConsent, setAiConsent] = useState<boolean>(!!user?.aiConsent);
  const [question, setQuestion] = useState<string>("");
  const [qaLoading, setQaLoading] = useState<boolean>(false);
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; a: string; provider: string }>>([]);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const res = await analyzeSpending({
        month: selectedMonth,
        year: selectedYear,
        aiConsent,
      });
      if (res?.data?.status === 1) {
        setAnalysisResult(res.data.payload);
        message.success("AI spending insights generated!");
      } else {
        message.error(res?.data?.msg || "Could not generate analysis");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Error running spending analysis");
    } finally {
      setLoading(false);
    }
  };

  const handleAskQuestion = async () => {
    if (!question.trim() || question.trim().length < 3) {
      message.warning("Please enter a question (at least 3 characters)");
      return;
    }
    setQaLoading(true);
    try {
      const res: any = await askAIFinancialQuestion({
        question: question.trim(),
        month: selectedMonth,
        year: selectedYear,
        aiConsent,
      });
      if (res?.data?.status === 1) {
        setQaHistory((prev) => [
          {
            q: res.data.payload.question,
            a: res.data.payload.answer,
            provider: res.data.payload.provider,
          },
          ...prev,
        ]);
        setQuestion("");
      } else {
        message.error(res?.data?.msg || "Could not generate answer");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Failed to ask AI");
    } finally {
      setQaLoading(false);
    }
  };

  const copyAnalysis = () => {
    const textToCopy =
      analysisResult?.aiInsights ||
      analysisResult?.insights?.aiInsights ||
      analysisResult?.summary ||
      analysisResult?.insights?.summary ||
      "";
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      message.success("AI analysis copied to clipboard!");
    }
  };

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

  const currentMonthName =
    monthOptions.find((m) => m.value === selectedMonth)?.label || "Selected Month";

  const isOllamaConnected =
    analysisResult?.insights?.ollamaStatus === "Connected" ||
    !!analysisResult?.insights?.aiInsights;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              AI Spending Insights
            </h1>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Ollama Llama 3 Active</span>
            </div>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Deterministic financial stats calculated in Python &amp; explained by your local Ollama AI model.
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
            icon={<ThunderboltOutlined />}
            loading={loading}
            onClick={handleAnalyze}
            className="!bg-gradient-to-r !from-blue-600 !to-indigo-600 hover:!from-blue-700 hover:!to-indigo-700 !h-10 !px-5 !rounded-lg !font-semibold shadow-md shadow-blue-500/20"
          >
            {analysisResult ? "Re-Analyze Spending" : "Analyze My Spending"}
          </Button>
        </div>
      </div>

      {/* Consent & Privacy Notice for Gemini / Local AI */}
      <Alert
        type="info"
        showIcon
        className="mb-6 !rounded-2xl"
        message={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="font-semibold text-xs">
              AI Privacy &amp; Consent Notice (Advisory Only — Not Financial Advice)
            </span>
            <Checkbox
              checked={aiConsent}
              onChange={(e) => setAiConsent(e.target.checked)}
              className="text-xs font-medium"
            >
              Allow anonymized stats for Google Gemini Free Tier
            </Checkbox>
          </div>
        }
        description={
          <span className="text-xs">
            Only anonymized monthly totals and category breakdowns are sent (no names, emails, or bank details). Note: The Google Gemini free tier may use submitted data to improve Google&apos;s products under its terms. Unchecked uses local Ollama or deterministic Python fallback.
          </span>
        }
      />

      {/* Interactive Conversational Q&A */}
      <Card
        title={
          <span className="font-bold text-gray-900 flex items-center gap-2 text-sm">
            <RobotOutlined className="text-blue-600" />
            Ask BudgetBrain AI About Your Spending ({currentMonthName} {selectedYear})
          </span>
        }
        className="mb-6 rounded-2xl border border-gray-200/80 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="e.g. Where did I spend the most this month? How can I reduce expenses?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onPressEnter={handleAskQuestion}
            className="!rounded-xl"
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={qaLoading}
            onClick={handleAskQuestion}
            className="!bg-blue-600 hover:!bg-blue-700 !rounded-xl font-medium"
          >
            Ask AI
          </Button>
        </div>

        {qaHistory.length > 0 && (
          <div className="mt-4 space-y-3">
            {qaHistory.map((item, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-gray-50 border border-gray-200/70 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-800">Q: {item.q}</span>
                  <Tag color="blue" className="text-[10px]">{item.provider}</Tag>
                </div>
                <p className="text-xs text-gray-700 whitespace-pre-line m-0">{item.a}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {loading ? (
        <Card className="rounded-2xl border border-gray-100 shadow-xs py-20 text-center">
          <div className="max-w-md mx-auto space-y-4">
            <Spin size="large" />
            <h3 className="text-lg font-bold text-gray-900 mt-4">
              Running Local AI Spending Analysis...
            </h3>
            <p className="text-sm text-gray-500">
              Querying MongoDB transactions, computing deterministic financial metrics, and invoking your local Ollama Llama 3 model.
            </p>
          </div>
        </Card>
      ) : initialLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Spin size="large" tip="Loading previous analysis..." />
        </div>
      ) : analysisResult ? (
        <div className="space-y-6">
          {/* Monthly Snapshot KPI */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={6}>
              <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-xs">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Monthly Income
                </span>
                <div className="text-2xl font-bold text-emerald-600 mt-1">
                  ₹{(analysisResult.stats?.monthlyIncome || 0).toLocaleString()}
                </div>
                <span className="text-[11px] text-gray-400 mt-1 block">
                  Earned in {analysisResult.stats?.monthName || currentMonthName}
                </span>
              </div>
            </Col>
            <Col xs={24} sm={6}>
              <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-xs">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Total Expenses
                </span>
                <div className="text-2xl font-bold text-gray-900 mt-1">
                  ₹{(analysisResult.stats?.monthlyExpenses || 0).toLocaleString()}
                </div>
                <span className="text-[11px] text-gray-400 mt-1 block">
                  {analysisResult.stats?.categoryBreakdown?.length || 0} active categories
                </span>
              </div>
            </Col>
            <Col xs={24} sm={6}>
              <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-xs">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Net Savings
                </span>
                <div
                  className={`text-2xl font-bold mt-1 ${
                    (analysisResult.stats?.savings || 0) >= 0 ? "text-blue-600" : "text-rose-600"
                  }`}
                >
                  ₹{(analysisResult.stats?.savings || 0).toLocaleString()}
                </div>
                <span className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                  <Tag
                    color={(analysisResult.stats?.savingsRate || 0) >= 20 ? "green" : "orange"}
                    className="!mr-0 font-medium text-[10px]"
                  >
                    {analysisResult.stats?.savingsRate || 0}% Savings Rate
                  </Tag>
                </span>
              </div>
            </Col>
            <Col xs={24} sm={6}>
              <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-xs">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  Top Spending Category
                </span>
                <div className="text-2xl font-bold text-purple-600 mt-1 flex items-center gap-1.5 truncate">
                  <span>{CATEGORY_ICONS[analysisResult.stats?.topCategory] || "📦"}</span>
                  <span>{analysisResult.stats?.topCategory || "None"}</span>
                </div>
                <span className="text-[11px] text-gray-400 mt-1 block">
                  ₹{(analysisResult.stats?.topCategoryAmount || 0).toLocaleString()} spent
                </span>
              </div>
            </Col>
          </Row>

          {/* MAIN AI OLLAMA INSIGHT CONTAINER */}
          <Card
            className="rounded-2xl border border-indigo-100/80 bg-gradient-to-b from-white via-indigo-50/20 to-white shadow-md shadow-indigo-500/5"
            styles={{ body: { padding: "28px" } }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20">
                  <RobotOutlined className="text-xl" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900 leading-tight">
                      {analysisResult.aiProvider || "AI Spending Analysis"}
                    </h3>
                    <Tag color="success" className="font-semibold !mr-0">
                      {analysisResult.ollamaStatus || "Ready"}
                    </Tag>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Analyzed on {analysisResult.createdAt ? new Date(analysisResult.createdAt).toLocaleDateString() : "Just now"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Tooltip title="Copy full AI insight">
                  <Button
                    icon={<CopyOutlined />}
                    onClick={copyAnalysis}
                    className="!rounded-lg"
                  >
                    Copy
                  </Button>
                </Tooltip>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={handleAnalyze}
                  className="!rounded-lg"
                >
                  Regenerate
                </Button>
              </div>
            </div>

            {/* AI Generated Text Display */}
            <div className="mt-6">
              {(analysisResult.aiInsights || analysisResult.insights?.aiInsights) ? (
                <div className="rounded-2xl bg-white p-6 border border-gray-200/80 shadow-xs">
                  <FormattedAIResponse
                    content={analysisResult.aiInsights || analysisResult.insights?.aiInsights}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <Alert
                    message={
                      analysisResult.aiReason
                        ? `External/local AI fallback (${analysisResult.aiReason}). Displaying deterministic Python analysis below:`
                        : "External/local AI is offline or not configured. Displaying deterministic Python analysis below:"
                    }
                    type="info"
                    showIcon
                    className="!rounded-xl"
                  />
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 text-sm space-y-3">
                    <p className="font-semibold m-0">
                      {analysisResult.summary || analysisResult.insights?.summary}
                    </p>
                    {(analysisResult.insights?.length > 0 || analysisResult.insights?.insights?.length > 0) && (
                      <ul className="list-disc pl-5 space-y-1 m-0 text-xs text-gray-700">
                        {(Array.isArray(analysisResult.insights)
                          ? analysisResult.insights
                          : analysisResult.insights?.insights || []
                        ).map((item: string, idx: number) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {(analysisResult.recommendations?.length > 0 || analysisResult.insights?.recommendations?.length > 0) && (
                      <div className="pt-2 border-t border-gray-200/70">
                        <span className="text-xs font-bold text-gray-800 block mb-1">
                          Practical Recommendations:
                        </span>
                        <ul className="list-disc pl-5 space-y-1 m-0 text-xs text-gray-700">
                          {(analysisResult.recommendations || analysisResult.insights?.recommendations || []).map(
                            (rec: string, idx: number) => (
                              <li key={idx}>{rec}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Budget Alerts & Category Breakdown Row */}
          <Row gutter={[16, 16]}>
            {/* Category Breakdown */}
            <Col xs={24} lg={12}>
              <Card
                title={
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">Category Spending Share</span>
                    <span className="text-xs text-gray-400 font-normal">
                      {analysisResult.stats?.monthName} {analysisResult.stats?.year}
                    </span>
                  </div>
                }
                className="rounded-2xl border border-gray-100 shadow-xs h-full"
              >
                {analysisResult.stats?.categoryBreakdown?.length === 0 ? (
                  <div className="py-6 text-center text-gray-400 text-sm">
                    No expense categories recorded.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {analysisResult.stats?.categoryBreakdown?.map((cat: any) => (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-gray-800 flex items-center gap-2">
                            <span>{CATEGORY_ICONS[cat.category] || "📦"}</span>
                            <span>{cat.category}</span>
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-gray-900">
                              ₹{Number(cat.amount).toLocaleString()}
                            </span>
                            <span className="text-xs text-gray-500 font-medium w-10 text-right">
                              {cat.percentage}%
                            </span>
                          </div>
                        </div>
                        <Progress
                          percent={cat.percentage}
                          showInfo={false}
                          size="small"
                          strokeColor={{ "0%": "#3b82f6", "100%": "#6366f1" }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            {/* Budget Variance & Alerts */}
            <Col xs={24} lg={12}>
              <Card
                title={
                  <div className="flex items-center gap-2">
                    <WarningOutlined className="text-amber-500" />
                    <span className="font-bold text-gray-900">Budget Thresholds & Warnings</span>
                  </div>
                }
                className="rounded-2xl border border-gray-100 shadow-xs h-full"
              >
                {analysisResult.stats?.budgetAlerts?.length === 0 ? (
                  <div className="py-8 text-center text-gray-600 space-y-2">
                    <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-full bg-emerald-50 text-emerald-600 text-xl">
                      <CheckCircleOutlined />
                    </div>
                    <p className="font-semibold text-gray-800 text-sm">
                      All category budgets are in healthy standing!
                    </p>
                    <p className="text-xs text-gray-400">
                      No category exceeded 80% of its planned budget limit for this period.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {analysisResult.stats?.budgetAlerts?.map((alertMsg: string, i: number) => (
                      <Alert
                        key={i}
                        message={alertMsg}
                        type={alertMsg.includes("exceeded") ? "error" : "warning"}
                        showIcon
                        className="!rounded-xl"
                      />
                    ))}
                  </div>
                )}
              </Card>
            </Col>
          </Row>

          {/* Technical Prompt Preview for Transparency */}
          <Collapse
            className="!rounded-2xl !bg-white !border-gray-200/80 shadow-xs"
            items={[
              {
                key: "1",
                label: (
                  <span className="font-semibold text-gray-700 flex items-center gap-2 text-xs">
                    <CodeOutlined className="text-blue-600" />
                    <span>View Exact Anonymized Prompt Data Fed to AI</span>
                    <Tag color="default" className="text-[10px]">
                      Deterministic Input
                    </Tag>
                  </span>
                ),
                children: (
                  <pre className="p-4 rounded-xl bg-gray-900 text-emerald-400 font-mono text-xs overflow-x-auto">
                    {analysisResult.promptPreview || analysisResult.insights?.promptPreview}
                  </pre>
                ),
              },
            ]}
          />
        </div>
      ) : (
        <Card className="rounded-2xl border border-gray-100 shadow-xs py-16 text-center">
          <div className="max-w-md mx-auto space-y-4">
            <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25 text-3xl">
              <RobotOutlined />
            </div>
            <h3 className="text-xl font-bold text-gray-900">
              Ready to generate spending insights?
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Your local Ollama model will analyze your income, categorize expenses, review budget thresholds, and generate 3 custom insights with 2 actionable tips for {currentMonthName} {selectedYear}.
            </p>
            <Button
              type="primary"
              size="large"
              icon={<ThunderboltOutlined />}
              onClick={handleAnalyze}
              className="!bg-blue-600 hover:!bg-blue-700 !font-semibold !px-6 !h-12 !rounded-xl shadow-md shadow-blue-500/20"
            >
              Analyze My Spending with AI
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};

export default AIInsights;
