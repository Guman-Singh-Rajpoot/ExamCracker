import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { subscriptionsApi } from "../api/subscriptions";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";

const FAQS = [
  {
    q: "How does monthly billing work?",
    a: "Paid plans (Premium and Pro) are billed monthly in Indian Rupees (INR). Your subscription activates immediately after payment verification and remains active for 30 days.",
  },
  {
    q: "Can I cancel my subscription anytime?",
    a: "Yes. You can cancel from your Subscription Management page at any time. Your paid benefits remain active until the end of your current 30-day billing period.",
  },
  {
    q: "Is my payment secure?",
    a: "All payments are processed securely via Razorpay with server-side HMAC-SHA256 signature verification. ExamCracker never stores your card, UPI, or banking credentials.",
  },
  {
    q: "What happens if I downgrade or my plan expires?",
    a: "Your account automatically reverts to the Free plan. Your past practice history, mock test scores, and up to 20 bookmarks remain safe.",
  },
];

const COMPARISON_ROWS = [
  { label: "Daily practice questions", free: "10 / day", premium: "50 / day", pro: "Unlimited (fair-use)" },
  { label: "Full mock tests", free: "1 / month", premium: "10 / month", pro: "Unlimited" },
  { label: "Question bookmarks", free: "Up to 20", premium: "Up to 500", pro: "Unlimited" },
  { label: "Previous-year questions (PYQs)", free: false, premium: true, pro: true },
  { label: "Detailed explanations", free: false, premium: true, pro: true },
  { label: "Weak-topic identification", free: false, premium: true, pro: true },
  { label: "Smart revision system", free: false, premium: true, pro: true },
  { label: "Personalized study recommendations", free: false, premium: false, pro: true },
  { label: "Advanced revision scheduling", free: false, premium: false, pro: true },
  { label: "Ad-free experience", free: false, premium: true, pro: true },
];

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Pricing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [plans, setPlans] = useState([]);
  const [currentPlanCode, setCurrentPlanCode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const planList = await subscriptionsApi.getPlans();
        if (active) setPlans(planList);
        if (user) {
          const cur = await subscriptionsApi.getCurrent();
          if (active && cur?.subscription?.plan?.code) {
            setCurrentPlanCode(cur.subscription.plan.code);
          }
        }
      } catch (err) {
        if (active) toast.push(err.message || "Failed to load plans.", "error");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  async function handleUpgrade(plan) {
    if (!user) {
      navigate("/login?next=/pricing");
      return;
    }
    if (plan.code === "free" || plan.code === currentPlanCode) return;

    setProcessingPlan(plan.code);
    try {
      const order = await subscriptionsApi.createOrder(plan.code);
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.push("Unable to load Razorpay checkout. Please check your connection.", "error");
        setProcessingPlan(null);
        return;
      }

      const options = {
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: "ExamCracker",
        description: `${plan.name} Plan – Monthly Subscription`,
        order_id: order.order_id,
        prefill: {
          name: user.first_name || user.username || "",
          email: user.email || "",
        },
        theme: { color: "#4f46e5" },
        handler: async (response) => {
          try {
            const res = await subscriptionsApi.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setCurrentPlanCode(res.subscription?.plan?.code || plan.code);
            toast.push(res.detail || `Upgraded to ${plan.name}!`, "success");
            navigate("/subscription");
          } catch (err) {
            toast.push(err.message || "Payment verification failed.", "error");
          } finally {
            setProcessingPlan(null);
          }
        },
        modal: {
          ondismiss: () => setProcessingPlan(null),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        toast.push(resp?.error?.description || "Payment failed. Please try again.", "error");
        setProcessingPlan(null);
      });
      rzp.open();
    } catch (err) {
      toast.push(err.message || "Could not initiate payment.", "error");
      setProcessingPlan(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl text-indigo-600">
            <span>ExamCracker</span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            {user ? (
              <>
                <Link to="/dashboard" className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                  Dashboard
                </Link>
                <Link
                  to="/subscription"
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
                >
                  My Subscription
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {/* Hero */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase bg-indigo-50 text-indigo-700 mb-3">
            Simple Monthly Pricing
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Choose the right plan for your exam preparation
          </h1>
          <p className="mt-3 text-base sm:text-lg text-slate-600">
            Start free and upgrade anytime. Transparent monthly billing in INR with instant access.
          </p>
        </div>

        {/* Plan Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {plans.map((plan) => {
              const isCurrent = currentPlanCode === plan.code;
              const isPopular = plan.is_popular;
              return (
                <div
                  key={plan.code}
                  className={`relative flex flex-col rounded-2xl bg-white p-6 sm:p-8 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                    isPopular
                      ? "border-2 border-indigo-600 shadow-lg ring-4 ring-indigo-50"
                      : "border border-slate-200 shadow-sm"
                  }`}
                >
                  {isPopular && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-600 text-white shadow">
                      Most Popular
                    </span>
                  )}
                  {!isPopular && plan.is_best_value && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-600 text-white shadow">
                      Best Value
                    </span>
                  )}

                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-slate-900">{plan.name}</h2>
                    {isCurrent && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Current Plan
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{plan.tagline}</p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-slate-900">₹{plan.price_inr}</span>
                    <span className="text-sm text-slate-500">/month</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {plan.price_inr === 0 ? "Free forever" : "Billed monthly • Cancel anytime"}
                  </p>

                  <button
                    type="button"
                    disabled={isCurrent || processingPlan === plan.code || (plan.code === "free" && Boolean(user))}
                    onClick={() => handleUpgrade(plan)}
                    className={`mt-6 w-full py-2.5 px-4 rounded-xl font-semibold text-sm transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      isCurrent
                        ? "bg-slate-100 text-slate-500"
                        : isPopular
                        ? "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
                        : plan.code === "pro"
                        ? "bg-slate-900 text-white hover:bg-slate-800"
                        : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                    }`}
                  >
                    {isCurrent
                      ? "Current Plan"
                      : processingPlan === plan.code
                      ? "Starting Checkout..."
                      : plan.price_inr === 0
                      ? user
                        ? "Included"
                        : "Start Free"
                      : `Upgrade to ${plan.name}`}
                  </button>

                  <ul className="mt-6 space-y-2.5 text-sm text-slate-700 flex-1">
                    {(plan.features || []).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-0.5 text-emerald-600 font-bold">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        {/* Feature Comparison Table */}
        <section className="mt-16 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200">
            <h2 className="text-xl font-bold text-slate-900">Feature Comparison</h2>
            <p className="text-sm text-slate-500 mt-0.5">Compare limits and preparation tools across all plans.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-6 font-semibold">Feature</th>
                  <th className="py-3.5 px-6 font-semibold text-center">Free (₹0)</th>
                  <th className="py-3.5 px-6 font-semibold text-center text-indigo-700">Premium (₹199)</th>
                  <th className="py-3.5 px-6 font-semibold text-center">Pro (₹299)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-6 font-medium text-slate-800">{row.label}</td>
                    {["free", "premium", "pro"].map((tier) => {
                      const val = row[tier];
                      return (
                        <td key={tier} className="py-3.5 px-6 text-center">
                          {typeof val === "boolean" ? (
                            val ? (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 font-bold">
                                ✓
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
                                —
                              </span>
                            )
                          ) : (
                            <span className="font-medium text-slate-700">{val}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Security & Cancellation */}
        <section className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h3 className="font-bold text-slate-900">Payment Security</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Payments are processed in INR via Razorpay. Every transaction is verified on our servers using cryptographic signature checks before your subscription is activated.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h3 className="font-bold text-slate-900">Transparent Cancellation</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              No lock-in contracts. Cancel your monthly subscription anytime from your{" "}
              <Link to="/subscription" className="text-indigo-600 font-medium hover:underline">
                Subscription Management
              </Link>{" "}
              page and keep access until your billing period ends.
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-14">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-8">Frequently Asked Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-2xl bg-white border border-slate-200 p-6">
                <h3 className="font-semibold text-slate-900">{item.q}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
