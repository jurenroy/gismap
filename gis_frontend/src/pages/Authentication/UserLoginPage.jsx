import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import LoadingIndicator from "../../components/LoadingIndicator";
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

// NARA BOBO NGA GABINAYOT

// UserLoginPage Component
// Provides a login interface for regular users.
export default function LoginPage() {
  // State to store the username
  const [username, setUsername] = useState("");
  // State to store the password
  const [password, setPassword] = useState("");
  // State to toggle password visibility
  const [showPassword, setShowPassword] = useState(false);
  // State to track loading status
  const [loading, setLoading] = useState(false);
  // State to track if fields have been touched
  const [touched, setTouched] = useState({ username: false, password: false });
  // State to track remember me checkbox
  const [rememberMe, setRememberMe] = useState(false);
  // State to track saved accounts dropdown visibility
  const [showDropdown, setShowDropdown] = useState(false);
  // State to store saved accounts list
  const [savedAccounts, setSavedAccounts] = useState([]);
  // Reference to dropdown element
  const dropdownRef = useRef(null);
  // Hook for navigation
  const navigate = useNavigate();

  const [currentSlide, setCurrentSlide] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const carouselImages = [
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

  // Handle form submission for user login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ username: true, password: true });

    if (!username || !password) {
      return;
    }

    setLoading(true);

    try {
      // Skip superuser validation for now as the endpoint is not available
      /*
      try {
        const validateResponse = await api.post("/api/validate-superuser/", { username });
        if (validateResponse.data.is_superuser) {
          setLoading(false);
          alert("Please use the admin login page if you are a superuser.");
          return;
        }
      } catch (error) {
        // If user not found or other error, proceed with regular login
        console.log("User validation error:", error);
      }
      */

      // Proceed with regular user login
      const res = await api.post("auth/jwt/create/", {
        username,
        password,
        is_admin_login: false, // Explicitly indicate this is not an admin login
      });

      // Save account if remember me is checked
      if (rememberMe) {
        try {
          const accountData = {
            username,
            password,
            lastUsed: new Date().toISOString(),
          };

          // Get current saved accounts
          const currentAccounts = JSON.parse(
            localStorage.getItem("savedAccounts") || "[]"
          );

          // Check if account already exists
          const accountExists = currentAccounts.some(
            (acc) => acc.username === username
          );
          let updatedAccounts;

          if (!accountExists) {
            updatedAccounts = [...currentAccounts, accountData];
          } else {
            updatedAccounts = currentAccounts.map((acc) =>
              acc.username === username
                ? { ...accountData, lastUsed: new Date().toISOString() }
                : acc
            );
          }

          // Save updated accounts
          localStorage.setItem(
            "savedAccounts",
            JSON.stringify(updatedAccounts)
          );
          setSavedAccounts(updatedAccounts);
        } catch (saveError) {
          console.error("Error saving account:", saveError);
        }
      }

      localStorage.setItem(ACCESS_TOKEN, res.data.access);
      localStorage.setItem(REFRESH_TOKEN, res.data.refresh);

      try {
        // Fetch user data
        const userResponse = await api.get("/auth/users/me/", {
          headers: {
            Authorization: `JWT ${res.data.access}`,
          },
        });
        localStorage.setItem("userData", JSON.stringify(userResponse.data));

        // Fetch user permissions
        const permissionsResponse = await api.get("/api/user/permissions/", {
          headers: {
            Authorization: `JWT ${res.data.access}`,
          },
        });
        localStorage.setItem("userPermissions", JSON.stringify(permissionsResponse.data));
      } catch (userError) {
        console.error("Error fetching user data:", userError);
        // Remove tokens if we can't get user data
        localStorage.removeItem(ACCESS_TOKEN);
        localStorage.removeItem(REFRESH_TOKEN);
        throw userError;
      }

      navigate("/user/homepage");
    } catch (error) {
      console.error("Login error:", error);
      if (error.response?.status === 403) {
        alert("Please use the admin login page if you are a superuser.");
      } else {
        alert(error.response?.data?.detail || "Invalid username or password");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen">
      {/* Left Panel - Login Form */}
      <div className="w-full sm:w-2/4 mx-auto lg:w-1/3  flex flex-col justify-center items-center bg-white p-8">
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
            {/* Username Field with Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <div
                className={`flex items-center w-full border ${
                  touched.username && !username
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <div
                  className={`px-4 py-3 ${
                    touched.username && !username
                      ? "text-red-500"
                      : "text-gray-500"
                  } border-r border-gray-300`}
                >
                  <FaUser className="text-lg" />
                </div>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0 ${
                    touched.username && !username
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    // Hide dropdown when user types
                    if (e.target.value) {
                      setShowDropdown(false);
                    }
                  }}
                  // onFocus={() => {
                  //   // Only show dropdown if the input is empty
                  //   if (!username) {
                  //     console.log('Input focused, showing dropdown');
                  //     console.log('Current saved accounts:', savedAccounts);
                  //     setShowDropdown(true);
                  //   }
                  // }}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, username: true }))
                  }
                  placeholder="Username"
                />
              </div>

              {/* Saved Accounts Dropdown */}
              {showDropdown && savedAccounts.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {savedAccounts
                    .sort((a, b) => new Date(b.lastUsed) - new Date(a.lastUsed))
                    .map((account, index) => (
                      <div
                        key={index}
                        className="px-4 py-2 cursor-pointer hover:bg-gray-100 flex items-center justify-between"
                        onClick={() => selectAccount(account)}
                        onMouseDown={(e) => e.preventDefault()}
                      >
                        <div className="flex items-center">
                          <FaUser className="mr-2 text-gray-500" />
                          <span className="text-gray-700">
                            {account.username}
                          </span>
                        </div>
                        <button
                          className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            const updatedAccounts = savedAccounts.filter(
                              (acc) => acc.username !== account.username
                            );
                            localStorage.setItem(
                              "savedAccounts",
                              JSON.stringify(updatedAccounts)
                            );
                            setSavedAccounts(updatedAccounts);
                          }}
                        >
                          <FaEyeSlash className="text-sm" />
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {touched.username && !username && (
                <p className="text-red-500 text-sm mt-1">
                  Username is required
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
                  Password is required
                </p>
              )}
            </div>

            <div className="text-right text-gray-600 text-sm">
              <a
                href="#"
                className="text-gray-600 font-semibold hover:underline"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/reset-password");
                }}
              >
                Forgot your password?
              </a>
            </div>

            {loading && <LoadingIndicator />}

            <button
              className="w-full font-semibold bg-[#213555] hover:bg-[#1a2e4e] transition duration-150 text-white mt-10 p-3 rounded-lg shadow-md"
              type="submit"
            >
              Login
            </button>
          </div>
        </form>
        <p className="mt-2 text-black">
          Don't have an account?
          <span>
            {" "}
            {/* Added margin-left for spacing */}
            <a
              href="#"
              className="text-[#213555] font-semibold hover:underline"
              onClick={(e) => {
                e.preventDefault(); // Prevent default link behavior
                navigate("/register"); // Redirect to register page
              }}
            >
              Register
            </a>
          </span>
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
