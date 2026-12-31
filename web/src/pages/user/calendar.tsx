import { useEffect, useMemo, useState } from "react";
import {
  Card,
  Row,
  Col,
  Button,
  Tag,
  Segmented,
  Typography,
  List,
  Empty,
  Skeleton,
  message,
} from "antd";
import {
  CalendarOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { getCalendarData } from "./service";

const { Title, Text } = Typography;

const EVENT_COLORS: Record<string, { badge: string; bg: string; label: string }> = {
  income: { badge: "green", bg: "bg-emerald-50 text-emerald-700 border-emerald-200", label: "Income" },
  expense: { badge: "red", bg: "bg-red-50 text-red-700 border-red-200", label: "Expense" },
  bill: { badge: "orange", bg: "bg-amber-50 text-amber-700 border-amber-200", label: "Bill" },
  recurring: { badge: "purple", bg: "bg-purple-50 text-purple-700 border-purple-200", label: "Recurring" },
};

const FinancialCalendar = () => {
  const [viewMode, setViewMode] = useState<"monthly" | "weekly" | "daily">("monthly");
  const [cursorDate, setCursorDate] = useState<Dayjs>(dayjs());
  const [selectedDate, setSelectedDate] = useState<string>(dayjs().format("YYYY-MM-DD"));
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<any[]>([]);
  const [dailySummary, setDailySummary] = useState<Record<string, any>>({});

  const range = useMemo(() => {
    if (viewMode === "weekly") {
      const start = cursorDate.startOf("week");
      const end = cursorDate.endOf("week");
      return { start, end };
    }
    if (viewMode === "daily") {
      return { start: cursorDate.startOf("day"), end: cursorDate.endOf("day") };
    }
    return { start: cursorDate.startOf("month"), end: cursorDate.endOf("month") };
  }, [cursorDate, viewMode]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res: any = await getCalendarData({
          startDate: range.start.format("YYYY-MM-DD"),
          endDate: range.end.format("YYYY-MM-DD"),
        });
        if (res?.data?.status === 1) {
          setEvents(res.data.payload.events || []);
          setDailySummary(res.data.payload.dailySummary || {});
        }
      } catch {
        message.error("Failed to load calendar events");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [range]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const daysGrid = useMemo(() => {
    if (viewMode === "daily") {
      return [cursorDate.startOf("day")];
    }
    if (viewMode === "weekly") {
      const start = cursorDate.startOf("week");
      return Array.from({ length: 7 }, (_, i) => start.add(i, "day"));
    }
    const first = cursorDate.startOf("month");
    const last = cursorDate.endOf("month");
    const leading = first.day();
    const cells: (Dayjs | null)[] = Array(leading).fill(null);
    for (let d = 1; d <= last.date(); d++) {
      cells.push(first.date(d));
    }
    return cells;
  }, [cursorDate, viewMode]);

  const stepPeriod = (dir: -1 | 1) => {
    if (viewMode === "weekly") {
      setCursorDate((prev) => prev.add(dir, "week"));
    } else if (viewMode === "daily") {
      const next = cursorDate.add(dir, "day");
      setCursorDate(next);
      setSelectedDate(next.format("YYYY-MM-DD"));
    } else {
      setCursorDate((prev) => prev.add(dir, "month"));
    }
  };

  const activeDayEvents = eventsByDate[selectedDate] || [];
  const activeSummary = dailySummary[selectedDate] || {
    income: 0,
    expense: 0,
    billsDue: 0,
    net: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Title level={3} className="!mb-1 flex items-center gap-2">
            <CalendarOutlined className="text-blue-600" /> Financial Calendar
          </Title>
          <Text type="secondary">
            View daily income, expenses, upcoming bills, and recurring schedules in one timeline.
          </Text>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={viewMode}
            onChange={(val) => setViewMode(val as any)}
            options={[
              { label: "Monthly", value: "monthly" },
              { label: "Weekly", value: "weekly" },
              { label: "Daily", value: "daily" },
            ]}
          />
          <Button icon={<LeftOutlined />} onClick={() => stepPeriod(-1)} />
          <Button onClick={() => { setCursorDate(dayjs()); setSelectedDate(dayjs().format("YYYY-MM-DD")); }}>
            Today
          </Button>
          <Button icon={<RightOutlined />} onClick={() => stepPeriod(1)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Title level={4} className="!mb-0">
          {viewMode === "daily"
            ? cursorDate.format("dddd, DD MMM YYYY")
            : viewMode === "weekly"
            ? `${range.start.format("DD MMM")} – ${range.end.format("DD MMM YYYY")}`
            : cursorDate.format("MMMM YYYY")}
        </Title>
        <div className="flex flex-wrap gap-2">
          {Object.entries(EVENT_COLORS).map(([key, cfg]) => (
            <Tag key={key} color={cfg.badge}>
              {cfg.label}
            </Tag>
          ))}
        </div>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card className="rounded-2xl shadow-sm">
            {loading ? (
              <Skeleton active paragraph={{ rows: 8 }} />
            ) : (
              <div>
                {viewMode !== "daily" && (
                  <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-semibold text-gray-500">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                      <div key={d} className="py-1">
                        {d}
                      </div>
                    ))}
                  </div>
                )}
                <div
                  className={
                    viewMode === "daily"
                      ? "grid grid-cols-1 gap-2"
                      : "grid grid-cols-7 gap-1.5"
                  }
                >
                  {daysGrid.map((day, idx) => {
                    if (!day) {
                      return <div key={`empty-${idx}`} className="min-h-[82px] rounded-lg bg-gray-50/40" />;
                    }
                    const dateStr = day.format("YYYY-MM-DD");
                    const dayEvs = eventsByDate[dateStr] || [];
                    const isSelected = selectedDate === dateStr;
                    const isToday = dayjs().format("YYYY-MM-DD") === dateStr;

                    return (
                      <button
                        type="button"
                        key={dateStr}
                        onClick={() => setSelectedDate(dateStr)}
                        className={`text-left p-2 rounded-xl border transition min-h-[86px] flex flex-col justify-between ${
                          isSelected
                            ? "border-blue-600 ring-2 ring-blue-100 bg-blue-50/30"
                            : "border-gray-200 hover:border-blue-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-semibold ${
                              isToday
                                ? "bg-blue-600 text-white px-1.5 py-0.5 rounded-full"
                                : "text-gray-700"
                            }`}
                          >
                            {day.date()}
                          </span>
                          {dayEvs.length > 0 && (
                            <span className="text-[10px] text-gray-400">{dayEvs.length}</span>
                          )}
                        </div>
                        <div className="space-y-1 mt-1">
                          {dayEvs.slice(0, 2).map((ev, i) => {
                            const cfg = EVENT_COLORS[ev.eventType] || EVENT_COLORS.expense;
                            return (
                              <div
                                key={`${ev._id}-${i}`}
                                className={`text-[10px] px-1 py-0.5 rounded border truncate ${cfg.bg}`}
                              >
                                ₹{Number(ev.amount || 0).toLocaleString("en-IN")}
                              </div>
                            );
                          })}
                          {dayEvs.length > 2 && (
                            <div className="text-[10px] text-gray-500">
                              +{dayEvs.length - 2} more
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            title={`Summary for ${dayjs(selectedDate).format("DD MMM YYYY")}`}
            className="rounded-2xl shadow-sm"
          >
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <div className="text-xs text-emerald-700">Income</div>
                <div className="text-base font-bold text-emerald-700">
                  ₹{Number(activeSummary.income || 0).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-red-50 border border-red-100">
                <div className="text-xs text-red-700">Expenses</div>
                <div className="text-base font-bold text-red-700">
                  ₹{Number(activeSummary.expense || 0).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                <div className="text-xs text-amber-700">Bills Due</div>
                <div className="text-base font-bold text-amber-700">
                  ₹{Number(activeSummary.billsDue || 0).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
                <div className="text-xs text-blue-700">Net Cashflow</div>
                <div className="text-base font-bold text-blue-700">
                  ₹{Number(activeSummary.net || 0).toLocaleString("en-IN")}
                </div>
              </div>
            </div>

            {activeDayEvents.length === 0 ? (
              <Empty description="No financial events on this date" />
            ) : (
              <List
                dataSource={activeDayEvents}
                renderItem={(ev) => {
                  const cfg = EVENT_COLORS[ev.eventType] || EVENT_COLORS.expense;
                  return (
                    <List.Item>
                      <div className="w-full flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">{ev.title}</div>
                          <div className="text-xs text-gray-500">
                            <Tag color={cfg.badge} className="mr-1">
                              {cfg.label}
                            </Tag>
                            {ev.category}
                          </div>
                        </div>
                        <div className="font-semibold text-sm shrink-0">
                          ₹{Number(ev.amount || 0).toLocaleString("en-IN")}
                        </div>
                      </div>
                    </List.Item>
                  );
                }}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default FinancialCalendar;
