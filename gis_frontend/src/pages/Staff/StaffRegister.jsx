import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaUser,
  FaLock,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaArrowLeft,
  FaCheckCircle,
} from "react-icons/fa";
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

// RegistrationPage Component
// Provides a registration interface for new users.
export default function StaffRegister() {
  // State to store the first name
  const [first_name, setFirstname] = useState("");
  // State to store the middle name
  const [middle_name, setMiddlename] = useState("");
  // State to store the last name
  const [last_name, setLastname] = useState("");
  // State to store the username
  const [username, setUsername] = useState("");
  // State to store the phone number
  const [phone_number, setPhoneNumber] = useState("");
  // State to store the email
  const [email, setEmail] = useState("");
  // State to store the message for validation feedback
  const [message, setMessage] = useState("");
  // State to store the password
  const [password, setPassword] = useState("");
  // State to store the confirmation password
  const [confirmPassword, setConfirmPassword] = useState("");
  // State to toggle password visibility
  const [showPassword, setShowPassword] = useState(false);
  // State to toggle confirmation password visibility
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // State to track loading status
  const [loading, setLoading] = useState(false);
  // State to track if fields have been touched
  const [touched, setTouched] = useState({
    first_name: false,
    last_name: false,
    username: false,
    email: false,
    password: false,
    confirmPassword: false,
    phone_number: false,
  });
  // State to track registration success
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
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

  // Validate the registration form
  const validateForm = () => {
    if (password !== confirmPassword) {
      setMessage("Passwords do not match!");
      return false;
    }
    return true;
  };

  // Add phone number validation
  const validatePhoneNumber = (phone) => {
    // Remove all non-digit characters
    const cleaned = ("" + phone).replace(/\D/g, '');
    // Check if it's a valid Philippine mobile number
    const isValid = cleaned.length === 11 && cleaned.startsWith('09');
    return isValid;
  };

  const [phoneError, setPhoneError] = useState('');

  // Handle form submission for registration
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Set all fields as touched when form is submitted
    setTouched({
      first_name: true,
      last_name: true,
      username: true,
      email: true,
      password: true,
      confirmPassword: true,
      phone_number: true,
    });

    // Check for required fields
    if (
      !first_name ||
      !last_name ||
      !username ||
      !phone_number ||
      !email ||
      !password ||
      !confirmPassword
    ) {
      return;
    }

    if (!validateForm()) return;

    if (!validatePhoneNumber(phone_number)) {
      setPhoneError('Please enter a valid Philippine mobile number (e.g., 09XXXXXXXXX)');
      return;
    }

    setLoading(true);
    try {
      const dataToSend = {
        first_name: first_name.trim(),
        middle_name: middle_name.trim(),
        last_name: last_name.trim(),
        username: username.trim(),
        phone_number: phone_number.trim(),
        email: email.trim(),
        password,
        re_password: confirmPassword,
        role_id: 2, // This will be enforced by the backend anyway
      };

      // Use the new staff registration endpoint
      await api.post("/staff/register/", dataToSend);
      setRegistrationSuccess(true);
      
      // Clear form
      setFirstname("");
      setMiddlename("");
      setLastname("");
      setUsername("");
      setPhoneNumber("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      
      // Return to login page after a delay
      setTimeout(() => {
        navigate("/");
      }, 5000);
    } catch (error) {
      const errorData = error.response?.data;
      let errorMessage = "Registration failed. ";

      if (typeof errorData === "object") {
        Object.keys(errorData).forEach((key) => {
          if (Array.isArray(errorData[key])) {
            errorMessage += `${key}: ${errorData[key].join(", ")} `;
          }
        });
      } else {
        errorMessage += errorData?.message || "Please try again.";
      }

      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (registrationSuccess) {
    return (
      <div className="min-h-screen bg-[#F5EFE7] flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full text-center">
          <div className="mb-6">
            <img
              src="../src/assets/denr_logo.png"
              alt="DENR Logo"
              className="w-32 mx-auto mb-4"
            />
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FaCheckCircle className="text-green-500 text-4xl" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-800 mb-2">
              Registration Successful!
            </h2>
            <p className="text-gray-600 mb-6">
              Your staff account has been registered successfully. Please wait for admin approval to activate your account.
            </p>
            <div className="space-y-4">
              <p className="text-sm text-gray-500">
                You will be redirected to the login page in a few seconds...
              </p>
              <div className="flex justify-center">
                <button
                  onClick={() => navigate("/")}
                  className="bg-[#213555] text-white px-6 py-2 rounded-md hover:bg-[#1a2a44] transition-colors flex items-center space-x-2"
                >
                  <span>Go to Login</span>
                  <FaArrowLeft className="transform rotate-180" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen justify-center items-center">
      <div className="w-full sm:w-2/4 mx-auto lg:w-1/3 flex flex-col justify-center items-center bg-white p-8">
        <img
          src="../src/assets/denr_logo.png"
          alt="DENR Logo"
          className="w-[200px] mb-1"
        />
        <h1 className="text-[#213555] text-lg font-bold mb-2 lg:text-5xl">
          Sign Up
        </h1>
        <p className="text-[#213555] font-medium mb-6">
          Create your DENR Staff account
        </p>
        {message && <p className="text-red-500 mb-4">{message}</p>}

        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          {/* Name and Phone Fields in Grid */}
          <div className="grid grid-cols-2 gap-4 mb-3">
            {/* First Name */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.first_name && !first_name
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    touched.first_name && !first_name
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={first_name}
                  onChange={(e) => setFirstname(e.target.value)}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, first_name: true }))
                  }
                  placeholder="First Name"
                />
              </div>
              {touched.first_name && !first_name && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter your first name
                </p>
              )}
            </div>

            {/* Middle Name (Optional) */}
            <div>
              <input
                type="text"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                value={middle_name}
                onChange={(e) => setMiddlename(e.target.value)}
                placeholder="Middle Name (Optional)"
              />
            </div>

            {/* Last Name */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.last_name && !last_name
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    touched.last_name && !last_name
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={last_name}
                  onChange={(e) => setLastname(e.target.value)}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, last_name: true }))
                  }
                  placeholder="Last Name"
                />
              </div>
              {touched.last_name && !last_name && (
                <p className="text-red-500 text-sm mt-1">
                  Please enter your last name
                </p>
              )}
            </div>

            {/* Phone Number */}
            <div>
              <div
                className={`flex items-center w-full border ${
                  touched.phone_number && (!phone_number || !validatePhoneNumber(phone_number))
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    touched.phone_number && (!phone_number || !validatePhoneNumber(phone_number))
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={phone_number}
                  onChange={(e) => {
                    const value = e.target.value;
                    setPhoneNumber(value);
                    setPhoneError('');
                  }}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, phone_number: true }));
                    if (!phone_number || !validatePhoneNumber(phone_number)) {
                      setPhoneError('Please enter a valid Philippine mobile number (e.g., 09XXXXXXXXX)');
                    }
                  }}
                  placeholder="Phone Number"
                />
              </div>
              {touched.phone_number && (!phone_number || !validatePhoneNumber(phone_number)) && (
                <p className="text-red-500 text-sm mt-1">
                  {phoneError || 'Please enter your phone number'}
                </p>
              )}
            </div>
          </div>

          {/* Username */}
          <div>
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
                onChange={(e) => setUsername(e.target.value)}
                onBlur={() =>
                  setTouched((prev) => ({ ...prev, username: true }))
                }
                placeholder="Username"
              />
            </div>
            {touched.username && !username && (
              <p className="text-red-500 text-sm mt-1">
                Please enter a username
              </p>
            )}
          </div>

          {/* Email */}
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
                <FaEnvelope className="text-lg" />
              </div>
              <input
                type="email"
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
                placeholder="Email"
              />
            </div>
            {touched.email && !email && (
              <p className="text-red-500 text-sm mt-1">
                Please enter your email
              </p>
            )}
          </div>

          {/* Password */}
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
                Please enter a password
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <div
              className={`flex items-center w-full border ${
                touched.confirmPassword && !confirmPassword
                  ? "border-red-500"
                  : "border-gray-300"
              } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
            >
              <div
                className={`px-4 py-3 ${
                  touched.confirmPassword && !confirmPassword
                    ? "text-red-500"
                    : "text-gray-500"
                } border-r border-gray-300`}
              >
                <FaLock className="text-lg" />
              </div>
              <input
                type={showConfirmPassword ? "text" : "password"}
                className={`w-full px-3 py-2 text-gray-700 bg-white outline-none ${
                  touched.confirmPassword && !confirmPassword
                    ? "placeholder-red-400"
                    : "placeholder-gray-400"
                }`}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() =>
                  setTouched((prev) => ({ ...prev, confirmPassword: true }))
                }
                placeholder="Confirm Password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className={`px-4 ${
                  touched.confirmPassword && !confirmPassword
                    ? "text-red-500"
                    : "text-gray-500"
                } focus:outline-none`}
              >
                {showConfirmPassword ? (
                  <FaEye className="text-lg" />
                ) : (
                  <FaEyeSlash className="text-lg" />
                )}
              </button>
            </div>
            {touched.confirmPassword && !confirmPassword && (
              <p className="text-red-500 text-sm mt-1">
                Please confirm your password
              </p>
            )}
          </div>

          {loading && <LoadingIndicator />}

          <button
            className="w-full font-semibold bg-[#213555] hover:bg-[#1a2e4e] transition duration-150 text-white mt-10 p-3 rounded-lg shadow-md"
            type="submit"
          >
            Register
          </button>

          <p className="text-center text-[#213555] text-m">
            Already have an account?{" "}
            <span
              className="text-[#213555] font-semibold hover:underline cursor-pointer"
              onClick={(e) => {
                e.preventDefault();
                navigate("/");
              }}
            >
              Login
            </span>
          </p>
        </form>

        <button
          onClick={() => navigate("/")}
          className="mt-6 p-3 border-2 border-[#213555] text-[#213555] rounded-lg transition duration-150 hover:bg-[#213555] hover:text-white flex items-center justify-center"
          style={{ width: "50px", height: "50px" }}
        >
          <FaArrowLeft className="text-xl" />
        </button>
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
