import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaUser,
  FaLock,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaArrowLeft,
} from "react-icons/fa";
import LoadingIndicator from "../../components/LoadingIndicator";
import api from "../../api";

// RegistrationPage Component
// Provides a registration interface for new users.
export default function UserRegistrationPage() {
  // State to store the first name
  const [first_name, setFirstname] = useState("");
  // State to store the middle name
  const [middle_name, setMiddlename] = useState("");
  // State to store the last name
  const [last_name, setLastname] = useState("");
  // State to store the username
  const [username, setUsername] = useState("");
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
    confirmPassword: false
  });
  // Hook for navigation
  const navigate = useNavigate();

  // Validate the registration form
  const validateForm = () => {
    if (password !== confirmPassword) {
      setMessage("Passwords do not match!");
      return false;
    }
    return true;
  };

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
      confirmPassword: true
    });

    // Check for required fields
    if (!first_name || !last_name || !username || !phone_number || !email || !password || !confirmPassword) {
      return;
    }

    if (!validateForm()) return;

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
      };

      const response = await api.post("/auth/users/", dataToSend);
      
      // Store username and password for auto-login after activation
      localStorage.setItem('pendingActivationUsername', username.trim());
      localStorage.setItem('pendingActivationPassword', password);
      
      setMessage("Registration successful! Please check your email for verification.");
      navigate("/activation-pending");
    } catch (error) {
      const errorData = error.response?.data;
      let errorMessage = "Registration failed. ";
      
      if (typeof errorData === 'object') {
        Object.keys(errorData).forEach(key => {
          if (Array.isArray(errorData[key])) {
            errorMessage += `${key}: ${errorData[key].join(', ')} `;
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

  return (
    <div className="flex h-screen justify-center items-center">
      <div className="w-full sm:w-2/4 mx-auto lg:w-1/3 flex flex-col justify-center items-center bg-white p-8">
        <img
          src="../src/assets/denr_logo.png"
          alt="DENR Logo"
          className="w-[230px] mb-2"
        />
        <h1 className="text-[#213555] text-5xl font-bold mb-2 lg:text-6xl">
          Sign Up
        </h1>
        <p className="text-[#213555] font-medium mb-6">
          Create your DENR account
        </p>
        {message && <p className="text-red-500 mb-4">{message}</p>}
        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          <div className="space-y-3 w-full">
            {/* First Name */}
            <div>
              <div className={`flex items-center w-full border ${touched.first_name && !first_name ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${touched.first_name && !first_name ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={first_name}
                  onChange={(e) => setFirstname(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, first_name: true }))}
                  placeholder="First Name"
                />
              </div>
              {touched.first_name && !first_name && (
                <p className="text-red-500 text-sm mt-1">Please enter your first name</p>
              )}
            </div>

            {/* Middle Name (Optional) */}
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              value={middle_name}
              onChange={(e) => setMiddlename(e.target.value)}
              placeholder="Middle Name (Optional)"
            />

            {/* Last Name */}
            <div>
              <div className={`flex items-center w-full border ${touched.last_name && !last_name ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${touched.last_name && !last_name ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={last_name}
                  onChange={(e) => setLastname(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, last_name: true }))}
                  placeholder="Last Name"
                />
              </div>
              {touched.last_name && !last_name && (
                <p className="text-red-500 text-sm mt-1">Please enter your last name</p>
              )}
            </div>

            {/* Phone Number */}
            <div>
              <div className={`flex items-center w-full border ${touched.phone_number && !phone_number ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${touched.phone_number && !phone_number ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={phone_number}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, phone_number: true }))}
                  placeholder="Phone Number"
                />
              </div>
              {touched.phone_number && !phone_number && (
                <p className="text-red-500 text-sm mt-1">Please enter your phone number</p>
              )}
            </div>

            {/* Username */}
            <div>
              <div className={`flex items-center w-full border ${touched.username && !username ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <div className={`px-4 py-3 ${touched.username && !username ? 'text-red-500' : 'text-gray-500'} border-r border-gray-300`}>
                  <FaUser className="text-lg" />
                </div>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0 ${touched.username && !username ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, username: true }))}
                  placeholder="Username"
                />
              </div>
              {touched.username && !username && (
                <p className="text-red-500 text-sm mt-1">Please enter a username</p>
              )}
            </div>

            {/* Email */}
            <div>
              <div className={`flex items-center w-full border ${touched.email && !email ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <div className={`px-4 py-3 ${touched.email && !email ? 'text-red-500' : 'text-gray-500'} border-r border-gray-300`}>
                  <FaEnvelope className="text-lg" />
                </div>
                <input
                  type="email"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0 ${touched.email && !email ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, email: true }))}
                  placeholder="Email"
                />
              </div>
              {touched.email && !email && (
                <p className="text-red-500 text-sm mt-1">Please enter your email</p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className={`flex items-center w-full border ${touched.password && !password ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <div className={`px-4 py-3 ${touched.password && !password ? 'text-red-500' : 'text-gray-500'} border-r border-gray-300`}>
                  <FaLock className="text-lg" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none ${touched.password && !password ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, password: true }))}
                  placeholder="Password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`px-4 ${touched.password && !password ? 'text-red-500' : 'text-gray-500'} focus:outline-none`}
                >
                  {showPassword ? (
                    <FaEye className="text-lg" />
                  ) : (
                    <FaEyeSlash className="text-lg" />
                  )}
                </button>
              </div>
              {touched.password && !password && (
                <p className="text-red-500 text-sm mt-1">Please enter a password</p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <div className={`flex items-center w-full border ${touched.confirmPassword && !confirmPassword ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <div className={`px-4 py-3 ${touched.confirmPassword && !confirmPassword ? 'text-red-500' : 'text-gray-500'} border-r border-gray-300`}>
                  <FaLock className="text-lg" />
                </div>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none ${touched.confirmPassword && !confirmPassword ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, confirmPassword: true }))}
                  placeholder="Confirm Password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className={`px-4 ${touched.confirmPassword && !confirmPassword ? 'text-red-500' : 'text-gray-500'} focus:outline-none`}
                >
                  {showConfirmPassword ? (
                    <FaEye className="text-lg" />
                  ) : (
                    <FaEyeSlash className="text-lg" />
                  )}
                </button>
              </div>
              {touched.confirmPassword && !confirmPassword && (
                <p className="text-red-500 text-sm mt-1">Please confirm your password</p>
              )}
            </div>

            {loading && <LoadingIndicator />}

            <button
              className="w-full font-semibold bg-[#213555] hover:bg-[#1a2e4e] transition duration-150 text-white mt-10 p-3 rounded-lg shadow-md"
              type="submit"
            >
              Register
            </button>

            <p className="text-center text-[#213555] text-sm">
              Already have an account?{" "}
              <span
                className="text-[#213555] font-semibold hover:underline cursor-pointer"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/user/login");
                }}
              >
                Login
              </span>
            </p>
          </div>
        </form>

        <button
          onClick={() => navigate(-1)}
          className="mt-6 p-3 border-2 border-[#213555] text-[#213555] rounded-lg transition duration-150 hover:bg-[#213555] hover:text-white flex items-center justify-center"
          style={{ width: "50px", height: "50px" }}
        >
          <FaArrowLeft className="text-xl" />
        </button>
      </div>

      {/* Right Panel - Map */}
      <div className="w-2/3 h-full hidden lg:block">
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