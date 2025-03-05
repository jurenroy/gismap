// ProtectedRoute Component
// Ensures that the user is authenticated before accessing certain routes.
import { Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";

function ProtectedRoute({ children }) {
  const [isAuthorized, setIsAuthorized] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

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
      setIsAuthorized(false);
      setIsLoading(false);
      return false;
    }
  };

  // Function to check token validity
  const isTokenValid = (token) => {
    try {
      const decoded = jwtDecode(token);
      const now = Date.now() / 1000;
      return decoded.exp > now;
    } catch (error) {
      console.error('Token validation failed:', error);
      return false;
    }
  };

  // Function to check authentication status
  const checkAuth = async () => {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      
      if (!token) {
        setIsAuthorized(false);
        setIsLoading(false);
        return;
      }

      if (isTokenValid(token)) {
        setIsAuthorized(true);
        setIsLoading(false);
        return;
      }

      // Token is expired, try to refresh
      const refreshSuccessful = await refreshToken();
      setIsAuthorized(refreshSuccessful);
      setIsLoading(false);
    } catch (error) {
      console.error('Auth check failed:', error);
      setIsAuthorized(false);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  // Show loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // Redirect to login if not authorized
  if (!isAuthorized) {
    return <Navigate to="/user/login" replace />;
  }

  // Render protected content
  return children;
}

export default ProtectedRoute;
