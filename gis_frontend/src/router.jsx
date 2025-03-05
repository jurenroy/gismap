import { createBrowserRouter, Navigate } from "react-router-dom";
import UserHomePage from "./pages/Home/UserHomePage.jsx";
import AdminHomePage from "./pages/Admin/AdminHomePage.jsx";
import AdminRegister from "./pages/Admin/AdminRegister.jsx";
import StaffProtectedRoute from "./components/StaffProtectedRoute";
import PreLoginPage from "./pages/Authentication/PreLoginPage.jsx";
import UserLoginPage from "./pages/Authentication/UserLoginPage.jsx";
import StaffLoginPage from "./pages/Authentication/StaffLoginPage.jsx";
import NotFoundPage from "./pages/NotFound";
import RegisterPage from "./pages/Registration/RegistrationPage.jsx";
import EditProfile from "./components/EditProfile.jsx";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminProtectedRoute from "./components/AdminProtectedRoute";
import ActivationPending from "./waitingPages/ActivationPending.jsx";
import ActivateAccountPage from "./waitingPages/ActivateAccountPage.jsx";
import ResetPassword from "./pages/ResetPassword/ResetPassword.jsx";
import ResetPasswordConfirm from "./pages/ResetPassword/ResetPasswordConfirm.jsx";
import ShapefileDownloadsPage from "./pages/ShapefileDownloadsPage.jsx";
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

function AdminLogout() {
  try {
    localStorage.removeItem("adminAccessToken");
    localStorage.removeItem("adminRefreshToken");
    localStorage.removeItem("adminId");
    localStorage.removeItem("adminUsername");
    localStorage.removeItem("adminEmail");
    localStorage.removeItem("adminName");
    localStorage.removeItem("isAdmin");
  } catch (error) {
    console.error('Error during admin logout:', error);
  }
  return <Navigate to="/admin/login" />
}

function StaffLogout() {
  try {
    // Clear staff-specific tokens
    localStorage.removeItem("staffAccessToken");
    localStorage.removeItem("staffRefreshToken");
    localStorage.removeItem("staffId");
    localStorage.removeItem("staffUsername");
    localStorage.removeItem("staffEmail");
    localStorage.removeItem("staffName");
    localStorage.removeItem("isStaff");
    
    // Also clear standard tokens for consistency
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
  } catch (error) {
    console.error('Error during staff logout:', error);
  }
  return <Navigate to="/staff/login" />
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
    path: "/admin/homepage",
    element: 
      <AdminProtectedRoute>
        <AdminHomePage />
    </AdminProtectedRoute>
  },

  {
    path: "/admin/shapefile-downloads",
    element: 
      <AdminProtectedRoute>
        <ShapefileDownloadsPage />
    </AdminProtectedRoute>
  },

  {
    path: "/staff/homepage",
    element: 
      <StaffProtectedRoute>
        <AdminHomePage />
    </StaffProtectedRoute>
  },

  {
    path: "/staff/shapefile-downloads",
    element: 
      <StaffProtectedRoute>
        <ShapefileDownloadsPage />
    </StaffProtectedRoute>
  },

  {
    path: "/staff/register",
    element: <AdminRegister />
  },

  {
    path: "/user/login",
    element: <UserLoginPage />
  },



  {
    path: "/staff/login",
    element: <StaffLoginPage />
  },

  {
    path: "/logout",
    element: <Logout />
  },

  {
    path: "/admin/logout",
    element: <AdminLogout />
  },

  {
    path: "/staff/logout",
    element: <StaffLogout />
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