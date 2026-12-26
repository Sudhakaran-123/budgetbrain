import { Button, Card, Row, Col, Tag } from "antd";
import {
  WalletOutlined,
  ThunderboltOutlined,
  PieChartOutlined,
  SafetyCertificateOutlined,
  RobotOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  LineChartOutlined,
  DatabaseOutlined,
} from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import heroImg from "../../assets/hero.png";

const LandingPage = () => {
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-indigo-50/30 to-white pt-12 pb-20 sm:pt-16 sm:pb-28">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-blue-300/20 blur-3xl" />
          <div className="absolute top-20 -right-32 h-96 w-96 rounded-full bg-indigo-300/20 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Heading and CTAs */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100/80 border border-blue-200/80 text-blue-700 text-xs font-semibold">
                <span className="flex h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
                <span>Smart Personal Finance &amp; AI Spending Awareness</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-gray-900 tracking-tight leading-tight">
                Master Your Money with <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">Smart Analytics</span> &amp; AI Insights
              </h1>

              <p className="text-lg text-gray-600 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                BudgetBrain combines accurate financial calculations with intelligent AI spending explanations. Track your monthly salary, categorize expenses, enforce category budgets, and uncover real spending habits with complete privacy.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                {isLoggedIn ? (
                  <Button
                    type="primary"
                    size="large"
                    icon={<ArrowRightOutlined />}
                    onClick={() => navigate("/user/dashboard")}
                    className="!bg-blue-600 hover:!bg-blue-700 !h-12 !px-8 !rounded-xl !text-base !font-semibold shadow-lg shadow-blue-500/25"
                  >
                    Go to Your Dashboard ({user?.fullName || "My Account"})
                  </Button>
                ) : (
                  <>
                    <Button
                      type="primary"
                      size="large"
                      icon={<ThunderboltOutlined />}
                      onClick={() => navigate("/register")}
                      className="!bg-blue-600 hover:!bg-blue-700 !h-12 !px-8 !rounded-xl !text-base !font-semibold shadow-lg shadow-blue-500/25 w-full sm:w-auto"
                    >
                      Get Started Free
                    </Button>
                    <Button
                      size="large"
                      onClick={() => navigate("/login")}
                      className="!h-12 !px-8 !rounded-xl !text-base !font-semibold border-gray-300 hover:border-gray-400 w-full sm:w-auto"
                    >
                      Sign In
                    </Button>
                  </>
                )}
              </div>

              {/* Trust Pills */}
              <div className="pt-6 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-medium text-gray-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircleOutlined className="text-emerald-500" />
                  Free to Get Started
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircleOutlined className="text-emerald-500" />
                  AI-Powered Insights
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircleOutlined className="text-emerald-500" />
                  Isolated User Data
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircleOutlined className="text-emerald-500" />
                  24-Hour Secure Sessions
                </span>
              </div>
            </div>

            {/* Right Column: Hero Graphic */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-md">
                <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-blue-600 to-indigo-600 opacity-20 blur-xl"></div>
                <div className="relative rounded-2xl border border-gray-200/80 bg-white p-6 shadow-2xl space-y-5">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                        B
                      </div>
                      <span className="font-bold text-gray-900">BudgetBrain Dashboard</span>
                    </div>
                    <Tag color="green">Live Demo</Tag>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                      <div>
                        <span className="text-xs text-gray-500 font-medium">Monthly Income</span>
                        <div className="text-lg font-bold text-emerald-700">₹100,000</div>
                      </div>
                      <span className="text-xl">💼</span>
                    </div>

                    <div className="flex justify-between items-center p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <div>
                        <span className="text-xs text-gray-500 font-medium">Total Spent</span>
                        <div className="text-lg font-bold text-gray-900">₹4,000</div>
                      </div>
                      <span className="text-xl">🚌</span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-900 to-indigo-900 text-white space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                        <RobotOutlined />
                        <span>BudgetBrain AI Insight:</span>
                      </div>
                      <p className="text-xs text-gray-200 leading-snug">
                        "You saved ₹96,000 (96% savings rate)! Used 80% of your Transport budget limit."
                      </p>
                    </div>
                  </div>

                  {heroImg && (
                    <div className="pt-2 flex justify-center">
                      <img src={heroImg} alt="BudgetBrain Platform" className="max-h-24 object-contain opacity-90" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Features Section */}
      <section className="py-20 bg-gray-50/60 border-t border-b border-gray-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Powerful Core Capabilities
            </h2>
            <h3 className="text-3xl font-extrabold text-gray-900 tracking-tight sm:text-4xl">
              Everything You Need for Smart Personal Financial Health
            </h3>
            <p className="text-base text-gray-500">
              Accurate financial calculations power every number on your dashboard, while intelligent AI delivers clear, actionable spending recommendations.
            </p>
          </div>

          <Row gutter={[24, 24]}>
            {/* Feature 1 */}
            <Col xs={24} md={8}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs h-full hover:shadow-md transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 text-2xl mb-4">
                  <WalletOutlined />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">Income &amp; Expense Tracking</h4>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Log transactions across categories like Food, Transport, Shopping, Bills, and Salary. Features real-time search, filters, and server pagination.
                </p>
              </Card>
            </Col>

            {/* Feature 2 */}
            <Col xs={24} md={8}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs h-full hover:shadow-md transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 text-2xl mb-4">
                  <PieChartOutlined />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">Category-Based Budgets</h4>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Set planned monthly spending limits per category. Visual progress bars alert you when you reach 80% or exceed your planned budget.
                </p>
              </Card>
            </Col>

            {/* Feature 3 */}
            <Col xs={24} md={8}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs h-full hover:shadow-md transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 text-2xl mb-4">
                  <RobotOutlined />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">AI Spending Insights</h4>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Receive personalized monthly spending summaries, pattern detection, and practical budgeting tips—with zero personal identifiers shared.
                </p>
              </Card>
            </Col>

            {/* Feature 4 */}
            <Col xs={24} md={8}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs h-full hover:shadow-md transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600 text-2xl mb-4">
                  <LineChartOutlined />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">Multi-Month Analytics</h4>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Visual comparisons of income vs expenses across the past 6 months, category spending percentages, and savings rate performance.
                </p>
              </Card>
            </Col>

            {/* Feature 5 */}
            <Col xs={24} md={8}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs h-full hover:shadow-md transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 text-2xl mb-4">
                  <DatabaseOutlined />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">100% User Isolation</h4>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Every document across all MongoDB collections strictly belongs to your authenticated <code>user_id</code>. Zero data cross-contamination.
                </p>
              </Card>
            </Col>

            {/* Feature 6 */}
            <Col xs={24} md={8}>
              <Card className="rounded-2xl border border-gray-200/80 shadow-xs h-full hover:shadow-md transition">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 text-2xl mb-4">
                  <SafetyCertificateOutlined />
                </div>
                <h4 className="text-lg font-bold text-gray-900 mb-2">Secure JWT Token Rotation</h4>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Short-lived access tokens combined with silent background refresh token rotation ensure your session stays secure and seamless.
                </p>
              </Card>
            </Col>
          </Row>
        </div>
      </section>

      {/* CTA Bottom Banner */}
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 p-8 sm:p-12 text-center text-white shadow-xl space-y-6">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              Ready to take charge of your financial habits?
            </h3>
            <p className="text-gray-300 max-w-xl mx-auto text-sm sm:text-base">
              Create an account in 30 seconds, start tracking your income and expenses, and let BudgetBrain guide your monthly savings.
            </p>
            <div className="pt-2">
              <Button
                type="primary"
                size="large"
                onClick={() => navigate(isLoggedIn ? "/user/dashboard" : "/register")}
                className="!bg-white !text-blue-900 !font-bold !h-12 !px-8 !rounded-xl hover:!bg-blue-50 border-0 shadow-lg text-base"
              >
                {isLoggedIn ? "Open My Dashboard" : "Create Free Account"}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
