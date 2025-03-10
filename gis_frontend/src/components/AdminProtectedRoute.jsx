import { Navigate, useLocation } from "react-router-dom";
import { ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";
import api from "../api";

function AdminProtectedRoute({ children }) {
  const location = useLocation();
  const [isVerifying, setIsVerifying] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const verifyAdmin = async () => {
      const token = localStorage.getItem(ACCESS_TOKEN);
      
      if (!token) {
        setIsVerifying(false);
        return;
      }

      try {
        const response = await api.get("/auth/users/me/", {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        setIsAdmin(response.data.is_staff === true);
      } catch (error) {
        console.error("Error verifying admin status:", error);
        setIsAdmin(false);
      } finally {
        setIsVerifying(false);
      }
    };

    verifyAdmin();
  }, []);

  if (isVerifying) {
    return <div>Verifying access...</div>;
  }

  if (!isAdmin) {
    return <Navigate to="/admin" state={{ from: location }} replace />;
  }

  return children;
}

export default AdminProtectedRoute;