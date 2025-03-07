import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants"; // Import constants
import api from "../../api";
import { jwtDecode } from "jwt-decode"; // Import jwtDecode from v4.0.0

// Simple loading spinner component
const LoadingSpinner = () => (
  <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
);

export default function AdminLoginPage() {
  // State to store the form data
  const [formData, setFormData] = useState({ username: "", password: "" });
  // State to toggle password visibility
  const [showPassword, setShowPassword] = useState(false);
  // State to track loading status
  const [loading, setLoading] = useState(false);
  // State to track error message
  const [error, setError] = useState("");
  // State to track if fields have been touched
  const [touched, setTouched] = useState({ username: false, password: false });
  // Hook for navigation
  const navigate = useNavigate();

  // Handle form input change
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ username: true, password: true });

    if (!formData.username || !formData.password) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      console.log("Attempting admin login with:", formData.username);

      const response = await api.post("/auth/jwt/create/", {
        username: formData.username,
        password: formData.password,
        is_admin_login: true
      });

      console.log("Login response:", response.data);

      if (response.status === 200) {
        const { access, refresh } = response.data;
        
        // Store tokens first
        localStorage.setItem(ACCESS_TOKEN, access);
        localStorage.setItem(REFRESH_TOKEN, refresh);

        // Then verify admin status with backend
        try {
          const userResponse = await api.get("/auth/users/me/", {
            headers: {
              'Authorization': `Bearer ${access}`
            }
          });

          console.log("User data:", userResponse.data);
          console.log("Is staff flag present:", userResponse.data.hasOwnProperty('is_staff'));
          console.log("Is staff value:", userResponse.data.is_staff);

          if (!userResponse.data.is_staff) {
            throw new Error("Not an admin user");
          }

          // Store admin info
          localStorage.setItem('isAdmin', 'true');
          localStorage.setItem('adminUsername', formData.username);

          // Log stored data
          console.log("Stored auth data:", {
            access: !!localStorage.getItem(ACCESS_TOKEN),
            refresh: !!localStorage.getItem(REFRESH_TOKEN),
            isAdmin: localStorage.getItem('isAdmin'),
            adminUsername: localStorage.getItem('adminUsername')
          });

          console.log("Admin login successful, navigating to homepage...");
          window.location.href = '/admin/homepage';
          return;
        } catch (userError) {
          console.error("Error verifying admin status:", userError);
          throw new Error("Not an admin user");
        }
      }
    } catch (error) {
      console.error("Login error:", error);

      let errorMessage = "Invalid username or password";

      // Handle specific error messages from the backend
      if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      } else if (error.response?.data?.code === "account_not_activated") {
        errorMessage = "Your account is not activated";
      } else if (error.response?.data?.code === "account_deactivated") {
        errorMessage = "Your account has been deactivated";
      } else if (error.message === "Network Error") {
        errorMessage = "Unable to connect to server. Please check your internet connection.";
      } else if (error.message === "Not an admin user") {
        errorMessage = "Access denied: Staff privileges required";
      }

      // Clear any tokens that might have been set
      localStorage.removeItem(ACCESS_TOKEN);
      localStorage.removeItem(REFRESH_TOKEN);
      localStorage.removeItem('isAdmin');
      localStorage.removeItem('adminUsername');

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen">
      {/* Left Panel - Login Form */}
      <div className="w-full sm:w-2/4 mx-auto lg:w-1/3 flex flex-col justify-center items-center bg-white p-8">
        <img
          src="../src/assets/denr_logo.png" //Logo path here
          alt="DENR Logo"
          className="w-[230px] mb-6"
        />
        <h1 className="text-[#213555] text-5xl font-bold mb-2 lg:text-6xl">
          Administrator
        </h1>
        <p className="text-[#213555] font-medium mb-10">
          Login your admin account
        </p>
        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          <div className="space-y-3 w-full">
            {/* Username Field */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.username && !formData.username
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <div
                  className={`px-4 py-3 ${
                    touched.username && !formData.username
                      ? "text-red-500"
                      : "text-gray-500"
                  } border-r border-gray-300`}
                >
                  <FaUser className="text-lg" />
                </div>
                <input
                  type="text"
                  name="username"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0 ${
                    touched.username && !formData.username
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={formData.username}
                  onChange={handleChange}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, username: true }))
                  }
                  placeholder="Admin"
                />
              </div>
              {touched.username && !formData.username && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter admin username
                </p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.password && !formData.password
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <div
                  className={`px-4 py-3 ${
                    touched.password && !formData.password
                      ? "text-red-500"
                      : "text-gray-500"
                  } border-r border-gray-300`}
                >
                  <FaLock className="text-lg" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none ${
                    touched.password && !formData.password
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={formData.password}
                  onChange={handleChange}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, password: true }))
                  }
                  placeholder="Password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`px-4 ${
                    touched.password && !formData.password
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
              {touched.password && !formData.password && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter your password
                </p>
              )}
            </div>

            {/* Show loading indicator if loading */}
            {loading && (
              <div className="flex justify-center">
                <LoadingSpinner />
              </div>
            )}

            {/* Error Message */}
            {error && (
              <p className="text-red-500 text-sm text-center mt-2">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#213555] text-white py-3 rounded-lg hover:bg-[#395886] transition duration-300 flex items-center justify-center"
            >
              {loading ? <LoadingSpinner /> : "Login"}
            </button>
          </div>
        </form>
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
