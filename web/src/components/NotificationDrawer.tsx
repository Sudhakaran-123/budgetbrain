import { useState, useEffect } from "react";
import { Drawer, Button, List, Tag, Empty, Spin, message, Tooltip, Popconfirm } from "antd";
import {
  BellOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import { getUserNotifications, markNotificationsRead, deleteNotification } from "../pages/user/service";

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
}

const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ open, onClose, onCountChange }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await getUserNotifications();
      if (res?.data?.status === 1) {
        const payload = res.data.payload;
        setNotifications(payload.list || []);
        const unread = payload.unreadCount || 0;
        setUnreadCount(unread);
        if (onCountChange) {
          onCountChange(unread);
        }
      }
    } catch (err) {
      console.warn("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchNotifications();
    }
  }, [open]);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await markNotificationsRead({ _id: "all" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      if (onCountChange) onCountChange(0);
      message.success("All notifications marked as read");
    } catch {
      message.error("Failed to mark notifications as read");
    }
  };

  const handleDeleteOne = async (id: string) => {
    try {
      await deleteNotification({ _id: id });
      setNotifications((prev) => {
        const next = prev.filter((n) => n._id !== id);
        const nextUnread = next.filter((n) => !n.isRead).length;
        setUnreadCount(nextUnread);
        if (onCountChange) onCountChange(nextUnread);
        return next;
      });
      message.success("Notification deleted");
    } catch {
      message.error("Failed to delete notification");
    }
  };

  const handleDeleteAll = async () => {
    try {
      await deleteNotification({ _id: "all" });
      setNotifications([]);
      setUnreadCount(0);
      if (onCountChange) onCountChange(0);
      message.success("Notification history cleared");
    } catch {
      message.error("Failed to clear notifications");
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "error":
        return <ExclamationCircleOutlined className="text-rose-500 text-lg" />;
      case "warning":
        return <WarningOutlined className="text-amber-500 text-lg" />;
      case "success":
        return <CheckCircleOutlined className="text-emerald-500 text-lg" />;
      default:
        return <InfoCircleOutlined className="text-blue-500 text-lg" />;
    }
  };

  return (
    <Drawer
      title={
        <div className="flex items-center gap-2">
          <BellOutlined className="text-[#2563EB]" />
          <span className="font-bold text-gray-900">Notifications</span>
          {unreadCount > 0 && (
            <Tag color="error" className="!m-0 rounded-full text-[11px]">
              {unreadCount} New
            </Tag>
          )}
        </div>
      }
      open={open}
      onClose={onClose}
      width={420}
      styles={{ body: { padding: "16px" } }}
      extra={
        <Tooltip title="Refresh notifications">
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined />}
            onClick={fetchNotifications}
          />
        </Tooltip>
      }
    >
      {notifications.length > 0 && (
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100">
          <span className="text-xs text-gray-500">
            {notifications.length} notification{notifications.length === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="small"
              type="default"
              icon={<CheckOutlined />}
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0}
              className="text-xs"
            >
              Mark all read
            </Button>
            <Popconfirm
              title="Clear all notifications?"
              description="Are you sure you want to delete all notifications?"
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
              onConfirm={handleDeleteAll}
            >
              <Button size="small" danger icon={<DeleteOutlined />} className="text-xs">
                Clear all
              </Button>
            </Popconfirm>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Spin tip="Loading notifications..." />
        </div>
      ) : notifications.length === 0 ? (
        <div className="py-12">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No notifications yet. You will receive alerts when your spending nears budget thresholds."
          />
        </div>
      ) : (
        <List
          itemLayout="horizontal"
          split={false}
          dataSource={notifications}
          renderItem={(item) => (
            <div
              className={`p-3.5 mb-2.5 rounded-xl border transition ${
                item.isRead
                  ? "bg-white border-gray-100 opacity-85"
                  : "bg-blue-50/40 border-blue-100 shadow-xs"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">{getNotificationIcon(item.type)}</div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="font-semibold text-gray-900 text-xs sm:text-sm leading-snug m-0">
                      {item.title}
                    </h5>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-blue-600" />
                      )}
                      <Popconfirm
                        title="Delete notification?"
                        description="Are you sure you want to delete this notification?"
                        okText="Delete"
                        cancelText="Cancel"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleDeleteOne(item._id)}
                      >
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined className="text-xs" />}
                          className="!p-0 !h-5 !w-5"
                        />
                      </Popconfirm>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed m-0 break-words">
                    {item.message}
                  </p>
                  <span className="text-[10px] text-gray-400 block pt-1">
                    {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
                  </span>
                </div>
              </div>
            </div>
          )}
        />
      )}
    </Drawer>
  );
};

export default NotificationDrawer;
