import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants"; // Import constants
import api from "../../api";

// Simple loading spinner component
const LoadingSpinner = () => (
  <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
);

export default function StaffLoginPage() {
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
      console.log("Attempting staff login with:", formData);
      
      // Use the staff login endpoint with the correct format
      const response = await api.post(
        "/staff/login/",
        formData
      );
      
      console.log("Login response:", response.data);

      if (response.status === 200) {
        const { access, refresh, id, username, email, first_name, last_name } = response.data;
        
        // Store tokens and user info
        localStorage.setItem(ACCESS_TOKEN, access); // Use constant for consistency
        localStorage.setItem(REFRESH_TOKEN, refresh); // Use constant for consistency
        localStorage.setItem("staffAccessToken", access); // Keep this for backward compatibility
        localStorage.setItem("staffRefreshToken", refresh); // Keep this for backward compatibility
        localStorage.setItem("staffId", id);
        localStorage.setItem("staffUsername", username);
        localStorage.setItem("staffEmail", email);
        localStorage.setItem("staffName", `${first_name} ${last_name}`);
        localStorage.setItem("isStaff", "true");
        
        console.log("Login successful, navigating to staff homepage");
        navigate("/staff/homepage", { replace: true });
      }
    } catch (error) {
      console.error("Login error:", error);
      console.error("Error details:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      
      let errorMessage = "Login failed";
      
      if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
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
          Staff
        </h1>
        <p className="text-[#213555] font-medium mb-10">
          Login to your staff account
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
                  placeholder="Staff Username"
                />
              </div>
              {touched.username && !formData.username && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter staff username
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

        <p className="mt-4 text-black">
          Need a staff account?{" "}
          <a
            href="#"
            className="text-[#213555] font-semibold hover:underline"
            onClick={(e) => {
              e.preventDefault();
              navigate("/staff/register");
            }}
          >
            Register
          </a>
        </p>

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
