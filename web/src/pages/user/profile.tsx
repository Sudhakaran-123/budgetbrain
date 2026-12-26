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
} from "antd";
import {
  UserOutlined,
  MailOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  DownloadOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import {
  deleteUserAccount,
  exportUserData,
  updateUserProfile,
} from "./service";

const { Title, Text } = Typography;

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const { isDark, setThemeMode } = useTheme();
  const [profileForm] = Form.useForm();
  const [prefsForm] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [updatingPrefs, setUpdatingPrefs] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (user) {
      profileForm.setFieldsValue({
        fullName: user.fullName,
        email: user.email,
      });
      prefsForm.setFieldsValue({
        currency: user.currency || "INR",
        dateFormat: user.dateFormat || "DD/MM/YYYY",
        theme: user.theme || (isDark ? "dark" : "light"),
        notificationsEnabled: user.notificationsEnabled !== false,
        aiConsent: !!user.aiConsent,
      });
    }
  }, [user, profileForm, prefsForm, isDark]);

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
      const res: any = await exportUserData();
      if (res?.data?.status === 1) {
        const blob = new Blob([JSON.stringify(res.data.payload, null, 2)], {
          type: "application/json",
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `budgetbrain_export_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        message.success("Complete account data exported!");
      }
    } catch {
      message.error("Failed to export data");
    } finally {
      setExporting(false);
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

        {/* Data Export & Account Deletion */}
        <Card
          title={<span className="font-bold text-gray-900">Data Portability &amp; Account Control</span>}
          className="rounded-2xl border border-gray-100 shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-gray-900 m-0">Export All Personal Data</h4>
              <p className="text-xs text-gray-500 m-0">
                Download a complete JSON backup of your transactions, budgets, categories, goals, and recurring rules.
              </p>
            </div>
            <Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExportData}>
              Export JSON
            </Button>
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
