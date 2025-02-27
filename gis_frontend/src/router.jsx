import { createBrowserRouter, Navigate } from "react-router-dom";
import UserHomePage from "./pages/Home/UserHomePage.jsx";
import AdminHomePage from "./pages/Admin/AdminHomePage.jsx";
import PreLoginPage from "./pages/Authentication/PreLoginPage.jsx";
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

function Logout() {
  try {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem('userData');
  } catch (error) {
    console.error('Error during logout:', error);
  }
  return <Navigate to="/user/login" />
}

function RegisterAndLogout() {
  try {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem('userData');
  } catch (error) {
    console.error('Error during register logout:', error);
  }
  return <RegisterPage />
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <PreLoginPage />
  },
  
  {
    path: "/user/homepage",
    element: 
    <ProtectedRoute>
      <UserHomePage /> 
    </ProtectedRoute> 
  },

  {
    path: "/user/edit-profile",
    element: <ProtectedRoute>
      <EditProfile />
    </ProtectedRoute>,
  },

  {
    path: "/admin/*",
    element: <AdminProtectedRoute />,
    children: [
      {
        path: "homepage",
        element: <AdminHomePage />
      }
    ]
  },

  {
    path: "/user/login",
    element: <UserLoginPage />
  },

  {
    path: "/admin/login",
    element: <AdminLoginPage />
  },

  {
    path: "/logout",
    element: <Logout />
  },

  {
    path: "/register",
    element: <RegisterAndLogout />
  },

  {
    path: "user/activate/:uid/:token",
    element: <ActivateAccountPage />
  },

  {
    path: "/activation-pending",
    element: <ActivationPending />
  },

  {
    path: "/reset-password",
    element: <ResetPassword />
  },

  {
    path: "/reset-password/confirm",
    element: <ResetPasswordConfirm />
  },

  {
    path: "*",
    element: <NotFoundPage />
  }
]);

export default router;