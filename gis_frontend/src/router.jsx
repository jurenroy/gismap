import { createBrowserRouter, Navigate } from "react-router-dom";
import UserMapPage from "./pages/User/UserMapPage.jsx";
import Dashboard from "./pages/User/UserDashboard.jsx";
import SuperAdminHomePage from "./pages/SuperAdmin/SuperAdminHomePage.jsx";
import AdminHomePage from "./pages/Admin/AdminHomePage.jsx";
import AdminRegister from "./pages/Admin/AdminRegister.jsx";
import UserLoginPage from "./pages/Authentication/UserLoginPage.jsx";
import AdminLoginPage from "./pages/Authentication/AdminLoginPage.jsx";
import NotFoundPage from "./pages/NotFound";
import UserRegistrationPage from "./pages/Registration/UserRegistrationPage.jsx";
import UserProfile from "./pages/User/UserProfilePage.jsx";
import EditProfile from "./components/EditProfile.jsx";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminProtectedRoute from "./components/AdminProtectedRoute";
import ActivationPending from "./waitingPages/ActivationPending.jsx";
import ActivateAccountPage from "./waitingPages/ActivateAccountPage.jsx";
import ResetPassword from "./pages/ResetPassword/ResetPassword.jsx";
import ResetPasswordConfirm from "./pages/ResetPassword/ResetPasswordConfirm.jsx";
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
    localStorage.removeItem('adminAccessToken');
    localStorage.removeItem('adminRefreshToken');
    localStorage.removeItem("adminUsername");
    localStorage.removeItem("isAdmin");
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
  // USER ROUTINGS
  {
    path: "/",
    element: <UserLoginPage />,
  },

  {
    path: "/register",
    element: <RegisterAndLogout />,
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
    path: "/admin",
    element: <AdminLoginPage />,
  },

  {
    path: "/admin/homepage",
    element: (
      <AdminProtectedRoute>
        <AdminHomePage />
      </AdminProtectedRoute>
    ),
  },

  {
    path: "/admin/register",
    element: (
      <AdminProtectedRoute>
        <AdminRegister />
      </AdminProtectedRoute>
    ),
  },

  {
    path: "/admin/logout",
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


  //SUPERADMIN
  {
    path: "/superadmin/homepage",
    element: (
      <SuperAdminHomePage />
    ),
  },
]);

export default router;
