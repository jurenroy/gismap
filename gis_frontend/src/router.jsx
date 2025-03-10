import { createBrowserRouter, Navigate } from "react-router-dom";
import UserHomePage from "./pages/Home/UserHomePage.jsx";
import AdminHomePage from "./pages/Admin/AdminHomePage.jsx";
import AdminRegister from "./pages/Admin/AdminRegister.jsx";
import UserLoginPage from "./pages/Authentication/UserLoginPage.jsx";
import AdminLoginPage from "./pages/Authentication/AdminLoginPage.jsx";
import NotFoundPage from "./pages/NotFound";
import RegisterPage from "./pages/Registration/RegistrationPage.jsx";
import EditProfile from "./components/EditProfile.jsx";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminProtectedRoute from "./components/AdminProtectedRoute";
import ActivationPending from "./waitingPages/ActivationPending.jsx";
import ActivateAccountPage from "./waitingPages/ActivateAccountPage.jsx";
import ResetPassword from "./pages/ResetPassword/ResetPassword.jsx";
import ResetPasswordConfirm from "./pages/ResetPassword/ResetPasswordConfirm.jsx";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "./constants";
import CertificatePage from "./components/CertificatePage.jsx";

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
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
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
  return <RegisterPage />;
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
      <ProtectedRoute>
        <UserHomePage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/user/edit-profile",
    element: <EditProfile />,
  },

  {
    path: "/user/certificate",
    element: <CertificatePage />,
  },

  {
    path: "/logout",
    element: <Logout />,
  },

  // ADMIN ROUTINGS
  {
    path: "/admin",
    element: <AdminLoginPage />,
  },

  {
    path: "/admin/register",
    element: <AdminRegister />,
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
    path: "/admin/logout",
    element: <AdminLogout />,
  },

  {
    path: "*",
    element: <NotFoundPage />,
  },
]);

export default router;
