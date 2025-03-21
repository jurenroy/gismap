import { Navigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import api from "../api";
import { usePermissions } from "../context/PermissionContext";

function AdminProtectedRoute({ children }) {
  const location = useLocation();
  const [isVerifying, setIsVerifying] = useState(true);
  const { isAdmin, loading: permissionsLoading } = usePermissions();

  useEffect(() => {
    const verifyAdmin = async () => {
      const token = localStorage.getItem('adminAccessToken');
      
      if (!token) {
        console.log("No admin token found");
        setIsVerifying(false);
        return;
      }

      try {
        const response = await api.get("/auth/users/me/", {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (!response.data.is_staff) {
          // Clear admin data if not staff
          localStorage.removeItem('adminAccessToken');
          localStorage.removeItem('adminRefreshToken');
          localStorage.removeItem('isAdmin');
          localStorage.removeItem('adminUsername');
        }
      } catch (error) {
        console.error("Error verifying admin status:", error);
        // Clear admin data on verification failure
        localStorage.removeItem('adminAccessToken');
        localStorage.removeItem('adminRefreshToken');
        localStorage.removeItem('isAdmin');
        localStorage.removeItem('adminUsername');
      } finally {
        setIsVerifying(false);
      }
    };

    verifyAdmin();
  }, []);

  if (isVerifying || permissionsLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAdmin()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-red-500 text-xl mb-4">Access Denied</div>
        <div className="text-gray-600">You must be an admin to access this page.</div>
        <button
          onClick={() => window.location.href = "/admin"}
          className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Go to Admin Login
        </button>
      </div>
    );
  }

  return children;
}

export default AdminProtectedRoute;