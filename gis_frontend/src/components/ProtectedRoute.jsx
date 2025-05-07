// ProtectedRoute Component
// Ensures that the user is authenticated and has the required permissions before accessing certain routes.
import { Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";
import { usePermissions } from "../context/PermissionContext";

function ProtectedRoute({ children, requiredPermission }) {
  const [isAuthorized, setIsAuthorized] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const { hasPermission, loading: permissionsLoading } = usePermissions();

  // Function to refresh the access token using the refresh token
  const refreshToken = async () => {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN);
    if (!refreshToken) {
      setIsAuthorized(false);
      setIsLoading(false);
      return false;
    }

    try {
      const response = await api.post("/auth/jwt/refresh/", {
        refresh: refreshToken,
      });
      
      if (response.status === 200 && response.data.access) {
        localStorage.setItem(ACCESS_TOKEN, response.data.access);
        return true;
      }
      
      throw new Error('Invalid refresh response');
    } catch (error) {
      console.error('Token refresh failed:', error);
      localStorage.removeItem(ACCESS_TOKEN);
      localStorage.removeItem(REFRESH_TOKEN);
      localStorage.removeItem('userData');
      localStorage.removeItem('userPermissions');
      setIsAuthorized(false);
      setIsLoading(false);
      return false;
    }
  };

  // Function to check token validity
  const isTokenValid = (token) => {
    if (!token) return false;
    try {
      const decoded = jwtDecode(token);
      const now = Date.now() / 1000;
      return decoded.exp > now;
    } catch {
      return false;
    }
  };

  // Get the best available token (ACCESS_TOKEN, staffAccessToken, adminAccessToken)
  const getCurrentToken = () => {
    return (
      localStorage.getItem(ACCESS_TOKEN) ||
      localStorage.getItem("staffAccessToken") ||
      localStorage.getItem("adminAccessToken")
    );
  };


  const checkAuth = async () => {
    let token = getCurrentToken();

    // If no valid token, try to refresh ACCESS_TOKEN only
    if (!token || !isTokenValid(token)) {
      // Only try to refresh ACCESS_TOKEN (not staff/admin tokens)
      const refreshed = await refreshToken();
      if (!refreshed) {
        setIsAuthorized(false);
        setIsLoading(false);
        return;
      }
      token = getCurrentToken();
    }

    // At this point we have a valid token
    setIsAuthorized(true);
    setIsLoading(false);
  };


  useEffect(() => {
    checkAuth();
    
    // Set up interval to periodically check token validity
    const intervalId = setInterval(checkAuth, 60000); // Check every minute
    
    // Clean up interval on unmount
    return () => clearInterval(intervalId);
  }, [localStorage.getItem(ACCESS_TOKEN), localStorage.getItem(REFRESH_TOKEN)]);

  // Immediate token validation before rendering
  const currentToken = getCurrentToken();
  if (!isLoading && !isTokenValid(currentToken)) {
    return <Navigate to="/" />;
  }

  // Show loading spinner while checking auth or permissions
  if (isLoading || permissionsLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // If not authorized, redirect to login
  if (!isAuthorized) {
    return <Navigate to="/" />;
  }

  // If permission is required but user doesn't have it
  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-red-500 text-xl mb-4">Access Denied</div>
        <div className="text-gray-600">You don't have permission to access this page.</div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
