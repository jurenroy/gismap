// AdminLoginPage Component
// Provides a login interface for admin users.

import { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import LoadingIndicator from "../../components/LoadingIndicator";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import api from "../../api"; // Import the api module to handle HTTP requests

// Constants for token storage
const ACCESS_TOKEN = "access_token";
const REFRESH_TOKEN = "refresh_token";

// Simple loading spinner component
const LoadingSpinner = () => (
  <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
);

export default function AdminLoginPage() {
  // State to store the admin email
  const [email, setEmail] = useState("");
  // State to store the admin password
  const [password, setPassword] = useState("");
  // State to toggle password visibility
  const [showPassword, setShowPassword] = useState(false);
  // State to track loading status
  const [loading, setLoading] = useState(false);
  // State to track error message
  const [error, setError] = useState("");
  // State to track if fields have been touched
  const [touched, setTouched] = useState({ email: false, password: false });
  // Hook for navigation
  const navigate = useNavigate(); // Hook for navigation

  // Handle form submission for admin login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Set both fields as touched when form is submitted
    setTouched({ email: true, password: true });

    // Return early if validation fails
    if (!email || !password) {
      return;
    }

    setLoading(true);

    try {
      // Add a small delay to show loading state
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Check for specific admin credentials
      if (email === "joven" && password === "mgb12345") {
        localStorage.setItem('admin_name', 'Joven');
        navigate("/admin/homepage");
      }
      if (email === "justine" && password === "cumpio12345") {
        localStorage.setItem('admin_name', 'Justine');
        navigate("/admin/homepage");
      }
      if (email === "gabinayot" && password === "gabby12345") {
        localStorage.setItem('admin_name', 'Gabinayot');
        navigate("/admin/homepage");
      } else {
        setError("Invalid credentials. Access denied.");
        setLoading(false);
        return;
      }
    } catch (error) {
      console.error("Login failed:", error);
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen">
      {/* Left Panel - Login Form */}
      <div className="w-full sm:w-2/4 mx-auto lg:w-1/3  flex flex-col justify-center items-center bg-white p-8">
        <img
          src="../src/assets/denr_logo.png" //Logo path here
          alt="DENR Logo"
          className="w-[230px] mb-6"
        />
        <h1 className="text-[#213555] text-5xl font-bold mb-10 lg:text-6xl">
          Admin Login
        </h1>
        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          <div className="space-y-3 w-full">
            {/* Email Field */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.email && !email ? "border-red-500" : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <div
                  className={`px-4 py-3 ${
                    touched.email && !email ? "text-red-500" : "text-gray-500"
                  } border-r border-gray-300`}
                >
                  <FaUser className="text-lg" />
                </div>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0 ${
                    touched.email && !email
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, email: true }))
                  }
                  placeholder="Admin"
                />
              </div>
              {touched.email && !email && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter admin account
                </p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.password && !password
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <div
                  className={`px-4 py-3 ${
                    touched.password && !password
                      ? "text-red-500"
                      : "text-gray-500"
                  } border-r border-gray-300`}
                >
                  <FaLock className="text-lg" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none ${
                    touched.password && !password
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, password: true }))
                  }
                  placeholder="Password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`px-4 ${
                    touched.password && !password
                      ? "text-red-500"
                      : "text-gray-500"
                  } focus:outline-none`}
                >
                  {showPassword ? (
                    <FaEye className="text-lg" />
                  ) : (
                    <FaEyeSlash className="text-lg" />
                  )}
                </button>
              </div>
              {touched.password && !password && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter your password
                </p>
              )}
            </div>

            {/* Show loading indicator if loading */}
            {loading && (
              <div className="flex justify-center">
                <div className="w-8 h-8">
                  <LoadingIndicator />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#213555] text-white py-3 rounded-lg hover:bg-[#395886] transition duration-300 flex items-center justify-center"
            >
              Login
            </button>

            {/* Error Message */}
            {error && (
              <p className="text-red-500 text-sm text-center mt-2">{error}</p>
            )}
          </div>
        </form>

        {/* Back Button */}
        <button
          onClick={() => navigate('/')} // Goes back to the previous page
          className="mt-10 p-3 border-2 border-[#213555] text-[#213555] rounded-lg transition duration-150 hover:bg-[#213555] hover:text-white flex items-center justify-center"
          style={{ width: "50px", height: "50px" }} // Square shape
        >
          <FaArrowLeft className="text-xl" />
        </button>
      </div>
      {/* Right Panel - Map */}
      <div className="w-2/3 hidden lg:block">
        <iframe
          src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d125782.66351101962!2d124.58497920736772!3d8.45423621854137!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x32ff8bf9f49051cf%3A0x70f92a2cf9b08a27!2sCagayan%20de%20Oro%2C%20Misamis%20Oriental!5e0!3m2!1sen!2sph!4v1707550250032!5m2!1sen!2sph"
          width="100%"
          height="100%"
          style={{ border: 0 }}
          allowFullScreen=""
          loading="lazy"
        ></iframe>
      </div>
    </div>
  );
}
