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
    let isSubscribed = true; // For cleanup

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

        // First attempt at activation
        try {
          console.log("Attempting activation with:", { uid, token });
          const response = await api.post("/auth/users/activation/", { uid, token });
          setStatus('success');
          // Handle successful activation
          
          // Try to log in automatically
          try {
            console.log("Attempting login with stored username");
            const loginResponse = await api.post("/auth/jwt/create/", {
              username: storedUsername,
              password: storedPassword
            });

            // Store tokens
            localStorage.setItem(ACCESS_TOKEN, loginResponse.data.access);
            localStorage.setItem(REFRESH_TOKEN, loginResponse.data.refresh);

            // Configure authorization header for the next request
            api.defaults.headers.common['Authorization'] = `JWT ${loginResponse.data.access}`;

            // Try to fetch user data immediately
            try {
              const userResponse = await api.get("/auth/users/me/");
              localStorage.setItem('userData', JSON.stringify(userResponse.data));
            } catch (userError) {
              console.error("Error fetching initial user data:", userError);
            }
            
            // Clean up stored credentials
            localStorage.removeItem('pendingActivationUsername');
            localStorage.removeItem('pendingActivationPassword');

            if (isSubscribed) {
              setStatus('success');
              setTimeout(() => navigate("/user/homepage"), 2000);
            }
          } catch (loginError) {
            console.error("Auto-login failed:", loginError);
            if (isSubscribed) {
              setStatus('error');
              setError('Account activated but auto-login failed. Please try logging in manually.');
              setTimeout(() => navigate("/user/login"), 2000);
            }
          }
        } catch (firstError) {
          console.error("First activation attempt failed:", firstError);
          // If first attempt fails with 403, try one more time
          if (firstError.response?.status === 403) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            try {
              await api.post("/auth/users/activation/", { uid, token });
              // Try login again
              try {
                const loginResponse = await api.post("/auth/jwt/create/", {
                  username: storedUsername,
                  password: storedPassword
                });

                localStorage.setItem(ACCESS_TOKEN, loginResponse.data.access);
                localStorage.setItem(REFRESH_TOKEN, loginResponse.data.refresh);

                // Configure authorization header for the next request
                api.defaults.headers.common['Authorization'] = `JWT ${loginResponse.data.access}`;

                try {
                  const userResponse = await api.get("/auth/users/me/");
                  localStorage.setItem('userData', JSON.stringify(userResponse.data));
                } catch (userError) {
                  console.error("Error fetching initial user data:", userError);
                }

                localStorage.removeItem('pendingActivationUsername');
                localStorage.removeItem('pendingActivationPassword');

                if (isSubscribed) {
                  setStatus('success');
                  setTimeout(() => navigate("/user/homepage"), 2000);
                }
              } catch (loginError) {
                console.error("Auto-login failed after second attempt:", loginError);
                if (isSubscribed) {
                  setStatus('error');
                  setError('Account activated but auto-login failed. Please try logging in manually.');
                  setTimeout(() => navigate("/user/login"), 2000);
                }
              }
            } catch (secondError) {
              console.error("Second activation attempt failed:", secondError);
              throw secondError;
            }
          } else {
            throw firstError;
          }
        }
      } catch (error) {
        if (!isSubscribed) return;
        
        console.error("Activation failed:", error);
        setStatus('error');
        setError(
          error.response?.data?.detail || 
          error.response?.data?.message || 
          "Account activation failed. Please try again or contact support."
        );

        // If token is stale, redirect to activation pending page
        if (error.response?.data?.detail?.includes("Stale token")) {
          setTimeout(() => navigate("/activation-pending"), 3000);
        }
      }
    };

    activateAccount();

    // Cleanup function to prevent state updates after unmount
    return () => {
      isSubscribed = false;
    };
  }, [uid, token, navigate]);

  if (status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-blue-600 mb-4">Activating your account...</h2>
          <p className="text-gray-600">Please wait while we activate your account.</p>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-green-600 mb-4">Account Activated Successfully!</h2>
          <p className="text-gray-600">Logging in your account...</p>
        </div>
      </div>
    );
  }

  // Error state
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
        <h2 className="text-lg font-semibold text-red-600 mb-4">Activation Failed</h2>
        <p className="text-gray-600">{error}</p>
      </div>
    </div>
  );
}
