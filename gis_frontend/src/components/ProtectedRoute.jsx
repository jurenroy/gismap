import { Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import { useState, useEffect } from "react";

function ProtectedRoute({ children }) {
  const [isAuthorized, setIsAuthorized] = useState(null);

  useEffect(() => {
    auth().catch((error) => {
      console.error(error);
      setIsAuthorized(false);
    });
  }, []);

  // mao pud ni ang overall refresh token functions...
  // dri gikan or ang mag bahala para sa refresh token nato mga sirs
  const refreshToken = async () => {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN);
    try {
      // mao ni siya ang mag send or mag request sa backend uban ang refresh token para maka kuha og bago na access token
      const response = await api.post("/api/token/refresh/", {
        refresh: refreshToken,
      }); // mag try siya og send og response sa kani nga route with the refresh token nga maoy mag hatag saatoa og bago nga access token
      if (response.status === 200) {
        localStorage.setItem(ACCESS_TOKEN, response.data.access); // kung successful ang pag send sa refresh token, i store ang bago na access token sa local storage
    } else {
      setIsAuthorized(false);
    }
    } catch (error) {
      console.error(error);
      setIsAuthorized(false);
    }
  };

  // mao ni siya ang mag refresh sa token kung expired na ang token, kung dli na siya ma refresh, i log out ang user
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
