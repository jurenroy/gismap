// ProtectedRoute Component
// Ensures that the user is authenticated before accessing certain routes.
import { Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";

function ProtectedRoute({ children }) {
  // State to track if the user is authorized
  const [isAuthorized, setIsAuthorized] = useState(null);

  // Effect to check authentication status on mount
  useEffect(() => {
    auth().catch((error) => {
      console.error(error);
      setIsAuthorized(false);
    });
  }, []);

  // mao pud ni ang overall refresh token functions...
  // dri gikan or ang mag bahala para sa refresh token nato mga sirs
  // Function to refresh the access token using the refresh token
  const refreshToken = async () => {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN);
    try {
      // Request a new access token from the backend
      const response = await api.post("/api/token/refresh/", {
        refresh: refreshToken,
      }); // mag try siya og send og response sa kani nga route with the refresh token nga maoy mag hatag saatoa og bago nga access token
      if (response.status === 200) {
        // Store the new access token in localStorage
        localStorage.setItem(ACCESS_TOKEN, response.data.access); // kung successful ang pag send sa refresh token, i store ang bago na access token sa local storage
      } else {
        setIsAuthorized(false);
      }
    } catch (error) {
      console.error(error);
      setIsAuthorized(false);
    }
  };

  // Function to check if the access token is valid and refresh if needed
  const auth = async () => {
    const token = localStorage.getItem(ACCESS_TOKEN);
    if (!token) {
      setIsAuthorized(false);
      return;
    }
    const decoded = jwtDecode(token);
    const tokenExpiration = decoded.exp;
    const now = Date.now() / 1000; // para ang date in seconds

    if (tokenExpiration < now) {
      await refreshToken();
    } else {
      setIsAuthorized(true);
    }
  };

  if (isAuthorized === null) {
    return <div>Loading...</div>;
  }

  return isAuthorized ? children : <Navigate to="/user/login" />;
}

export default ProtectedRoute;
