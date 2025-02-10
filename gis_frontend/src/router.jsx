import { createBrowserRouter } from "react-router-dom";
import HomePage from "./pages/Home/HomePage";
import LoginPage from "./pages/Authentication/LoginPage";
import NotFoundPage from "./pages/NotFound";
import RegistrationPage from "./pages/Registration/RegistrationPage";

const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />
  },

  {
    path: "/login",
    element: <LoginPage />
  },

  {
    path: "/register",
    element: <RegistrationPage />
  },

  {
    path: "*",
    element: <NotFoundPage />
  },

]);

export default router;