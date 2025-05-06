import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash } from "react-icons/fa"; // Importing FontAwesome icons
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants"; // Import constants
import api from "../../api";
import gd1 from "../../assets/carousel-pics/gd1.jpg";
import gd2 from "../../assets/carousel-pics/gd2.jpg";
import gd3 from "../../assets/carousel-pics/gd3.jpg";
import gd4 from "../../assets/carousel-pics/gd4.jpg";
import gd5 from "../../assets/carousel-pics/gd5.jpg";
import gd6 from "../../assets/carousel-pics/gd6.jpg";
import gd7 from "../../assets/carousel-pics/gd7.jpg";
import gd8 from "../../assets/carousel-pics/gd8.jpg";
import gd9 from "../../assets/carousel-pics/gd9.jpg";
import gd10 from "../../assets/carousel-pics/gd10.jpg";
import gd11 from "../../assets/carousel-pics/gd11.jpg";
import gd12 from "../../assets/carousel-pics/gd12.jpg";
import gd13 from "../../assets/carousel-pics/gd13.jpg";
import PicLang from "../../assets/carousel-pics/PicLang.png";

// Simple loading spinner component
const LoadingSpinner = () => (
  <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
);

const carouselImages = [
  { image: PicLang, name: "" },
  { image: gd13, name: "MGB - X" },
  { image: gd11, name: "MGB - X" },
  { image: gd12, name: "MGB - X" },
  { image: gd1, name: "MGB - X" },
  { image: gd2, name: "MGB - X" },
  { image: gd3, name: "MGB - X" },
  { image: gd4, name: "MGB - X" },
  { image: gd5, name: "MGB - X" },
  { image: gd6, name: "MGB - X" },
  { image: gd7, name: "MGB - X" },
  { image: gd8, name: "MGB - X" },
  { image: gd9, name: "MGB - X" },
  { image: gd10, name: "MGB - X" },
];

