import { useState } from "react";
import { Button, Card, Form, Input, Typography, Alert } from "antd";
import { MailOutlined, WalletOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
import { forgotPasswordRequest } from "./service";

const { Title, Text } = Typography;

const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [resetToken, setResetToken] = useState("");

  const handleSubmit = async (values: { email: string }) => {
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res: any = await forgotPasswordRequest({ email: values.email });
      if (res?.data?.status === 1) {
        setSuccessMsg(res.data.msg);
        if (res.data?.payload?.resetToken) {
          setResetToken(res.data.payload.resetToken);
        }
      } else {
        setErrorMsg(res?.data?.msg || "Could not process request.");
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.msg || "Request failed. Please try again.");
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
            Forgot Password
          </Title>
          <Text className="text-sm text-gray-500">
            Enter your email address to generate a password reset token
          </Text>
        </div>

        {errorMsg && (
          <Alert message={errorMsg} type="error" showIcon className="mb-4 !rounded-lg" />
        )}

        {successMsg && (
          <Alert
            message="Reset Request Processed"
            description={
              <div className="space-y-2 text-xs">
                <p>{successMsg}</p>
                {resetToken && (
                  <div className="pt-1">
                    <Button
                      type="primary"
                      size="small"
                      onClick={() => navigate(`/reset-password?token=${encodeURIComponent(resetToken)}`)}
                      className="!bg-blue-600"
                    >
                      Proceed to Reset Password
                    </Button>
                  </div>
                )}
              </div>
            }
            type="success"
            showIcon
            className="mb-4 !rounded-lg"
          />
        )}

        <Form layout="vertical" size="large" requiredMark={false} onFinish={handleSubmit}>
          <Form.Item
            label={<span className="font-medium text-gray-700">Email Address</span>}
            name="email"
            rules={[
              { required: true, message: "Please enter your email address" },
              { type: "email", message: "Please enter a valid email" },
            ]}
          >
            <Input
              prefix={<MailOutlined className="text-gray-400 mr-1" />}
              placeholder="e.g. user@budgetbrain.com"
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
              Send Reset Instructions
            </Button>
          </Form.Item>
        </Form>

        <div className="text-center mt-4">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
          >
            <ArrowLeftOutlined /> Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default ForgotPasswordPage;
