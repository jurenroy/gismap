import { Navigate, useLocation } from "react-router-dom";
import axios from "axios";
import { useState, useEffect } from "react";

function StaffProtectedRoute({ children }) {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  const checkAuth = async () => {
    try {
      // Get the admin token from localStorage
      const token = 
      localStorage.getItem("staffAccessToken") ||
      localStorage.getItem("adminAccessToken");
      
      if (!token) {
        console.log("No admin access token found");
        throw new Error("Authentication required");
      }

      console.log("Making request to staff homepage with token");
      
      // Verify with backend
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/auth/users/me/`,
        {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
        }
      );

      // Check if user is staff
      if (!response.data.is_staff) {
        throw new Error("Not a staff user");
      }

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
      
      // Clean up stored data if authentication fails
      localStorage.removeItem('adminAccessToken');
      localStorage.removeItem('adminRefreshToken');
      localStorage.removeItem("isAdmin");
      localStorage.removeItem("adminUsername");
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
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return children;
}

export default StaffProtectedRoute;