export default function LoginPage() {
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

  // Carousel states
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % carouselImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % carouselImages.length);
  };

  const prevSlide = () => {
    setCurrentSlide(
      (prev) => (prev - 1 + carouselImages.length) % carouselImages.length
    );
  };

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
      // First, clear any existing tokens
      localStorage.removeItem("adminAccessToken");
      localStorage.removeItem("adminRefreshToken");
      localStorage.removeItem("isAdmin");
      localStorage.removeItem("adminUsername");
      localStorage.removeItem(ACCESS_TOKEN);
      localStorage.removeItem(REFRESH_TOKEN);

      const response = await api.post("/auth/jwt/create/", {
        username: formData.username,
        password: formData.password,
      });

      if (response.status === 200) {
        const { access, refresh } = response.data;

        // Always clear special tokens before setting
        localStorage.removeItem("adminAccessToken");
        localStorage.removeItem("adminRefreshToken");
        localStorage.removeItem("staffAccessToken");

        // Store generic tokens for all users
        localStorage.setItem(ACCESS_TOKEN, access);
        localStorage.setItem(REFRESH_TOKEN, refresh);

        // Then verify user status with backend
        try {
          const userResponse = await api.get("/auth/users/me/", {
            headers: {
              Authorization: `Bearer ${access}`,
            },
          });

          // Store user info and role
          const authData = {
            access: true,
            refresh: true,
            isAdmin: userResponse.data.is_staff.toString(),
            adminUsername: formData.username,
            userRole:
              userResponse.data.role_id === 1
                ? "superadmin"
                : userResponse.data.role_id === 2
                ? "staff"
                : userResponse.data.role_id === 3
                ? "user"
                : "unknown",
          };

          localStorage.setItem("adminAuthData", JSON.stringify(authData));

          // Store user permissions in localStorage
          const userPermissions = {
            role: authData.userRole,
            permissions:
              authData.userRole === "superadmin"
                ? [
                    "view_requests",
                    "create_requests",
                    "approve_requests",
                    "reject_requests",
                    "manage_users",
                  ]
                : authData.userRole === "staff"
                ? [
                    "view_requests",
                    "create_requests",
                    "approve_requests",
                    "reject_requests",
                  ]
                : authData.userRole === "user"
                ? ["view_requests", "create_requests"]
                : [],
          };
          localStorage.setItem(
            "userPermissions",
            JSON.stringify(userPermissions)
          );

          // Set tokens based on role
          if (userResponse.data.role_id === 1) {
            // Superadmin: use admin tokens
            localStorage.setItem("adminAccessToken", access);
            localStorage.setItem("adminRefreshToken", refresh);
            localStorage.removeItem("staffAccessToken");
            return navigate("/superadmin/homepage");
          }
          if (userResponse.data.role_id === 2) {
            // Staff: use staff tokens
            localStorage.setItem("staffAccessToken", access);
            localStorage.removeItem("adminAccessToken");
            localStorage.removeItem("adminRefreshToken");
            return navigate("/staff/homepage");
          }
          if (userResponse.data.role_id === 3) {
            // Regular user: only generic tokens
            localStorage.removeItem("adminAccessToken");
            localStorage.removeItem("adminRefreshToken");
            localStorage.removeItem("staffAccessToken");
            return navigate("/user/homepage");
          }

          // Default redirect for unknown roles
          localStorage.removeItem("adminAccessToken");
          localStorage.removeItem("adminRefreshToken");
          localStorage.removeItem("staffAccessToken");
          return navigate("/");
        } catch (userError) {
          throw new Error("Failed to verify user status");
        }
      }
    } catch (error) {
      let errorMessage = "Invalid username or password";

      // Handle specific error messages from the backend
      if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      } else if (error.response?.data?.code === "account_not_activated") {
        errorMessage = "Your account is not activated";
      } else if (error.response?.data?.code === "account_deactivated") {
        errorMessage = "Your account has been deactivated";
      } else if (error.message === "Network Error") {
        errorMessage =
          "Unable to connect to server. Please check your internet connection.";
      } else if (error.message === "Failed to verify user status") {
        errorMessage = "Failed to verify user status";
      }

      // Clear any tokens that might have been set
      localStorage.removeItem("adminAccessToken");
      localStorage.removeItem("adminRefreshToken");
      localStorage.removeItem("isAdmin");
      localStorage.removeItem("adminUsername");
      localStorage.removeItem("userRole");

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen">
      {/* Left Panel - Login Form */}
      <div className="w-full sm:w-2/4 mx-auto lg:w-1/3 flex flex-col justify-center items-center bg-white p-8 relative">
        <img
          src="../src/assets/denr_logo.png"
          alt="DENR Logo"
          className="w-[230px] mb-6"
        />
        <h1 className="text-[#213555] text-5xl font-bold mb-2 lg:text-6xl">
          Welcome!
        </h1>
        <p className="text-[#213555] font-medium mb-10">
          Login to your DENR account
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
                  placeholder="Username"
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
            {/* Forgot Password Link */}
            <div className="flex justify-end mb-2">
              <Link
                to="/reset-password"
                className="text-sm text-[#213555] hover:underline font-semibold"
              >
                Forgot password?
              </Link>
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

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading || !formData.username || !formData.password}
                className={`w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                  (loading || !formData.username || !formData.password) &&
                  "opacity-50 cursor-not-allowed"
                }`}
              >
                {loading ? <LoadingSpinner /> : "LOGIN"}
              </button>
              <button
                type="button"
                onClick={() => navigate("/guest")}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gray-600 hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
              >
                Login as Guest
              </button>
            </div>
          </div>
        </form>
        <p className="mt-2 text-black">
          Don't have an account?{" "}
          <span className="space-x-2">
            <a
              href="/register"
              className="text-[#213555] font-semibold hover:underline"
            >
              Register as User
            </a>
            <span className="text-gray-500">|</span>
            <a
              href="/staff/register"
              className="text-[#213555] font-semibold hover:underline"
            >
              Register as Staff
            </a>
          </span>
        </p>
        <p className="text-gray-500 text-xs absolute bottom-4 left-1/2 transform -translate-x-1/2">
          &copy; {new Date().getFullYear()} John Gabriel M. Lacar | Justine Jay A. Cumpio
        </p>
      </div>

      {/* Right Panel - Image Carousel */}
      <div className="w-2/3 hidden lg:block relative overflow-hidden">
        <div className="carousel relative h-full">
          <div
            className="carousel-inner h-full flex transition-transform duration-500 ease-in-out"
            style={{ transform: `translateX(-${currentSlide * 100}%)` }}
          >
            {carouselImages.map((slide, index) => (
              <div
                key={index}
                className="carousel-item w-full h-full flex-shrink-0"
              >
                <div className="relative w-full h-full">
                  <img
                    src={slide.image}
                    alt={slide.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 left-0 p-8 text-white bg-gradient-to-t from-black/50 to-transparent w-full">
                    <h2 className="text-3xl font-light">{slide.name}</h2>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={prevSlide}
            className="carousel-control prev absolute left-4 top-1/2 transform -translate-y-1/2 text-white bg-black/20 hover:bg-black/40 rounded-full w-12 h-12 flex items-center justify-center"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              className="w-8 h-8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <button
            onClick={nextSlide}
            className="carousel-control next absolute right-4 top-1/2 transform -translate-y-1/2 text-white bg-black/20 hover:bg-black/40 rounded-full w-12 h-12 flex items-center justify-center"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              className="w-8 h-8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
