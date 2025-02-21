import { Navigate, useLocation, Outlet } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";

function AdminRoute() {
  const [isAdmin, setIsAdmin] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    console.log("AdminRoute: Starting auth check...");
    checkAuth();
  }, [location.pathname]); // Re-check when route changes

  const clearAuthData = () => {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem('userData');
    localStorage.removeItem('admin_name');
    localStorage.removeItem('adminData');
  };

  const refreshToken = async () => {
    console.log("AdminRoute: Attempting token refresh...");
    const refreshToken = localStorage.getItem(REFRESH_TOKEN);
    if (!refreshToken) {
      console.log("AdminRoute: No refresh token found");
      clearAuthData();
      setIsAdmin(false);
      setIsLoading(false);
      return;
    }

    try {
      console.log("AdminRoute: Calling refresh token endpoint...");
      const response = await api.post("/auth/jwt/refresh/", { refresh: refreshToken });
      if (response.status === 200) {
        console.log("AdminRoute: Token refresh successful");
        localStorage.setItem(ACCESS_TOKEN, response.data.access);
        await verifyAdminStatus(response.data.access);
      } else {
        console.log("AdminRoute: Token refresh failed with status:", response.status);
        clearAuthData();
        setIsAdmin(false);
      }
    } catch (error) {
      console.error("AdminRoute: Token refresh failed:", error);
      console.error("AdminRoute: Error response:", error.response?.data);
      clearAuthData();
      setIsAdmin(false);
    }
    setIsLoading(false);
  };

  const verifyAdminStatus = async (token) => {
    console.log("AdminRoute: Verifying admin status...");
    try {
      // First check the token claims
      const decoded = jwtDecode(token);
      console.log("AdminRoute: Token claims:", decoded);

      if (!decoded?.is_superuser) {
        console.log("AdminRoute: Token claims show user is not admin");
        clearAuthData();
        setIsAdmin(false);
        return;
      }

      // Double check with backend
      const userResponse = await api.post("/api/validate-superuser/", 
        { username: decoded.username },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      console.log("AdminRoute: Superuser validation response:", userResponse.data);

      if (!userResponse.data.is_superuser) {
        console.log("AdminRoute: User is not a superuser");
        clearAuthData();
        setIsAdmin(false);
        return;
      }

      console.log("AdminRoute: User verified as admin");
      setIsAdmin(true);
    } catch (error) {
      console.error("AdminRoute: Admin verification failed:", error);
      console.error("AdminRoute: Error response:", error.response?.data);
      clearAuthData();
      setIsAdmin(false);
    }
  };

  const checkAuth = async () => {
    console.log("AdminRoute: Checking auth...");
    const token = localStorage.getItem(ACCESS_TOKEN);
    if (!token) {
      console.log("AdminRoute: No access token found");
      clearAuthData();
      setIsAdmin(false);
      setIsLoading(false);
      return;
    }
  
    try {
      const decoded = jwtDecode(token);
      const tokenExpiration = decoded.exp;
      const now = Date.now() / 1000;
  
      console.log("AdminRoute: Token expiration check:", {
        expiration: new Date(tokenExpiration * 1000).toISOString(),
        now: new Date(now * 1000).toISOString(),
        isExpired: tokenExpiration < now
      });

      if (tokenExpiration < now) {
        console.log("AdminRoute: Token expired, refreshing...");
        await refreshToken();
        return;
      }
  
      await verifyAdminStatus(token);
    } catch (error) {
      console.error("AdminRoute: Auth check failed:", error);
      console.error("AdminRoute: Error response:", error.response?.data);
      clearAuthData();
      setIsAdmin(false);
    }
    setIsLoading(false);
  };

  if (isLoading) {
    console.log("AdminRoute: Still loading...");
    return <div>Loading...</div>;
  }

  if (!isAdmin) {
    console.log("AdminRoute: Not admin, redirecting to login...");
    // Use window.location.href for a hard redirect
    window.location.href = '/admin/login';
    return null;
  }

  console.log("AdminRoute: Admin verified, rendering children...");
  return <Outlet />;
}

export default AdminRoute;
