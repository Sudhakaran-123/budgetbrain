import { useEffect, useState } from "react";
import {
  Card,
  Button,
  Tag,
  Segmented,
  List,
  Empty,
  Skeleton,
  Popconfirm,
  Typography,
  Space,
  message,
} from "antd";
import {
  BellOutlined,
  CheckOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  deleteNotification,
  getNotificationsList,
  markNotificationsRead,
} from "./service";

const { Title, Text } = Typography;

const TYPE_META: Record<string, { color: string; icon: any }> = {
  success: { color: "green", icon: <CheckCircleOutlined className="text-emerald-600" /> },
  warning: { color: "orange", icon: <WarningOutlined className="text-amber-500" /> },
  error: { color: "red", icon: <ExclamationCircleOutlined className="text-red-500" /> },
  info: { color: "blue", icon: <InfoCircleOutlined className="text-blue-500" /> },
};

const NotificationsPage = () => {
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchList = async (activeFilter = filter) => {
    setLoading(true);
    try {
      const res: any = await getNotificationsList(activeFilter);
      if (res?.data?.status === 1) {
        setItems(res.data.payload.list || []);
        setUnreadCount(res.data.payload.unreadCount || 0);
      }
    } catch {
      message.error("Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList(filter);
  }, [filter]);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationsRead({ _id: id });
      message.success(id === "all" ? "All notifications marked as read" : "Marked as read");
      fetchList(filter);
    } catch {
      message.error("Failed to update notification");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification({ _id: id });
      message.success(id === "all" ? "All notifications cleared" : "Notification deleted");
      fetchList(filter);
    } catch {
      message.error("Failed to delete notification");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Title level={3} className="!mb-1 flex items-center gap-2">
            <BellOutlined className="text-blue-600" /> Notification Center
            {unreadCount > 0 && <Tag color="red">{unreadCount} unread</Tag>}
          </Title>
          <Text type="secondary">
            Budget warnings, overdue bills, recurring transactions, and savings milestones.
          </Text>
        </div>
        <Space wrap>
          <Segmented
            value={filter}
            onChange={(val) => setFilter(val as any)}
            options={[
              { label: "All", value: "all" },
              { label: "Unread", value: "unread" },
              { label: "Read", value: "read" },
            ]}
          />
          {unreadCount > 0 && (
            <Button icon={<CheckOutlined />} onClick={() => handleMarkRead("all")}>
              Mark All Read
            </Button>
          )}
          {items.length > 0 && (
            <Popconfirm
              title="Clear all notifications?"
              okText="Clear All"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete("all")}
            >
              <Button danger icon={<DeleteOutlined />}>
                Clear All
              </Button>
            </Popconfirm>
          )}
        </Space>
      </div>

      <Card className="rounded-2xl shadow-sm">
        {loading ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : items.length === 0 ? (
          <Empty description={`No ${filter === "all" ? "" : filter + " "}notifications`} />
        ) : (
          <List
            itemLayout="horizontal"
            dataSource={items}
            renderItem={(item) => {
              const meta = TYPE_META[item.type] || TYPE_META.info;
              return (
                <List.Item
                  className={`rounded-xl px-3 mb-2 transition ${
                    !item.isRead ? "bg-blue-50/40" : ""
                  }`}
                  actions={[
                    !item.isRead ? (
                      <Button
                        key="read"
                        size="small"
                        type="link"
                        onClick={() => handleMarkRead(item._id)}
                      >
                        Mark read
                      </Button>
                    ) : null,
                    <Popconfirm
                      key="del"
                      title="Delete this notification?"
                      onConfirm={() => handleDelete(item._id)}
                    >
                      <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                    </Popconfirm>,
                  ].filter(Boolean)}
                >
                  <List.Item.Meta
                    avatar={<div className="text-xl mt-1">{meta.icon}</div>}
                    title={
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{item.title}</span>
                        {!item.isRead && <Tag color="blue">New</Tag>}
                      </div>
                    }
                    description={
                      <div>
                        <div className="text-sm text-gray-700">{item.message}</div>
                        <div className="text-xs text-gray-400 mt-1">
                          {item.createdAt ? dayjs(item.createdAt).format("DD MMM YYYY, hh:mm A") : ""}
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Card>
    </div>
  );
};

export default NotificationsPage;
