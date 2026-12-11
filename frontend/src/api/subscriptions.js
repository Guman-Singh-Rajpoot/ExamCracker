import { api } from "./client";

export const subscriptionsApi = {
  getPlans: () => api("/api/subscriptions/plans/", { auth: false }),
  getCurrent: () => api("/api/subscriptions/current/"),
  createOrder: (planCode) =>
    api("/api/subscriptions/create-order/", { method: "POST", body: { plan_code: planCode } }),
  verifyPayment: (payload) =>
    api("/api/subscriptions/verify-payment/", { method: "POST", body: payload }),
  cancel: () => api("/api/subscriptions/cancel/", { method: "POST" }),
  getPayments: () => api("/api/subscriptions/payments/"),
};
