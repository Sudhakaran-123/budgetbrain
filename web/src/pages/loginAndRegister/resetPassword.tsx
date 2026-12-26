import { useState } from "react";
import { Button, Card, Form, Input, Typography, Alert, message } from "antd";
import { LockOutlined, KeyOutlined, WalletOutlined } from "@ant-design/icons";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { resetPasswordRequest } from "./service";

const { Title, Text } = Typography;

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || "";

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (values: { token: string; newPassword: string }) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res: any = await resetPasswordRequest({
        token: values.token,
        newPassword: values.newPassword,
      });
      if (res?.data?.status === 1) {
        message.success(res.data.msg || "Password reset successfully!");
        navigate("/login");
      } else {
        setErrorMsg(res?.data?.msg || "Failed to reset password.");
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.msg || "Invalid or expired reset token.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-64px)] w-full overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50/40 to-slate-100 flex items-center justify-center px-4 py-12">
      <Card
        className="relative z-10 w-full max-w-[460px] rounded-2xl border border-gray-100 bg-white/95 shadow-xl"
        styles={{ body: { padding: "36px 32px" } }}
      >
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-lg shadow-blue-500/25">
              <WalletOutlined className="text-2xl text-white" />
            </div>
          </div>
          <Title level={3} className="!mb-1 !font-bold !text-gray-900">
            Reset Password
          </Title>
          <Text className="text-sm text-gray-500">
            Enter your reset token and choose a new secure password
          </Text>
        </div>

        {errorMsg && (
          <Alert message={errorMsg} type="error" showIcon className="mb-4 !rounded-lg" />
        )}

        <Form
          layout="vertical"
          size="large"
          requiredMark={false}
          initialValues={{ token: initialToken }}
          onFinish={handleSubmit}
        >
          <Form.Item
            label={<span className="font-medium text-gray-700">Reset Token</span>}
            name="token"
            rules={[{ required: true, message: "Please enter the reset token" }]}
          >
            <Input.Password
              prefix={<KeyOutlined className="text-gray-400 mr-1" />}
              placeholder="Paste your reset token"
              disabled={!!initialToken}
              visibilityToggle={false}
              onCopy={(e) => e.preventDefault()}
              onCut={(e) => e.preventDefault()}
              onContextMenu={(e) => e.preventDefault()}
              className="!h-11 !rounded-lg font-mono text-xs select-none"
            />
          </Form.Item>

          <Form.Item
            label={<span className="font-medium text-gray-700">New Password</span>}
            name="newPassword"
            rules={[
              { required: true, message: "Please enter a new password" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-gray-400 mr-1" />}
              placeholder="Minimum 6 characters"
              className="!h-11 !rounded-lg"
            />
          </Form.Item>

          <Form.Item className="!mb-4">
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loading}
              className="!h-11 !rounded-lg !bg-blue-600 hover:!bg-blue-700 !font-semibold"
            >
              Update Password
            </Button>
          </Form.Item>
        </Form>

        <div className="text-center mt-4">
          <Link to="/login" className="text-sm font-medium text-blue-600 hover:underline">
            Return to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default ResetPasswordPage;
