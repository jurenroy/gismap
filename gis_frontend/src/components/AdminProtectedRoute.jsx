import { Navigate, useLocation } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";

function AdminProtectedRoute({ children }) {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  // Function to refresh the access token using the refresh token
  const refreshToken = async () => {
    try {
      const refreshToken = localStorage.getItem(REFRESH_TOKEN);
      if (!refreshToken) throw new Error("No refresh token");

      const response = await api.post("/auth/jwt/refresh/", {
        refresh: refreshToken,
      });

      if (response.status === 200 && response.data.access) {
        console.log("🔄 Token refreshed successfully!");
        localStorage.setItem(ACCESS_TOKEN, response.data.access);
        return true;
      }

      throw new Error("Failed to refresh token");
    } catch (error) {
      console.error("❌ Token refresh failed:", error);
      localStorage.removeItem(ACCESS_TOKEN);
      localStorage.removeItem(REFRESH_TOKEN);
      localStorage.removeItem("userData");
      return false;
    }
  };

  // Function to check if user is a superuser
  const checkSuperuserStatus = async () => {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) throw new Error("No access token");

      const response = await api.get("/auth/users/me/", {
        headers: { Authorization: `JWT ${token}` },
      });

      console.log("✅ Superuser API Response:", response.data);

      if (response.data.is_superuser) {
        return true;
      } else {
        console.warn("⛔ User is not a superuser!");
        return false;
      }
    } catch (error) {
      console.error("❌ Superuser check failed:", error);
      return false;
    }
  };

  // Function to check authentication
  const checkAuth = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("No access token found");
      }
  
      const response = await fetch("http://localhost:8000/auth/users/me/", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Token ${token}`,
        },
      });
  
      if (!response.ok) {
        throw new Error("Failed to fetch user data");
      }
  
      const userData = await response.json();
  
      if (userData.role !== "admin") {
        throw new Error("User is not an admin");
      }
  
      return userData;
    } catch (error) {
      console.error("❌ Auth error:", error);
      return null;
    }
  };

  useEffect(() => {
    checkAuth();
  }, [location.pathname]); // Re-run when route changes

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return children;
}

export default AdminProtectedRoute;
