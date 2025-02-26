// ActivateAccountPage Component
// Handles the activation of user accounts using a unique token.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";

export default function ActivateAccountPage() {
  const { uid, token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading'); // 'loading', 'success', 'error'
  const [error, setError] = useState(null);

  useEffect(() => {
    let isSubscribed = true; // For cleanup

    const activateAccount = async () => {
      if (!uid || !token) {
        setStatus('error');
        setError('Invalid activation link');
        return;
      }

      try {
        // First attempt
        try {
          await api.post("/auth/users/activation/", { uid, token });
          if (isSubscribed) {
            setStatus('success');
            setTimeout(() => navigate("/user/login"), 2000);
          }
          return;
        } catch (firstError) {
          // If first attempt fails with 403, try one more time
          if (firstError.response?.status === 403) {
            // Small delay before second attempt
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            try {
              await api.post("/auth/users/activation/", { uid, token });
              if (isSubscribed) {
                setStatus('success');
                setTimeout(() => navigate("/user/login"), 2000);
              }
              return;
            } catch (secondError) {
              // If both attempts fail, throw the second error
              throw secondError;
            }
          } else {
            // If error is not 403, throw the first error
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
          <p className="text-gray-600">Redirecting you to login...</p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-red-600 mb-4">Activation Failed</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          {error?.includes("Stale token") && (
            <p className="text-gray-600">
              Redirecting you to request a new activation email...
            </p>
          )}
        </div>
      </div>
    );
  }

  return null;
}
