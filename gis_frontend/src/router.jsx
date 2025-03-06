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

function Logout() {
  try {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
  } catch (error) {
    console.error("Error during logout:", error);
  }
  return <Navigate to="/user/login" />;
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
    console.error("Error during admin logout:", error);
  }
  return <Navigate to="/admin/login" />;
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
    console.error("Error during staff logout:", error);
  }
  return <Navigate to="/staff/login" />;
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
    element: (
      <ProtectedRoute>
        <ActivateAccountPage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/activation-pending",
    element: (
      <ProtectedRoute>
        <ActivationPending />
      </ProtectedRoute>
    ),
  },

  {
    path: "/reset-password",
    element: (
      <ProtectedRoute>
        <ResetPassword />
      </ProtectedRoute>
    ),
  },

  {
    path: "/reset-password/confirm",
    element: (
      <ProtectedRoute>
        <ResetPasswordConfirm />
      </ProtectedRoute>
    ),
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
    element: (
      <ProtectedRoute>
        <EditProfile />
      </ProtectedRoute>
    ),
  },

  {
    path: "/logout",
    element: (
      <ProtectedRoute>
        <Logout />
      </ProtectedRoute>
    ),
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
    path: "/admin/homepage",
    element: (
      <AdminProtectedRoute>
        <AdminHomePage />
      </AdminProtectedRoute>
    ),
  },

  // {
  //   path: "/admin/shapefile-downloads",
  //   element: 
  //     <AdminProtectedRoute>
  //       <ShapefileDownloadsPage />
  //   </AdminProtectedRoute>
  // },

  {
    path: "/staff/homepage",
    element: 
      <StaffProtectedRoute>
        <AdminHomePage />
    </StaffProtectedRoute>
  },

  // {
  //   path: "/staff/shapefile-downloads",
  //   element: 
  //     <StaffProtectedRoute>
  //       <ShapefileDownloadsPage />
  //   </StaffProtectedRoute>
  // },

  {
    path: "/staff/register",
    element: <AdminRegister />
  },

  {
    path: "/admin/logout",
    element: <AdminLogout />,
  },

  {
    path: "/admin/logout",
    element: <AdminLogout />,
  },

  {
    path: "*",
    element: <NotFoundPage />,
  },

  {
    future: {
      v7_startTransition: true,
    },
  },
]);

export default router;
