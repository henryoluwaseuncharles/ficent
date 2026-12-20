import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { LandingPage } from "./pages/LandingPage";
import { AuthPage } from "./pages/AuthPage";
import { FindLaundryPage } from "./pages/FindLaundryPage";
import { BookingPage } from "./pages/BookingPage";
import { CustomerOrdersPage } from "./pages/CustomerOrdersPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { ProviderDashboardPage } from "./pages/ProviderDashboardPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/find-laundry" element={<FindLaundryPage />} />
        <Route
          path="/book/:providerId"
          element={
            <ProtectedRoute roles={["customer"]}>
              <BookingPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/orders"
          element={
            <ProtectedRoute roles={["customer"]}>
              <CustomerOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute roles={["customer", "provider", "admin", "support"]}>
              <OrderDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/provider"
          element={
            <ProtectedRoute roles={["provider"]}>
              <ProviderDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={["admin", "support"]}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
