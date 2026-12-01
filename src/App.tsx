import { useEffect, useState } from "react";
import { Navigate, Outlet, Route, Routes, useOutletContext } from "react-router-dom";
import NotificationsProvider from "./components/notifications/NotificationsProvider";
import AccountPlanProvider from "./components/plan/AccountPlanProvider";
import ToastProvider from "./components/ui/ToastProvider";
import { API_URL } from "./config";
import { toCurrentUser } from "./lib/currentUser";
import AdminAccountDetailPage from "./pages/admin/accounts/AdminAccountDetailPage";
import AdminAccountsPage from "./pages/admin/accounts/AdminAccountsPage";
import AdminDeliveriesPage from "./pages/admin/deliveries/AdminDeliveriesPage";
import AdminEndpointDetailPage from "./pages/admin/endpoints/AdminEndpointDetailPage";
import AdminEndpointsPage from "./pages/admin/endpoints/AdminEndpointsPage";
import AdminOverviewPage from "./pages/admin/overview/AdminOverviewPage";
import AdminProjectDetailPage from "./pages/admin/projects/AdminProjectDetailPage";
import AdminProjectsPage from "./pages/admin/projects/AdminProjectsPage";
import ConfirmAccountPage from "./pages/auth/ConfirmAccountPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import LoginPage from "./pages/auth/LoginPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import SignupPage from "./pages/auth/SignupPage";
import NotFoundPage from "./pages/NotFoundPage";
import ContactPage from "./pages/public/ContactPage";
import PrivacyPolicyPage from "./pages/public/PrivacyPolicyPage";
import TermsOfServicePage from "./pages/public/TermsOfServicePage";
import SupportDashboardPage from "./pages/support/dashboard/DashboardPage";
import DeliveriesPage from "./pages/support/deliveries/DeliveriesPage";
import IngestRejectionsPage from "./pages/support/deliveries/IngestRejectionsPage";
import MessageDetailPage from "./pages/support/deliveries/MessageDetailPage";
import EndpointDetailPage from "./pages/support/endpoints/EndpointDetailPage";
import EndpointsPage from "./pages/support/endpoints/EndpointsPage";
import ProjectDetailPage from "./pages/support/projects/ProjectDetailPage";
import ProjectsPage from "./pages/support/projects/ProjectsPage";
import ReplayPage from "./pages/support/replay/ReplayPage";
import PlanPage from "./pages/support/settings/PlanPage";
import SettingsPage from "./pages/support/settings/SettingsPage";
import type { CurrentUser, UserProfile } from "./types/user";

const isAuthenticated = () => Boolean(localStorage.getItem("token"));

function ProfileLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#EBEFEC] text-sm font-medium text-[#53665A]">
      Loading your workspace...
    </div>
  );
}

function PrivateRoute() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(isAuthenticated());
  const [unauthorized, setUnauthorized] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      return;
    }

    let active = true;

    async function loadProfile(authToken: string) {
      try {
        const response = await fetch(`${API_URL}/auth/profile`, {
          headers: { Accept: "application/json", Authorization: authToken },
        });

        if (!active) return;

        if (response.status === 401) {
          localStorage.removeItem("token");
          setUnauthorized(true);
          return;
        }

        if (!response.ok) return;

        const data = (await response.json()) as UserProfile;

        if (active) setProfile(data);
      } catch {
        // Network failure: fall through to the sign-in redirect below.
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile(token);

    return () => {
      active = false;
    };
  }, []);

  if (!isAuthenticated() || unauthorized) {
    return <Navigate to="/users/sign_in" replace />;
  }

  if (loading) {
    return <ProfileLoadingScreen />;
  }

  if (!profile) {
    return <Navigate to="/users/sign_in" replace />;
  }

  const user = toCurrentUser(profile);

  return (
    <ToastProvider>
      <NotificationsProvider>
        <AccountPlanProvider user={user}>
          <Outlet context={user} />
        </AccountPlanProvider>
      </NotificationsProvider>
    </ToastProvider>
  );
}

// UX-only guard: the backend remains the real authorization boundary.
function AdminRoute() {
  const user = useOutletContext<CurrentUser>();

  if (user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet context={user} />;
}

function App() {
  return (
    <Routes>
      <Route path="/users/sign_in" element={<LoginPage />} />
      <Route path="/users/sign_up" element={<SignupPage />} />
      <Route path="/users/password/new" element={<ForgotPasswordPage />} />
      <Route path="/users/password/edit" element={<ResetPasswordPage />} />
      <Route path="/confirm" element={<ConfirmAccountPage />} />
      <Route path="/privacy" element={<PrivacyPolicyPage />} />
      <Route path="/terms" element={<TermsOfServicePage />} />
      <Route path="/contact" element={<ContactPage />} />

      <Route element={<PrivateRoute />}>
        <Route path="/" element={<SupportDashboardPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/endpoints" element={<EndpointsPage />} />
        <Route path="/deliveries" element={<DeliveriesPage />} />
        <Route path="/deliveries/rejections" element={<IngestRejectionsPage />} />
        <Route path="/replay" element={<ReplayPage />} />
        <Route path="/projects/:projectId/endpoints/:endpointId" element={<EndpointDetailPage />} />
        <Route
          path="/projects/:projectId/endpoints/:endpointId/deliveries/:messageId"
          element={<MessageDetailPage />}
        />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/plan" element={<PlanPage />} />
        <Route path="/admin" element={<AdminRoute />}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="accounts" element={<AdminAccountsPage />} />
          <Route path="accounts/:accountId" element={<AdminAccountDetailPage />} />
          <Route path="accounts/:accountId/projects/:projectId" element={<AdminProjectDetailPage />} />
          <Route path="accounts/:accountId/projects/:projectId/endpoints/:endpointId" element={<AdminEndpointDetailPage />} />
          <Route path="accounts/:accountId/projects/:projectId/endpoints/:endpointId/deliveries" element={<AdminDeliveriesPage />} />
          <Route path="projects" element={<AdminProjectsPage />} />
          <Route path="projects/:projectId" element={<AdminProjectDetailPage />} />
          <Route path="endpoints" element={<AdminEndpointsPage />} />
          <Route path="endpoints/:endpointId" element={<AdminEndpointDetailPage />} />
          <Route path="deliveries" element={<AdminDeliveriesPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
