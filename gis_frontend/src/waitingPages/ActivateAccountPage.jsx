// ActivateAccountPage Component
// Handles the activation of user accounts using a unique token.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../constants";

export default function ActivateAccountPage() {
  const { uid, token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading'); // 'loading', 'success', 'error'
  const [error, setError] = useState(null);
  const [username, setUsername] = useState('');

  useEffect(() => {
    let isSubscribed = true;

    const activateAccount = async () => {
      if (!uid || !token) {
        setStatus('error');
        setError('Invalid activation link');
        return;
      }

      try {
        // Get username from localStorage (saved during registration)
        const storedUsername = localStorage.getItem('pendingActivationUsername');
        const storedPassword = localStorage.getItem('pendingActivationPassword');
        
        if (!storedUsername || !storedPassword) {
          console.error("No stored credentials found");
          setStatus('error');
          setError('No stored credentials found. Please try registering again.');
          return;
        }
        
        setUsername(storedUsername);

        // Attempt activation using Djoser's activation endpoint
        try {
          await api.post("/auth/users/activation/", { uid, token });
          // If we get here, activation was successful
          proceedWithLogin(storedUsername, storedPassword);
        } catch (activationError) {
          // Even if we get a stale token error, try logging in anyway
          // as the account might have been activated
          if (activationError.response?.data?.detail?.includes("Stale token")) {
            console.log("Got stale token error, attempting login anyway...");
            proceedWithLogin(storedUsername, storedPassword);
          } else {
            throw activationError;
          }
        }
      } catch (error) {
        if (!isSubscribed) return;
        
        console.error("Activation/login failed:", error);
        setStatus('error');
        setError(
          error.response?.data?.detail || 
          error.response?.data?.message || 
          "Account activation failed. Please try again or contact support."
        );
      }
    };

    const proceedWithLogin = async (username, password) => {
      try {
        // Obtain JWT token using Djoser's token creation endpoint
        const loginResponse = await api.post("/auth/jwt/create/", {
          username: username,
          password: password
        });

        // If login succeeds, the account must be activated
        localStorage.setItem(ACCESS_TOKEN, loginResponse.data.access);
        localStorage.setItem(REFRESH_TOKEN, loginResponse.data.refresh);
        api.defaults.headers.common['Authorization'] = `JWT ${loginResponse.data.access}`;

        try {
          // Get user data using Djoser endpoint
          const userResponse = await api.get("/auth/users/me/");
          localStorage.setItem('userData', JSON.stringify(userResponse.data));

          // Get user permissions using our custom endpoint
          const permissionsResponse = await api.get("/api/user/permissions/");
          localStorage.setItem('userPermissions', JSON.stringify(permissionsResponse.data));
        } catch (userError) {
          console.error("Error fetching initial user data:", userError);
        }

        // Clean up stored credentials
        localStorage.removeItem('pendingActivationUsername');
        localStorage.removeItem('pendingActivationPassword');

        if (isSubscribed) {
          setStatus('success');
          // First navigate to root to ensure PermissionProvider is available
          setTimeout(() => {
            navigate("/");
            // Then navigate to homepage after a short delay
            setTimeout(() => navigate("/user/homepage"), 100);
          }, 2000);
        }
      } catch (loginError) {
        throw loginError;
      }
    };

    activateAccount();

    return () => {
      isSubscribed = false;
    };
  }, [navigate, uid, token]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
        {status === 'loading' && (
          <>
            <h1 className="text-2xl font-bold text-[#213555] mb-4">Activating Account</h1>
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          </>
        )}

        {status === 'success' && (
          <>
            <h1 className="text-2xl font-bold text-green-600 mb-4">Account Activated!</h1>
            <p className="text-gray-600">
              Welcome {username}! Your account has been successfully activated.
              You will be redirected shortly...
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <h1 className="text-2xl font-bold text-red-600 mb-4">Activation Failed</h1>
            <p className="text-gray-600">{error}</p>
          </>
        )}
      </div>
    </div>
  );
}
