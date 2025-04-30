import { Navigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import api from "../api";
import { usePermissions } from "../context/PermissionContext";

function StaffProtectedRoute({ children }) {
  const location = useLocation();
  const [isVerifying, setIsVerifying] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const verifyAdmin = async () => {
      try {
        const token = localStorage.getItem("adminAccessToken");
        const authData = JSON.parse(
          localStorage.getItem("adminAuthData") || "{}"
        );

        if (!token) {
          setIsVerifying(false);
          return;
        }

        const response = await api.get("/auth/users/me/", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        // Check if user is staff or superadmin (role_id 1 or 2)
        if (response.data.role_id !== 1 && response.data.role_id !== 2) {
          throw new Error("Not a valid user role");
        }

        // Update user role based on role_id
        const role = response.data.role_id === 1 ? "superadmin" : "staff";

        setUserRole(role);
        setIsAuthorized(true);
      } catch (error) {
        // Clear all admin data on verification failure
        localStorage.removeItem("adminAccessToken");
        localStorage.removeItem("adminRefreshToken");
        localStorage.removeItem("adminAuthData");
        setIsAuthorized(false);
      } finally {
        setIsVerifying(false);
      }
    };

    verifyAdmin();
  }, [location.pathname]);

  if (isVerifying) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <Navigate to="/" replace />;
  }

  // Check if user has the correct role for the requested page
  const isSuperAdminPage = location.pathname.startsWith("/superadmin");
  const isStaffPage = location.pathname.startsWith("/staff");

  // Superadmin can access all pages
  if (userRole === "superadmin") {
    return children;
  }

  // Staff can only access staff pages
  if (isStaffPage && userRole !== "staff") {
    return <Navigate to="/staff/homepage" replace />;
  }

  return children;
}

export default StaffProtectedRoute;
