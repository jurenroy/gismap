import { Navigate, useLocation } from "react-router-dom";
import axios from "axios";
import { useState, useEffect } from "react";
import { ACCESS_TOKEN } from "../constants"; // Import constants

function AdminProtectedRoute({ children }) {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  const checkAuth = async () => {
    try {
      // Try both token formats
      const staffToken = localStorage.getItem("staffAccessToken");
      const standardToken = localStorage.getItem(ACCESS_TOKEN);
      const token = staffToken || standardToken;
      const isStaff = localStorage.getItem("isStaff");
      
      console.log("Tokens available:", {
        staffToken: !!staffToken,
        standardToken: !!standardToken,
        isStaff
      });
      
      if (!token || isStaff !== "true") {
        console.log("No staff access token found or not a staff member");
        throw new Error("Staff access required");
      }

      console.log("Making request to staff homepage with JWT token");
      
      // Verify with backend
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/staff/homepage/`,
        {
          headers: { 
            Authorization: `JWT ${token}`,
            'Content-Type': 'application/json'
          },
        }
      );

      console.log("Staff verification successful", response.data);
      setIsAuthorized(true);
    } catch (error) {
      console.error("Auth error:", error);
      if (error.response) {
        console.error("Backend error response:", error.response.data);
        console.error("Status code:", error.response.status);
        console.error("Headers:", error.response.headers);
      }
      setIsAuthorized(false);
      
      // Clean up stored data
      localStorage.removeItem("staffAccessToken");
      localStorage.removeItem("staffRefreshToken");
      localStorage.removeItem("staffId");
      localStorage.removeItem("staffUsername");
      localStorage.removeItem("staffEmail");
      localStorage.removeItem("staffName");
      localStorage.removeItem("isStaff");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <Navigate to="/staff/login" state={{ from: location }} replace />;
  }

  return children;
}

export default AdminProtectedRoute;