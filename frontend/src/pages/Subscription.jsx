import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { subscriptionsApi } from "../api/subscriptions";
import { useToast } from "../components/ui/Toast";

function UsageMeter({ label, used, limit }) {
  const isUnlimited = limit === null || limit === undefined;
  const pct = isUnlimited ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">
          {used} / {isUnlimited ? "Unlimited" : limit}
        </span>
      </div>
      {!isUnlimited && (
        <div className="mt-2.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-indigo-600"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function Subscription() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [cur, hist] = await Promise.all([
        subscriptionsApi.getCurrent(),
        subscriptionsApi.getPayments(),
      ]);
      setData(cur);
      setPayments(hist || []);
    } catch (err) {
      toast.push(err.message || "Failed to load subscription details.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCancel() {
    if (!window.confirm("Cancel auto-renewal? You will keep access until the end of your billing period.")) {
      return;
    }
    setCancelling(true);
    try {
      const res = await subscriptionsApi.cancel();
      toast.push(res.detail || "Subscription cancellation scheduled.", "success");
      await load();
    } catch (err) {
      toast.push(err.message || "Unable to cancel subscription.", "error");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6 space-y-4">
        <div className="h-36 rounded-2xl bg-slate-100 animate-pulse" />
        <div className="h-48 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  const sub = data?.subscription;
  const plan = sub?.plan;
  const usage = data?.usage || {};
  const isPaid = plan && plan.code !== "free";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Subscription & Billing</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your ExamCracker plan, usage limits, and payment history.
          </p>
        </div>
        <Link
          to="/pricing"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
        >
          {isPaid ? "Change Plan" : "Upgrade Plan"}
        </Link>
      </div>

      {/* Current Plan Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-bold text-slate-900">{plan?.name || "Free"} Plan</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                {sub?.status || "active"}
              </span>
              {sub?.cancel_at_period_end && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  Cancels at period end
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1">
              ₹{plan?.price_inr ?? 0} / {plan?.billing_interval || "month"}
              {sub?.expiry_date && (
                <> • Valid until {new Date(sub.expiry_date).toLocaleDateString("en-IN", { dateStyle: "medium" })}</>
              )}
            </p>
          </div>

          {isPaid && !sub?.cancel_at_period_end && (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-sm font-medium hover:bg-rose-50 transition cursor-pointer disabled:opacity-50"
            >
              {cancelling ? "Cancelling..." : "Cancel Subscription"}
            </button>
          )}
        </div>

        {/* Usage Meters */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <UsageMeter
            label="Daily Practice Questions"
            used={usage.daily_practice_used ?? 0}
            limit={usage.daily_practice_limit}
          />
          <UsageMeter
            label="Monthly Mock Tests"
            used={usage.monthly_mock_tests_used ?? 0}
            limit={usage.monthly_mock_test_limit}
          />
          <UsageMeter
            label="Saved Bookmarks"
            used={usage.bookmarks_used ?? 0}
            limit={usage.bookmark_limit}
          />
        </div>
      </div>

      {/* Payment History */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Payment History</h2>
        </div>
        {payments.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No payment transactions yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-6 font-semibold">Date</th>
                  <th className="py-3 px-6 font-semibold">Plan</th>
                  <th className="py-3 px-6 font-semibold">Amount</th>
                  <th className="py-3 px-6 font-semibold">Status</th>
                  <th className="py-3 px-6 font-semibold">Payment ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-6 text-slate-700">
                      {new Date(tx.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                    </td>
                    <td className="py-3 px-6 font-medium text-slate-900">{tx.plan_name}</td>
                    <td className="py-3 px-6 text-slate-800">₹{tx.amount_inr}</td>
                    <td className="py-3 px-6">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          tx.status === "captured"
                            ? "bg-emerald-50 text-emerald-700"
                            : tx.status === "failed"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 px-6 font-mono text-xs text-slate-500">
                      {tx.razorpay_payment_id || tx.razorpay_order_id || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
