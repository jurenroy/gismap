// ActivationPending Component
// Allows users to request a new activation email if they did not receive the initial one.

import { useState } from "react";
import api from "../api";

export default function ActivationPending() {
  // State to store the user's email address
  const [email, setEmail] = useState("");
  // State to store feedback messages
  const [message, setMessage] = useState("");
  // State to track loading status
  const [loading, setLoading] = useState(false);
  // State to store the activation URL
  const [activationUrl, setActivationUrl] = useState("");

  // Handle the resend activation email request
  const handleResendActivation = async (e) => {
    e.preventDefault();
    if (!email) {
      setMessage("Please enter your email address");
      return;
    }

    setLoading(true);
    try {
      // Send request to resend activation email
      const response = await api.post("/auth/users/resend_activation/", {
        email: email,
      });
      setActivationUrl(response.data.activation_url);
      setMessage("New activation email has been sent. Please check your inbox.");
      setEmail("");
    } catch (error) {
      setMessage(error.response?.data?.detail || "Failed to resend activation email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
        <h1 className="text-2xl font-bold text-[#213555] mb-4">Check Your Email</h1>
        <p className="text-gray-600 mb-8">
          We've sent you an activation link. Please check your email and click the link to activate your account.
        </p>
        <p className="text-gray-600 mb-8">This link will expire in the next 15 minutes.</p>

        <div className="border-t border-gray-200 pt-6">
          <h2 className="text-lg font-semibold text-[#213555] mb-4">Didn't receive the email?</h2>
          <form onSubmit={handleResendActivation} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Enter your email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full bg-[#213555] text-white py-2 px-4 rounded-md hover:bg-[#213555]/90 transition-colors ${
                loading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {loading ? 'Sending...' : 'Resend Activation Email'}
            </button>
          </form>
          {message && (
            <p className={`mt-4 text-sm ${message.includes('sent') ? 'text-green-600' : 'text-red-600'}`}>
              {message}
            </p>
          )}
          {activationUrl && (
            <button onClick={() => window.location.href=activationUrl} className="w-full bg-[#213555] text-white py-2 px-4 rounded-md hover:bg-[#213555]/90 transition-colors mt-4">
              Activate Account
            </button>
          )}
        </div>
      </div>
    </div>
  );
}