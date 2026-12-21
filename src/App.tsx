import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ToastProvider } from "./components/Toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import PlaceholderPage from "./pages/PlaceholderPage";
import DashboardPage from "./pages/DashboardPage";
import PublicLiveStationPage from "./pages/PublicLiveStationPage";
import LoginPage from "./pages/LoginPage";

import RateCardPage from "./pages/shop-setup/RateCardPage";
import ResourcesPage from "./pages/shop-setup/ResourcesPage";
import StaffPage from "./pages/shop-setup/StaffPage";
import SnacksPage from "./pages/shop-setup/SnacksPage";
import LiveSessionViewPage from "./pages/shop-setup/LiveSessionViewPage";
import TaxConfigPage from "./pages/shop-setup/TaxConfigPage";
import ShopDetailsPage from "./pages/shop-setup/ShopDetailsPage";

import SystemUsagePage from "./pages/reports/SystemUsagePage";
import DailyRevenuePage from "./pages/reports/DailyRevenuePage";
import MonthlyRevenuePage from "./pages/reports/MonthlyRevenuePage";
import SnacksReportPage from "./pages/reports/SnacksReportPage";
import ActivityTimelinePage from "./pages/reports/ActivityTimelinePage";
import ExpensesPage from "./pages/reports/ExpensesPage";
import NeonUsagePage from "./pages/admin/NeonUsagePage";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        Checking session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/live/:id" element={<PublicLiveStationPage />} />
            <Route
              path="/"
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              {/* Phase 1: Shop Setup */}
              <Route path="shop-setup/rate-card" element={<RateCardPage />} />
              <Route path="shop-setup/resources" element={<ResourcesPage />} />
              <Route path="shop-setup/staff" element={<StaffPage />} />
              <Route path="shop-setup/snacks" element={<SnacksPage />} />
              <Route
                path="shop-setup/live-session"
                element={<LiveSessionViewPage />}
              />
              <Route path="shop-setup/tax" element={<TaxConfigPage />} />
              <Route path="shop-setup/details" element={<ShopDetailsPage />} />

              {/* Phase 1: Reports */}
              <Route path="reports/usage" element={<SystemUsagePage />} />
              <Route
                path="reports/daily-revenue"
                element={<DailyRevenuePage />}
              />
              <Route
                path="reports/monthly-revenue"
                element={<MonthlyRevenuePage />}
              />
              <Route path="reports/snacks" element={<SnacksReportPage />} />
              <Route
                path="reports/timeline"
                element={<ActivityTimelinePage />}
              />
              <Route path="reports/expenses" element={<ExpensesPage />} />

              {/* Admin-only */}
              <Route path="admin/neon-usage" element={<NeonUsagePage />} />

              {/* Phase 3+ */}
              <Route
                path="rewards/*"
                element={
                  <PlaceholderPage
                    title="Rewards Setup & CRM"
                    phase="Phase 3"
                    description="Membership plans (Hours, Wallet, Discount), loyalty points, and customer credit tracking."
                  />
                }
              />
              <Route
                path="devices/*"
                element={
                  <PlaceholderPage
                    title="Device Control"
                    phase="Phase 4"
                    description="PC Lock agent, TV Lock, and Smart Plug hardware integrations."
                  />
                }
              />
              <Route
                path="bookings"
                element={
                  <PlaceholderPage
                    title="Advanced Bookings"
                    phase="Phase 3"
                    description="Online & phone-in seat reservations with List and Seat views."
                  />
                }
              />
              <Route
                path="tournaments"
                element={
                  <PlaceholderPage
                    title="Tournaments"
                    phase="Phase 3"
                    description="Multi-game tournament brackets, entry fees, and prize pools."
                  />
                }
              />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}
