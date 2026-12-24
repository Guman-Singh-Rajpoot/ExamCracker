const DEFAULT_PROD_API_BASE = "https://examcracker-backend-rkl5.onrender.com";

export function resolveApiBase(rawValue, isProd = Boolean(import.meta.env?.PROD)) {
  const trimmed = (rawValue ?? "").trim();
  if (!trimmed) {
    return isProd ? DEFAULT_PROD_API_BASE : "";
  }
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, "")}`;
  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return isProd ? DEFAULT_PROD_API_BASE : "";
  }
}

export function buildApiUrl(path, base = API_BASE) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export const API_BASE = resolveApiBase(import.meta.env?.VITE_API_BASE);

const STORAGE_KEY = "examcracker.auth";

export function getStoredAuth() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

export function storeAuth(auth) {
  if (auth) localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  else localStorage.removeItem(STORAGE_KEY);
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function tryRefresh() {
  const stored = getStoredAuth();
  if (!stored?.refresh) return null;
  try {
    const resp = await fetch(buildApiUrl("/api/auth/refresh/"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: stored.refresh }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const next = {
      ...stored,
      access: data.access,
      refresh: data.refresh || stored.refresh,
    };
    storeAuth(next);
    return next.access;
  } catch {
    return null;
  }
}

export async function api(
  path,
  { method = "GET", body, headers = {}, raw = false } = {},
) {
  const stored = getStoredAuth();
  const doFetch = (token) =>
    fetch(buildApiUrl(path), {
      method,
      headers: {
        ...(body !== undefined && !(body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
    });

  let resp = await doFetch(stored?.access);
  if (resp.status === 401 && stored?.refresh) {
    const newToken = await tryRefresh();
    if (newToken) resp = await doFetch(newToken);
  }

  if (raw) return resp;
  const text = await resp.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!resp.ok) {
    const detail =
      data?.detail ||
      data?.message ||
      (typeof data === "string" ? data : "Request failed");
    throw new ApiError(detail, resp.status, data);
  }
  return data;
}

export const endpoints = {
  login: (username, password) =>
    api("/api/auth/login/", { method: "POST", body: { username, password } }),
  register: (payload) =>
    api("/api/auth/register/", { method: "POST", body: payload }),
  profile: () => api("/api/auth/profile/"),
  updateProfile: (payload) =>
    api("/api/auth/profile/", { method: "PATCH", body: payload }),
  updateStudentProfile: (payload) =>
    api("/api/auth/profile/student/", { method: "PATCH", body: payload }),

  examCategories: () => api(`/api/exam-categories/`),
  examinations: (params = "") => api(`/api/examinations/${params}`),
  aiGenerateQuestions: (body) => api(`/api/ai/generate-questions/`, { method: "POST", body }),
  aiJobs: () => api(`/api/ai/jobs/`),
  subjects: (params = "") => api(`/api/subjects/${params}`),
  topics: (params = "") => api(`/api/topics/${params}`),
  questionTypes: () => api("/api/question-types/"),
  difficultyLevels: () => api("/api/difficulty-levels/"),
  questions: (params = "") => api(`/api/questions/${params}`),
  practicePool: (params = "") => api(`/api/questions/practice_pool/${params}`),
  submitPractice: (payload) =>
    api("/api/practice/submit/", { method: "POST", body: payload }),

  currentAffairs: (params = "") => api(`/api/current-affairs/${params}`),
  affairsArchive: () => api("/api/current-affairs/archive/"),
  affairsToday: () => api("/api/current-affairs/today/"),

  mockTests: (params = "") => api(`/api/mock-tests/${params}`),
  startMockTest: (id) =>
    api(`/api/mock-tests/${id}/start/`, { method: "POST" }),
  attemptFull: (id) => api(`/api/test-attempts/${id}/detail_full/`),
  submitAttempt: (id, payload) =>
    api(`/api/test-attempts/${id}/submit/`, { method: "POST", body: payload }),
  myAttempts: (params = "") => api(`/api/test-attempts/${params}`),

  dashboardSummary: () => api("/api/dashboard/summary/"),
  incorrectNotebook: () => api("/api/revision/incorrect/"),
  bookmarks: () => api("/api/revision/bookmarks/"),
  toggleBookmark: (question) =>
    api("/api/revision/toggle-bookmark/", {
      method: "POST",
      body: { question },
    }),
  revisionQueue: () => api("/api/revision/queue/"),

  reportQuestion: (payload) =>
    api("/api/question-reports/", { method: "POST", body: payload }),

  adminStats: () => api("/api/admin/stats/"),
  adminUsers: () => api("/api/admin/users/"),
  adminActivity: () => api("/api/admin/activity/"),
  adminSetStatus: (id, status) =>
    api(`/api/admin/questions/${id}/set-status/`, {
      method: "POST",
      body: { status },
    }),
  adminImportCsv: (file) => {
    const form = new FormData();
    form.append("file", file);
    return api("/api/admin/questions/import-csv/", {
      method: "POST",
      body: form,
    });
  },
  adminCreateQuestion: (payload) =>
    api("/api/questions/", { method: "POST", body: payload }),
  adminUpdateQuestion: (id, payload) =>
    api(`/api/questions/${id}/`, { method: "PUT", body: payload }),
  adminDeleteQuestion: (id) =>
    api(`/api/questions/${id}/`, { method: "DELETE" }),
  adminReports: (status = "open") =>
    api(`/api/question-reports/?status=${status}`),
  adminResolveReport: (id, payload) =>
    api(`/api/question-reports/${id}/`, { method: "PATCH", body: payload }),
};
