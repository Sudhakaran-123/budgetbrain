import { useState, useEffect } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Typography,
  message,
  Alert,
} from "antd";
import {
  LockOutlined,
  MailOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { loginDetails } from "./service";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const { Title, Text } = Typography;

const LoginPage = () => {
  const navigate = useNavigate();
  const { login, isLoggedIn, isAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isLoggedIn) {
      navigate(isAdmin ? "/admin/dashboard" : "/user/dashboard", { replace: true });
    }
  }, [isLoggedIn, isAdmin, navigate]);

  const handleLogin = async (values: any) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await loginDetails({
        email: values.email,
        password: values.password,
      });

      if (response.data?.status === 1 && response.data?.payload?.user) {
        const payload = response.data.payload;
        const user = payload.user;

        login(
          {
            uid: user.uid,
            email: user.email,
            fullName: user.fullName,
            currency: user.currency || "INR",
            role: user.role,
          },
          user.accessToken,
          user.refreshToken
        );

        message.success("Welcome back! Login successful.");
        navigate(user.role === "admin" ? "/admin/dashboard" : "/user/dashboard");
      } else {
        setErrorMessage(response.data?.msg || "Login failed. Please check your credentials.");
      }
    } catch (error: any) {
      const msg = error.response?.data?.msg || "Invalid email or password. Please try again.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-64px)] w-full overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50/40 to-slate-100 flex items-center justify-center px-4 py-12">
      {/* Decorative gradient blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-blue-300/30 blur-3xl" />
        <div className="absolute -right-20 top-20 h-80 w-80 rounded-full bg-indigo-300/30 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-cyan-200/30 blur-3xl" />
      </div>

      <Card
        className="relative z-10 w-full max-w-[460px] rounded-2xl border border-gray-100 bg-white/95 shadow-xl backdrop-blur-md"
        styles={{ body: { padding: "36px 32px" } }}
      >
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-lg shadow-blue-500/25">
              <WalletOutlined className="text-2xl text-white" />
            </div>
          </div>
          <Title level={2} className="!mb-1 !font-bold !text-gray-900 tracking-tight">
            Welcome to BudgetBrain
          </Title>
          <Text className="text-sm text-gray-500">
            Sign in to track your expenses and manage your monthly budgets
          </Text>
        </div>

        {errorMessage && (
          <Alert
            message={errorMessage}
            type="error"
            showIcon
            closable
            onClose={() => setErrorMessage("")}
            className="mb-5 !rounded-lg"
          />
        )}

        <Form
          layout="vertical"
          size="large"
          requiredMark={false}
          onFinish={handleLogin}
        >
          <Form.Item
            label={<span className="font-medium text-gray-700">Email Address</span>}
            name="email"
            className="!mb-4"
            rules={[
              { required: true, message: "Please enter your email address" },
              { type: "email", message: "Please enter a valid email address" },
            ]}
          >
            <Input
              prefix={<MailOutlined className="text-gray-400 mr-1" />}
              placeholder="e.g. user@budgetbrain.com"
              className="!h-11 !rounded-lg"
            />
          </Form.Item>

          <Form.Item
            label={<span className="font-medium text-gray-700">Password</span>}
            name="password"
            className="!mb-2"
            rules={[{ required: true, message: "Please enter your password" }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-gray-400 mr-1" />}
              placeholder="Enter your password"
              className="!h-11 !rounded-lg"
            />
          </Form.Item>

          <div className="flex justify-end mb-4">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Form.Item className="!mb-4 !mt-6">
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loading}
              className="!h-11 !rounded-lg !bg-blue-600 hover:!bg-blue-700 !font-semibold !text-base shadow-md shadow-blue-500/20"
            >
              Sign In
            </Button>
          </Form.Item>
        </Form>

        <div className="mt-4 text-center">
          <Text className="text-sm text-gray-500">
            Don't have an account yet?
          </Text>{" "}
          <Link
            to="/register"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Create account
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default LoginPage;
