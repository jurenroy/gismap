// ActivateAccountPage Component
// Handles the activation of user accounts using a unique token.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";

export default function ActivateAccountPage() {
  // Extract uid and token from the URL parameters
  const { uid, token } = useParams();
  // Hook for navigation
  const navigate = useNavigate();
  // State to store any activation error messages
  const [error, setError] = useState(null);
  // State to track loading status
  const [loading, setLoading] = useState(true);
  // State to track if activation was successful
  const [success, setSuccess] = useState(false);

  // Effect to activate the account when component mounts
  useEffect(() => {
    const activateAccount = async () => {
      try {
        // Send activation request to the server
        await api.post("/auth/users/activation/", {
          uid,
          token,
        });
        console.log("Account activated successfully");
        setSuccess(true);
        setLoading(false);
        // Redirect to login page after successful activation
        setTimeout(() => {
          navigate("/user/login");
        }, 2000);
      } catch (error) {
        console.error("Activation failed:", error.response?.data);
        setError(error.response?.data?.detail || "Activation failed. Please try again.");
        setLoading(false);
        // If token is stale, redirect to activation pending page
        if (error.response?.data?.detail?.includes("Stale token")) {
          setTimeout(() => {
            navigate("/activation-pending");
          }, 3000);
        }
      }
    };

    if (uid && token) {
      activateAccount();
    }
  }, [uid, token, navigate]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-blue-600 mb-4">Activating your account...</h2>
          <p className="text-gray-600">Please wait while we activate your account.</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-green-600 mb-4">Account Activated Successfully!</h2>
          <p className="text-gray-600">Redirecting you to login...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-lg font-semibold text-red-600 mb-4">Activation Failed</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          {error.includes("Stale token") && (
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
