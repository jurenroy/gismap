import { createBrowserRouter, Navigate } from "react-router-dom";
import GuestHomepage from "./pages/Guest/GuestHomepage.jsx";
import GuestMapTemplates from "./pages/Guest/MapTemplates/GuestMapTemplates.jsx";
import StaffMapTemplates from "./pages/Staff/MapTemplates/StaffMapTemplates.jsx";
import UserMapPage from "./pages/User/UserMapPage.jsx";
import Dashboard from "./pages/User/UserDashboard.jsx";
import AdminHomePage from "./pages/Admin/AdminHomePage.jsx";
import StaffHomePage from "./pages/Staff/StaffHomePage.jsx";
import FullMapView from "./components/FullMapView.jsx";
import StaffRegister from "./pages/Staff/StaffRegister.jsx";
import LoginPage from "./pages/Authentication/LoginPage.jsx";
import NotFoundPage from "./pages/NotFound";
import UserRegistrationPage from "./pages/Registration/UserRegistrationPage.jsx";
import UserProfile from "./pages/User/UserProfilePage.jsx";
import EditProfile from "./components/EditProfile.jsx";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminProtectedRoute from "./components/StaffProtectedRoute.jsx";
import ActivationPending from "./waitingPages/ActivationPending.jsx";
import ActivateAccountPage from "./waitingPages/ActivateAccountPage.jsx";
import ResetPassword from "./pages/ResetPassword/ResetPassword.jsx";
import ResetPasswordConfirm from "./pages/ResetPassword/ResetPasswordConfirm.jsx";
import StaffGuestOrders from "./pages/Staff/MapTemplates/StaffGuestOrders.jsx";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "./constants";

function Logout() {
  try {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
  } catch (error) {
    console.error("Error during logout:", error);
  }
  return <Navigate to="/" />;
}

function AdminLogout() {
  try {
    localStorage.removeItem("adminAccessToken");
    localStorage.removeItem("adminRefreshToken");
    localStorage.removeItem("adminAuthData");
  } catch (error) {
    console.error("Error during admin logout:", error);
  }
  return <Navigate to="/admin" />;
}

function RegisterAndLogout() {
  try {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
  } catch (error) {
    console.error("Error during register logout:", error);
  }
  return <UserRegistrationPage />;
}

const router = createBrowserRouter([

  // GUEST ROUTINGS
  {
    path: "/guest",
    element: <GuestHomepage />,
  },
  {
    path: "/guest/map-templates",
    element: <GuestMapTemplates />,
  },

  // STAFF MAP TEMPLATES
  {
    path: "/staff/map-templates",
    element: (
      <AdminProtectedRoute>
        <StaffMapTemplates />
      </AdminProtectedRoute>
    ),
  },
  // FULL MAP VIEW FOR STAFF
  {
    path: "/map-view/:requestFormId",
    element: (
      <AdminProtectedRoute>
        <FullMapView />
      </AdminProtectedRoute>
    ),
  },

  // STAFF GUEST ORDERS
  {
    path: "/staff/guest-orders",
    element: (
      <AdminProtectedRoute>
        <StaffGuestOrders />
      </AdminProtectedRoute>
    ),
  },

  // USER ROUTINGS
  {
    path: "/",
    element: <LoginPage />,
  },

  {
    path: "/register",
    element: <UserRegistrationPage />,
  },

  {
    path: "/staff/register",
    element: <StaffRegister />,
  },

  {
    path: "user/activate/:uid/:token",
    element: <ActivateAccountPage />,
  },

  {
    path: "/activation-pending",
    element: <ActivationPending />,
  },

  {
    path: "/reset-password",
    element: <ResetPassword />,
  },

  {
    path: "/reset-password/confirm",
    element: <ResetPasswordConfirm />,
  },

  {
    path: "/user/homepage",
    element: (
      <ProtectedRoute requiredPermission="view_requests">
        <Dashboard />
      </ProtectedRoute>
    ),
  },

  {
    path: "/user/profile",
    element: (
      <ProtectedRoute>
        <UserProfile />
      </ProtectedRoute>
    ),
  },

  {
    path: "/user/edit-profile",
    element: (
      <ProtectedRoute>
        <EditProfile />
      </ProtectedRoute>
    ),
  },

  {
    path: "/user/map",
    element: (
      <ProtectedRoute requiredPermission="create_requests">
        <UserMapPage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/staff/homepage",
    element: (
      <AdminProtectedRoute>
        <StaffHomePage />
      </AdminProtectedRoute>
    ),
  },

  {
    path: "/superadmin/homepage",
    element: (
      <AdminProtectedRoute>
        <AdminHomePage />
      </AdminProtectedRoute>
    ),
  },

  {
    path: "/staff/logout",
    element: <AdminLogout />,
  },

  {
    path: "/user/logout",
    element: <Logout />,
  },

  {
    path: "*",
    element: <NotFoundPage />,
  },
]);

export default router;
