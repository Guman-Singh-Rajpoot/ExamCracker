import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider, LangProvider } from "./context/ThemeContext";
import { ToastProvider } from "./components/ui/Toast";
import RequireAuth from "./components/RequireAuth";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import CurrentAffairs from "./pages/CurrentAffairs";
import Practice from "./pages/Practice";
import Exams from "./pages/Exams";
import MockTests from "./pages/MockTests";
import PYQ from "./pages/PYQ";
import Bookmarks from "./pages/Bookmarks";
import Revision from "./pages/Revision";
import Performance from "./pages/Performance";
import Profile from "./pages/Profile";
import Pricing from "./pages/Pricing";
import Subscription from "./pages/Subscription";
import AdminDashboard from "./pages/admin/AdminDashboard";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      <LangProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route element={<RequireAuth />}>
                  <Route element={<Layout />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/current-affairs" element={<CurrentAffairs />} />
                    <Route path="/practice" element={<Practice />} />
                    <Route path="/exams" element={<Exams />} />
                    <Route path="/exams/:id" element={<Exams />} />
                    <Route path="/mock-tests" element={<MockTests />} />
                    <Route path="/mock-tests/:testId" element={<MockTests />} />
                    <Route
                      path="/mock-tests/:testId/result/:attemptId"
                      element={<MockTests />}
                    />
                    <Route path="/pyq" element={<PYQ />} />
                    <Route path="/bookmarks" element={<Bookmarks />} />
                    <Route path="/revision" element={<Revision />} />
                    <Route path="/performance" element={<Performance />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/subscription" element={<Subscription />} />
                    <Route element={<RequireAuth adminOnly />}>
                      <Route path="/admin" element={<AdminDashboard />} />
                    </Route>
                  </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </LangProvider>
    </ThemeProvider>
  </StrictMode>,
);