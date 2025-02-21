import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import api from "../../api"; // Import the api module to handle HTTP requests
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants"; // Import constants
import { jwtDecode } from "jwt-decode"; // Fix jwt-decode import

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

  // Handle form submission for admin login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    console.log("Starting admin login process...");

    try {
      // First validate if the user is a superuser
      console.log("Validating superuser status...");
      const validateResponse = await api.post("/api/validate-superuser/", formData);
      console.log("Validation response:", validateResponse.data);
      
      if (!validateResponse.data.is_superuser) {
        console.log("User is not a superuser");
        setError("Access denied. Only superusers can access the admin panel.");
        setLoading(false);
        return;
      }

      if (!validateResponse.data.is_active) {
        console.log("Account is not active");
        setError("Account is not activated.");
        setLoading(false);
        return;
      }

      // If validation passes, proceed with login
      console.log("Proceeding with login...");
      const loginData = {
        ...formData,
        is_admin_login: true // Add flag to indicate this is an admin login attempt
      };

      console.log("Attempting login with data:", { ...loginData, password: '[REDACTED]' });
      const response = await api.post("/auth/jwt/create/", loginData);
      console.log("Login successful, received tokens");

      // Store tokens
      localStorage.setItem(ACCESS_TOKEN, response.data.access);
      localStorage.setItem(REFRESH_TOKEN, response.data.refresh);

      // Debug token contents
      try {
        const decoded = jwtDecode(response.data.access);
        console.log("Token contents:", decoded);
      } catch (error) {
        console.error("Error decoding token:", error);
      }

      // Get user data
      try {
        console.log("Fetching user data...");
        const userResponse = await api.get("/auth/users/me/", {
          headers: {
            'Authorization': `Bearer ${response.data.access}`  
          }
        });
        
        console.log("User data received:", { ...userResponse.data, password: '[REDACTED]' });
        
        // Store user data
        const userData = userResponse.data;
        localStorage.setItem('userData', JSON.stringify(userData));
        localStorage.setItem('admin_name', `${userData.first_name} ${userData.last_name}`);

        console.log("Navigating to admin homepage...");
        navigate("/admin/homepage", { replace: true });
        console.log("Navigation completed");
      } catch (userError) {
        console.error('Error fetching user data:', userError);
        console.error('Response:', userError.response?.data);
        setError("Error fetching user data. Please try again.");
        setLoading(false);
        return;
      }
    } catch (error) {
      console.error("Login error:", error);
      console.error("Error response:", error.response?.data);
      if (error.response?.status === 403) {
        setError("Access denied. Only superusers can access the admin panel.");
      } else if (error.response?.status === 404) {
        setError("User not found.");
      } else {
        setError(error.response?.data?.detail || "Invalid username or password");
      }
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
        <h1 className="text-[#213555] text-5xl font-bold mb-10 lg:text-6xl">
          Admin Login
        </h1>
        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          <div className="space-y-3 w-full">
            {/* Username Field */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.username && !formData.username ? "border-red-500" : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <div
                  className={`px-4 py-3 ${
                    touched.username && !formData.username ? "text-red-500" : "text-gray-500"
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
                  Please enter admin account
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

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#213555] text-white py-3 rounded-lg hover:bg-[#395886] transition duration-300 flex items-center justify-center"
            >
              {loading ? <LoadingSpinner /> : "Login"}
            </button>

            {/* Error Message */}
            {error && (
              <p className="text-red-500 text-sm text-center mt-2">{error}</p>
            )}
          </div>
        </form>

        {/* Back Button */}
        <button
          onClick={() => navigate("/")} // Goes back to the home page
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
