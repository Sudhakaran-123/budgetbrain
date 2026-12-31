import { useEffect, useState } from "react";
import {
  Card,
  Row,
  Col,
  Segmented,
  DatePicker,
  Table,
  Tag,
  Typography,
  Empty,
  Skeleton,
  Progress,
  message,
} from "antd";
import {
  SwapOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { getSpendingComparison } from "./service";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const SpendingComparison = () => {
  const [mode, setMode] = useState<"month_vs_month" | "year_vs_year" | "custom">("month_vs_month");
  const [rangeA, setRangeA] = useState<any>([dayjs().startOf("month"), dayjs()]);
  const [rangeB, setRangeB] = useState<any>([
    dayjs().subtract(1, "month").startOf("month"),
    dayjs().subtract(1, "month").endOf("month"),
  ]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params: any = { mode };
        if (mode === "custom" && rangeA?.[0] && rangeA?.[1] && rangeB?.[0] && rangeB?.[1]) {
          params.startA = rangeA[0].format("YYYY-MM-DD");
          params.endA = rangeA[1].format("YYYY-MM-DD");
          params.startB = rangeB[0].format("YYYY-MM-DD");
          params.endB = rangeB[1].format("YYYY-MM-DD");
        }
        const res: any = await getSpendingComparison(params);
        if (res?.data?.status === 1) {
          setData(res.data.payload);
        } else {
          message.error(res?.data?.msg || "Failed to load comparison");
        }
      } catch {
        message.error("Failed to load spending comparison");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [mode, rangeA, rangeB]);

  const renderDeltaBadge = (pct: number | null, invertGood = false) => {
    if (pct === null || pct === undefined) {
      return <Tag color="default">N/A (Prev ₹0)</Tag>;
    }
    const isUp = pct > 0;
    const color = invertGood ? (isUp ? "red" : "green") : isUp ? "green" : "red";
    return (
      <Tag color={color} icon={isUp ? <ArrowUpOutlined /> : <ArrowDownOutlined />}>
        {isUp ? "+" : ""}
        {pct}%
      </Tag>
    );
  };

  const cur = data?.currentPeriod || {};
  const prev = data?.previousPeriod || {};
  const cmp = data?.comparison || {};
  const catRows = data?.categoryComparison || [];
  const trends = data?.monthlyTrends || [];
  const maxTrend = Math.max(1, ...trends.map((t: any) => Math.max(t.income || 0, t.expenses || 0)));

  const columns = [
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (c: string) => <span className="font-semibold">{c}</span>,
    },
    {
      title: cur.label || "Current",
      dataIndex: "currentAmount",
      key: "currentAmount",
      render: (v: number) => `₹${Number(v || 0).toLocaleString("en-IN")}`,
    },
    {
      title: prev.label || "Previous",
      dataIndex: "previousAmount",
      key: "previousAmount",
      render: (v: number) => `₹${Number(v || 0).toLocaleString("en-IN")}`,
    },
    {
      title: "Difference",
      dataIndex: "difference",
      key: "difference",
      render: (d: number) => (
        <span className={d > 0 ? "text-red-600 font-medium" : "text-emerald-600 font-medium"}>
          {d > 0 ? "+" : ""}₹{Number(d || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      title: "% Change",
      dataIndex: "percentChange",
      key: "percentChange",
      render: (pct: number | null) => renderDeltaBadge(pct, true),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Title level={3} className="!mb-1 flex items-center gap-2">
            <SwapOutlined className="text-blue-600" /> Spending Comparison
          </Title>
          <Text type="secondary">
            Compare income, expenses, and category shifts across months, years, or custom date ranges.
          </Text>
        </div>
        <Segmented
          value={mode}
          onChange={(val) => setMode(val as any)}
          options={[
            { label: "This Month vs Last", value: "month_vs_month" },
            { label: "This Year vs Last", value: "year_vs_year" },
            { label: "Custom Range", value: "custom" },
          ]}
        />
      </div>

      {mode === "custom" && (
        <Card className="rounded-2xl shadow-sm" size="small">
          <Row gutter={[16, 12]}>
            <Col xs={24} md={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Current Period (A)</div>
              <RangePicker
                value={rangeA}
                onChange={(vals) => vals && setRangeA(vals)}
                className="w-full"
              />
            </Col>
            <Col xs={24} md={12}>
              <div className="text-xs font-semibold text-gray-500 mb-1">Comparison Period (B)</div>
              <RangePicker
                value={rangeB}
                onChange={(vals) => vals && setRangeB(vals)}
                className="w-full"
              />
            </Col>
          </Row>
        </Card>
      )}

      {loading ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl shadow-sm">
                <Text type="secondary" className="text-xs uppercase font-semibold">
                  {cur.label || "Current"} Expenses
                </Text>
                <div className="text-2xl font-bold mt-1">
                  ₹{Number(cur.expenses || 0).toLocaleString("en-IN")}
                </div>
                <div className="mt-2">{renderDeltaBadge(cmp.expensePercentChange, true)}</div>
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl shadow-sm">
                <Text type="secondary" className="text-xs uppercase font-semibold">
                  {prev.label || "Previous"} Expenses
                </Text>
                <div className="text-2xl font-bold mt-1">
                  ₹{Number(prev.expenses || 0).toLocaleString("en-IN")}
                </div>
                <Text type="secondary" className="text-xs">
                  Diff: {cmp.expenseDifference > 0 ? "+" : ""}₹
                  {Number(cmp.expenseDifference || 0).toLocaleString("en-IN")}
                </Text>
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl shadow-sm">
                <Text type="secondary" className="text-xs uppercase font-semibold">
                  {cur.label || "Current"} Income
                </Text>
                <div className="text-2xl font-bold text-emerald-600 mt-1">
                  ₹{Number(cur.income || 0).toLocaleString("en-IN")}
                </div>
                <div className="mt-2">{renderDeltaBadge(cmp.incomePercentChange, false)}</div>
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Card className="rounded-2xl shadow-sm">
                <Text type="secondary" className="text-xs uppercase font-semibold">
                  {prev.label || "Previous"} Income
                </Text>
                <div className="text-2xl font-bold mt-1">
                  ₹{Number(prev.income || 0).toLocaleString("en-IN")}
                </div>
                <Text type="secondary" className="text-xs">
                  Diff: {cmp.incomeDifference > 0 ? "+" : ""}₹
                  {Number(cmp.incomeDifference || 0).toLocaleString("en-IN")}
                </Text>
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={10}>
              <Card title="6-Month Income vs Expenses Trend" className="rounded-2xl shadow-sm">
                {trends.length === 0 ? (
                  <Empty description="No trend data" />
                ) : (
                  <div className="space-y-3">
                    {trends.map((t: any) => (
                      <div key={t.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium">{t.label}</span>
                          <span className="text-gray-500">
                            In: ₹{Number(t.income).toLocaleString("en-IN")} | Out: ₹
                            {Number(t.expenses).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <Progress
                          percent={Math.round((t.income / maxTrend) * 100)}
                          showInfo={false}
                          strokeColor="#14B8A6"
                          size="small"
                        />
                        <Progress
                          percent={Math.round((t.expenses / maxTrend) * 100)}
                          showInfo={false}
                          strokeColor="#EF4444"
                          size="small"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={14}>
              <Card title="Category-Wise Comparison" className="rounded-2xl shadow-sm">
                {catRows.length === 0 ? (
                  <Empty description="No category spending data for these periods" />
                ) : (
                  <Table
                    rowKey="category"
                    columns={columns}
                    dataSource={catRows}
                    pagination={{ pageSize: 8 }}
                    scroll={{ x: 560 }}
                  />
                )}
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
};

export default SpendingComparison;
