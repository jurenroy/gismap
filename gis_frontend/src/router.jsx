import { createBrowserRouter } from "react-router-dom";
import HomePage from "./pages/Home/HomePage";
import PreLoginPage from "./pages/Authentication/PreLoginPage.jsx";
import UserLoginPage from "./pages/Authentication/UserLoginPage.jsx";
import AdminLoginPage from "./pages/Authentication/AdminLoginPage.jsx";
import NotFoundPage from "./pages/NotFound";
import RegistrationPage from "./pages/Registration/RegistrationPage";
import ProtectedRoute from "./components/ProtectedRoute";

function Logout() {
  localStorage.clear()
  return <Navigate to="/login" />
}

function RegisterAndLogout() {
    localStorage.clear()
    return <RegistrationPage />
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <ProtectedRoute>
      <HomePage /> 
      </ProtectedRoute> 
  },

  {
    path: "/login",
    element: <PreLoginPage />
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
    path: "*",
    element: <NotFoundPage />
  },

]);

export default router;