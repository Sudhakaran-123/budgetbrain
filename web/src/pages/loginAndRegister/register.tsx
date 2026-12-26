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
  UserOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { registerDetails } from "./service";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const { Title, Text } = Typography;

const RegisterPage = () => {
  const navigate = useNavigate();
  const { login, isLoggedIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isLoggedIn) {
      navigate("/user/dashboard", { replace: true });
    }
  }, [isLoggedIn, navigate]);

  const handleRegister = async (values: any) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await registerDetails({
        email: values.email,
        password: values.password,
        fullName: values.name,
      });

      if (response.data?.status === 1 && response.data?.payload?.user) {
        const user = response.data.payload.user;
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

        message.success("Account created successfully! Welcome to BudgetBrain.");
        navigate("/user/dashboard");
      } else {
        setErrorMessage(response.data?.msg || "Registration failed. Please try again.");
      }
    } catch (error: any) {
      const msg = error.response?.data?.msg || "Registration failed. Please check your details.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-64px)] w-full overflow-hidden bg-gradient-to-br from-blue-50 via-indigo-50/40 to-slate-100 flex items-center justify-center px-4 py-12">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-blue-300/30 blur-3xl" />
        <div className="absolute -right-20 top-20 h-80 w-80 rounded-full bg-indigo-300/30 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-cyan-200/30 blur-3xl" />
      </div>

      <Card
        className="relative z-10 w-full max-w-[480px] rounded-2xl border border-gray-100 bg-white/95 shadow-xl backdrop-blur-md"
        styles={{ body: { padding: "36px 32px" } }}
      >
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-lg shadow-blue-500/25">
              <WalletOutlined className="text-2xl text-white" />
            </div>
          </div>
          <Title level={2} className="!mb-1 !font-bold !text-gray-900 tracking-tight">
            Create an Account
          </Title>
          <Text className="text-sm text-gray-500">
            Start tracking your money and budgeting smarter with BudgetBrain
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
          onFinish={handleRegister}
        >
          <Form.Item
            label={<span className="font-medium text-gray-700">Full Name</span>}
            name="name"
            className="!mb-4"
            rules={[
              { required: true, message: "Please enter your full name" },
              { min: 2, message: "Name must be at least 2 characters" },
            ]}
          >
            <Input
              prefix={<UserOutlined className="text-gray-400 mr-1" />}
              placeholder="e.g. John Doe"
              className="!h-11 !rounded-lg"
            />
          </Form.Item>

          <Form.Item
            label={<span className="font-medium text-gray-700">Email Address</span>}
            name="email"
            className="!mb-4"
            rules={[
              { required: true, message: "Please enter your email" },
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
            className="!mb-4"
            rules={[
              { required: true, message: "Please create a password" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-gray-400 mr-1" />}
              placeholder="At least 6 characters"
              className="!h-11 !rounded-lg"
            />
          </Form.Item>

          <Form.Item
            label={<span className="font-medium text-gray-700">Confirm Password</span>}
            name="confirmPassword"
            className="!mb-4"
            dependencies={["password"]}
            rules={[
              { required: true, message: "Please confirm your password" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Passwords do not match"));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-gray-400 mr-1" />}
              placeholder="Re-enter password"
              className="!h-11 !rounded-lg"
            />
          </Form.Item>

          <Form.Item className="!mb-4 !mt-6">
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loading}
              className="!h-11 !rounded-lg !bg-blue-600 hover:!bg-blue-700 !font-semibold !text-base shadow-md shadow-blue-500/20"
            >
              Create Account
            </Button>
          </Form.Item>
        </Form>

        <div className="mt-4 text-center">
          <Text className="text-sm text-gray-500">
            Already have an account?
          </Text>{" "}
          <Link
            to="/login"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Sign in
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default RegisterPage;
