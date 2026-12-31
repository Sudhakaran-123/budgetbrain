import { useEffect, useState } from "react";
import {
  Card,
  Row,
  Col,
  Form,
  Input,
  Button,
  Avatar,
  Typography,
  message,
  Descriptions,
  Select,
  Switch,
  Popconfirm,
  Divider,
  DatePicker,
} from "antd";
import {
  UserOutlined,
  MailOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  DownloadOutlined,
  DeleteOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import {
  clearAIHistory,
  deleteUserAccount,
  exportUserData,
  updateUserProfile,
} from "./service";

const { RangePicker } = DatePicker;

const { Title, Text } = Typography;

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const { themePreference, setThemeMode } = useTheme();
  const [profileForm] = Form.useForm();
  const [prefsForm] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [updatingPrefs, setUpdatingPrefs] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportModule, setExportModule] = useState("all");
  const [exportFormat, setExportFormat] = useState<"json" | "csv">("csv");
  const [exportRange, setExportRange] = useState<any>(null);
  const [clearingAi, setClearingAi] = useState(false);

  useEffect(() => {
    if (user) {
      profileForm.setFieldsValue({
        fullName: user.fullName,
        email: user.email,
      });
      prefsForm.setFieldsValue({
        currency: user.currency || "INR",
        dateFormat: user.dateFormat || "DD/MM/YYYY",
        timezone: user.timezone || "Asia/Kolkata",
        language: user.language || "en",
        theme: user.theme || themePreference || "light",
        notificationsEnabled: user.notificationsEnabled !== false,
        aiConsent: !!user.aiConsent,
      });
    }
  }, [user, profileForm, prefsForm, themePreference]);

  const handleSavePreferences = async (values: any) => {
    setUpdatingPrefs(true);
    try {
      const res: any = await updateUserProfile(values);
      if (res?.data?.status === 1) {
        updateUser(values);
        if (values.theme) {
          setThemeMode(values.theme);
        }
        message.success("Preferences updated successfully!");
      } else {
        message.error(res?.data?.msg || "Failed to update preferences");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error updating preferences");
    } finally {
      setUpdatingPrefs(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const params: any = { module: exportModule, format: exportFormat };
      if (exportRange?.[0] && exportRange?.[1]) {
        params.startDate = exportRange[0].format("YYYY-MM-DD");
        params.endDate = exportRange[1].format("YYYY-MM-DD");
      }
      const res: any = await exportUserData(params);
      if (exportFormat === "csv") {
        const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `budgetbrain_${exportModule}_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        message.success("CSV exported successfully!");
      } else if (res?.data?.status === 1) {
        const blob = new Blob([JSON.stringify(res.data.payload, null, 2)], {
          type: "application/json",
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `budgetbrain_${exportModule}_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        message.success("JSON exported successfully!");
      }
    } catch {
      message.error("Failed to export data");
    } finally {
      setExporting(false);
    }
  };

  const handleClearAiHistory = async () => {
    setClearingAi(true);
    try {
      const res: any = await clearAIHistory();
      if (res?.data?.status === 1) {
        message.success("AI conversation & insights history cleared!");
      }
    } catch {
      message.error("Failed to clear AI history");
    } finally {
      setClearingAi(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const res: any = await deleteUserAccount();
      if (res?.data?.status === 1) {
        message.success("Account permanently deleted.");
        await logout();
        navigate("/");
      } else {
        message.error(res?.data?.msg || "Could not delete account");
      }
    } catch (err: any) {
      message.error(err?.response?.data?.msg || "Error deleting account");
    }
  };

  const handleUpdateName = async (values: any) => {
    setUpdatingProfile(true);
    try {
      const res = await updateUserProfile({ fullName: values.fullName });
      if (res?.data?.status === 1) {
        updateUser({ fullName: values.fullName });
        message.success("Full name updated successfully!");
      } else {
        message.error(res?.data?.msg || "Failed to update profile");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Could not update profile");
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (values: any) => {
    setUpdatingPassword(true);
    try {
      const res = await updateUserProfile({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      if (res?.data?.status === 1) {
        message.success("Password changed successfully!");
        passwordForm.resetFields();
      } else {
        message.error(res?.data?.msg || "Could not change password");
      }
    } catch (err: any) {
      message.error(err.response?.data?.msg || "Incorrect current password");
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Account Profile</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage your account details and security settings.
        </p>
      </div>

      <div className="space-y-6">
        {/* Profile Card */}
        <Card className="rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <Avatar
              size={72}
              className="!bg-gradient-to-tr !from-blue-600 !to-indigo-600 !text-2xl !font-bold shrink-0 shadow-md shadow-blue-500/20"
            >
              {(user?.fullName || user?.email || "U")[0].toUpperCase()}
            </Avatar>

            <div className="flex-1 text-center sm:text-left space-y-1">
              <h2 className="text-xl font-bold text-gray-900">{user?.fullName || "BudgetBrain User"}</h2>
              <p className="text-sm text-gray-500">{user?.email}</p>
              <div className="pt-2 flex flex-wrap gap-4 text-xs text-gray-500 justify-center sm:justify-start">
                <div>
                  <span className="font-semibold text-gray-700">Account ID:</span>{" "}
                  <code className="text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{user?.uid}</code>
                </div>
                <div>
                  <span className="font-semibold text-gray-700">Currency:</span>{" "}
                  <span>Indian Rupee (₹ INR)</span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Edit Name Form */}
        <Card title={<span className="font-bold text-gray-900">Personal Information</span>} className="rounded-2xl border border-gray-100 shadow-xs">
          <Form
            form={profileForm}
            layout="vertical"
            size="large"
            onFinish={handleUpdateName}
          >
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label={<span className="font-medium text-gray-700">Full Name</span>}
                  name="fullName"
                  rules={[{ required: true, message: "Please enter your name" }]}
                >
                  <Input prefix={<UserOutlined className="text-gray-400 mr-1" />} className="!rounded-lg" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label={<span className="font-medium text-gray-700">Email Address (Read only)</span>}
                  name="email"
                >
                  <Input disabled prefix={<MailOutlined className="text-gray-400 mr-1" />} className="!rounded-lg" />
                </Form.Item>
              </Col>
            </Row>

            <div className="flex justify-end">
              <Button
                type="primary"
                htmlType="submit"
                loading={updatingProfile}
                className="!bg-blue-600 hover:!bg-blue-700 !font-medium"
              >
                Save Changes
              </Button>
            </div>
          </Form>
        </Card>

        {/* Change Password Form */}
        <Card
          title={
            <div className="flex items-center gap-2">
              <SafetyCertificateOutlined className="text-blue-600" />
              <span className="font-bold text-gray-900">Change Password</span>
            </div>
          }
          className="rounded-2xl border border-gray-100 shadow-xs"
        >
          <Form
            form={passwordForm}
            layout="vertical"
            size="large"
            onFinish={handleChangePassword}
          >
            <Form.Item
              label={<span className="font-medium text-gray-700">Current Password</span>}
              name="currentPassword"
              rules={[{ required: true, message: "Please enter your current password" }]}
            >
              <Input.Password prefix={<LockOutlined className="text-gray-400 mr-1" />} className="!rounded-lg" />
            </Form.Item>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label={<span className="font-medium text-gray-700">New Password</span>}
                  name="newPassword"
                  rules={[
                    { required: true, message: "Please enter new password" },
                    { min: 6, message: "Password must be at least 6 characters" },
                  ]}
                >
                  <Input.Password prefix={<LockOutlined className="text-gray-400 mr-1" />} className="!rounded-lg" />
                </Form.Item>
              </Col>

              <Col xs={24} sm={12}>
                <Form.Item
                  label={<span className="font-medium text-gray-700">Confirm New Password</span>}
                  name="confirmNewPassword"
                  dependencies={["newPassword"]}
                  rules={[
                    { required: true, message: "Please confirm your new password" },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (!value || getFieldValue("newPassword") === value) {
                          return Promise.resolve();
                        }
                        return Promise.reject(new Error("Passwords do not match"));
                      },
                    }),
                  ]}
                >
                  <Input.Password prefix={<LockOutlined className="text-gray-400 mr-1" />} className="!rounded-lg" />
                </Form.Item>
              </Col>
            </Row>

            <div className="flex justify-end">
              <Button
                type="primary"
                htmlType="submit"
                loading={updatingPassword}
                className="!bg-blue-600 hover:!bg-blue-700 !font-medium"
              >
                Update Password
              </Button>
            </div>
          </Form>
        </Card>

        {/* Application Preferences */}
        <Card
          title={
            <div className="flex items-center gap-2">
              <SettingOutlined className="text-blue-600" />
              <span className="font-bold text-gray-900">Application Preferences</span>
            </div>
          }
          className="rounded-2xl border border-gray-100 shadow-xs"
        >
          <Form form={prefsForm} layout="vertical" size="large" onFinish={handleSavePreferences}>
            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <Form.Item label="Currency Preference" name="currency">
                  <Select
                    options={[
                      { label: "INR (₹)", value: "INR" },
                      { label: "USD ($)", value: "USD" },
                      { label: "EUR (€)", value: "EUR" },
                      { label: "GBP (£)", value: "GBP" },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item label="Date Format" name="dateFormat">
                  <Select
                    options={[
                      { label: "DD/MM/YYYY", value: "DD/MM/YYYY" },
                      { label: "MM/DD/YYYY", value: "MM/DD/YYYY" },
                      { label: "YYYY-MM-DD", value: "YYYY-MM-DD" },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item label="Theme Preference" name="theme">
                  <Select
                    options={[
                      { label: "Light Theme", value: "light" },
                      { label: "Dark Theme", value: "dark" },
                      { label: "System Default", value: "system" },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item label="Timezone" name="timezone">
                  <Select
                    showSearch
                    options={[
                      { label: "Asia/Kolkata (IST)", value: "Asia/Kolkata" },
                      { label: "UTC", value: "UTC" },
                      { label: "America/New_York (EST)", value: "America/New_York" },
                      { label: "Europe/London (GMT)", value: "Europe/London" },
                      { label: "Asia/Singapore (SGT)", value: "Asia/Singapore" },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item label="Language" name="language">
                  <Select
                    options={[
                      { label: "English", value: "en" },
                      { label: "Hindi", value: "hi" },
                      { label: "Tamil", value: "ta" },
                    ]}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="In-App Budget & Recurring Alerts"
                  name="notificationsEnabled"
                  valuePropName="checked"
                >
                  <Switch />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Allow Gemini Free-Tier AI Analysis (Anonymized)"
                  name="aiConsent"
                  valuePropName="checked"
                >
                  <Switch />
                </Form.Item>
              </Col>
            </Row>

            <div className="flex justify-end">
              <Button
                type="primary"
                htmlType="submit"
                loading={updatingPrefs}
                className="!bg-blue-600 hover:!bg-blue-700 !font-medium"
              >
                Save Preferences
              </Button>
            </div>
          </Form>
        </Card>

        {/* Data Export & Privacy Controls */}
        <Card
          title={<span className="font-bold text-gray-900">Data Export, Privacy &amp; Account Control</span>}
          className="rounded-2xl border border-gray-100 shadow-xs"
        >
          <div className="space-y-4">
            <div>
              <h4 className="font-semibold text-gray-900 m-0">Export Personal Financial Data</h4>
              <p className="text-xs text-gray-500 mt-1">
                Download your records in CSV or JSON format, filtered by module and optional date range.
              </p>
              <Row gutter={[12, 12]} className="mt-3">
                <Col xs={24} sm={8}>
                  <Select value={exportModule} onChange={setExportModule} className="w-full">
                    <Select.Option value="all">Complete Financial Data</Select.Option>
                    <Select.Option value="transactions">Transactions</Select.Option>
                    <Select.Option value="budgets">Budgets</Select.Option>
                    <Select.Option value="goals">Savings Goals</Select.Option>
                    <Select.Option value="bills">Bill Reminders</Select.Option>
                    <Select.Option value="recurring">Recurring Expenses</Select.Option>
                    <Select.Option value="categories">Custom Categories</Select.Option>
                  </Select>
                </Col>
                <Col xs={24} sm={6}>
                  <Select value={exportFormat} onChange={setExportFormat} className="w-full">
                    <Select.Option value="csv">CSV Format</Select.Option>
                    <Select.Option value="json">JSON Format</Select.Option>
                  </Select>
                </Col>
                <Col xs={24} sm={10}>
                  <RangePicker
                    value={exportRange}
                    onChange={setExportRange}
                    className="w-full"
                    placeholder={["Start Date", "End Date"]}
                  />
                </Col>
              </Row>
              <div className="mt-3">
                <Button type="primary" icon={<DownloadOutlined />} loading={exporting} onClick={handleExportData}>
                  Download {exportFormat.toUpperCase()} Export
                </Button>
              </div>
            </div>

            <Divider />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-semibold text-gray-900 m-0">Clear AI Conversation &amp; Insights History</h4>
                <p className="text-xs text-gray-500 m-0">
                  Remove saved Gemini / deterministic AI insight logs from your account.
                </p>
              </div>
              <Popconfirm
                title="Clear your AI history?"
                okText="Clear History"
                onConfirm={handleClearAiHistory}
              >
                <Button loading={clearingAi}>Clear AI History</Button>
              </Popconfirm>
            </div>

            <Divider />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-semibold text-gray-900 m-0">Active Session</h4>
                <p className="text-xs text-gray-500 m-0">
                  Sign out from your current 24-hour Redis-backed session on this device.
                </p>
              </div>
              <Button icon={<LogoutOutlined />} onClick={async () => { await logout(); navigate("/login"); }}>
                Logout Session
              </Button>
            </div>
          </div>

          <Divider />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-rose-600 m-0">Delete Account</h4>
              <p className="text-xs text-gray-500 m-0">
                Permanently erase your user account and all associated financial records. This action cannot be undone.
              </p>
            </div>
            <Popconfirm
              title="Permanently delete your account?"
              description="All transactions, budgets, goals, and insights will be erased forever."
              okText="Delete Permanently"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
              onConfirm={handleDeleteAccount}
            >
              <Button danger icon={<DeleteOutlined />}>
                Delete Account
              </Button>
            </Popconfirm>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Profile;
