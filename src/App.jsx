import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import AdminLayout from "./components/AdminLayout";
import AppLayout from "./components/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicLayout from "./components/PublicLayout";
import PublicOnlyRoute from "./components/PublicOnlyRoute";
import SiteLayout from "./components/SiteLayout";
import AdminCourtsPage from "./pages/AdminCourtsPage";
import AdminEquipmentPage from "./pages/AdminEquipmentPage";
import AdminPage from "./pages/AdminPage";
import WeeklyReportsPage from "./pages/WeeklyReportsPage";
import BookingDetailsPage from "./pages/BookingDetailsPage";
import CourtSchedulePage from "./pages/CourtSchedulePage";
import DashboardPage from "./pages/DashboardPage";
import FindBookingPage from "./pages/FindBookingPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage";
import ItemsPage from "./pages/ItemsPage";
import LoginPage from "./pages/LoginPage";
import MyBookings from "./pages/MyBookings";
import NotFoundPage from "./pages/NotFoundPage";
import PaymentPage from "./pages/PaymentPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";
import "./App.css";

function RootRedirect() {
  const [searchParams] = useSearchParams();
  const { hash } = useLocation();
  const token = searchParams.get("resetToken");

  if (token) {
    return (
      <Navigate
        to={`/reset-password?resetToken=${encodeURIComponent(token)}`}
        replace
      />
    );
  }

  if (hash === "#about") return <Navigate to="/about" replace />;
  return <HomePage />;
}

function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/about" element={<AboutPage />} />
        <Route
          path="/book-court"
          element={<Navigate to="/schedule" replace />}
        />
        <Route path="/schedule" element={<CourtSchedulePage />} />
        <Route path="/booking" element={<BookingDetailsPage />} />
        <Route path="/payment/:bookingId" element={<PaymentPage />} />
        <Route path="/find-booking" element={<FindBookingPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route element={<PublicOnlyRoute />}>
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/items" element={<ItemsPage />} />
        </Route>

        <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
          <Route element={<AdminLayout />}>
            <Route
              path="/admin"
              element={<Navigate to="/admin/bookings" replace />}
            />
            <Route path="/admin/courts" element={<AdminCourtsPage />} />
            <Route path="/admin/equipment" element={<AdminEquipmentPage />} />
            <Route path="/admin/bookings" element={<AdminPage />} />
            <Route path="/admin/reports" element={<WeeklyReportsPage />} />
            <Route path="/admin/profile" element={<ProfilePage />} />
          </Route>
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
