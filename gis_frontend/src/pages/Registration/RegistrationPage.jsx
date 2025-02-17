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

export default function RegisterPage() {
  const [first_name, setFirstname] = useState("");
  const [middle_name, setMiddlename] = useState("");
  const [last_name, setLastname] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState(""); // Added state for confirmPassword
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const validateForm = () => {
    if (password !== confirmPassword) {
      setMessage("Passwords do not match!");
      return false;
    }
    return true;
  };


const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const dataToSend = {
        first_name: first_name.trim(),
        middle_name: middle_name.trim(),
        last_name: last_name.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        re_password: confirmPassword,
      };
      console.log("Sending API request with data:", dataToSend);

      const response = await api.post("/auth/users/", dataToSend);
      console.log("API response:", response.data);

      setMessage("Registration successful! Please check your email for verification.");
      navigate("/activation-pending");
    } catch (error) {
      console.error("API error:", error.response?.data);
      // Improved error message handling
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
        {message && <p>{message}</p>}
        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          <div className="space-y-3 w-full">
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              value={first_name}
              onChange={(e) => setFirstname(e.target.value)}
              placeholder="First Name"
            />
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              value={middle_name}
              onChange={(e) => setMiddlename(e.target.value)}
              placeholder="Middle Name"
            />
            <input
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
              value={last_name}
              onChange={(e) => setLastname(e.target.value)}
              placeholder="Last Name"
            />
            <div className="flex items-center w-full border border-gray-300 rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition">
              <div className="px-4 py-3 text-gray-500 border-r border-gray-300">
                <FaUser className="text-lg" />
              </div>
              <input
                type="text"
                className="w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
              />
            </div>

            <div className="flex items-center w-full border border-gray-300 rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition">
              <div className="px-4 py-3 text-gray-500 border-r border-gray-300">
                <FaEnvelope className="text-lg" />
              </div>
              <input
                type="email"
                className="w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
              />
            </div>

            <div className="flex items-center w-full border border-gray-300 rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition">
              <div className="px-4 py-3 text-gray-500 border-r border-gray-300">
                <FaLock className="text-lg" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                className="w-full px-3 py-2 text-gray-700 bg-white outline-none"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="px-4 text-gray-500 focus:outline-none"
              >
                {showPassword ? (
                  <FaEye className="text-lg" />
                ) : (
                  <FaEyeSlash className="text-lg" />
                )}
              </button>
            </div>

            <div className="flex items-center w-full border border-gray-300 rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition">
              <div className="px-4 py-3 text-gray-500 border-r border-gray-300">
                <FaLock className="text-lg" />
              </div>
              <input
                type={showConfirmPassword ? "text" : "password"} // Fixed input type
                className="w-full px-3 py-2 text-gray-700 bg-white outline-none"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm Password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="px-4 text-gray-500 focus:outline-none"
              >
                {showConfirmPassword ? (
                  <FaEye className="text-lg" />
                ) : (
                  <FaEyeSlash className="text-lg" />
                )}
              </button>
            </div>

            {loading && <LoadingIndicator />}

            <button
              className="w-full font-semibold bg-[#213555] hover:bg-[#1a2e4e] transition duration-150 text-white mt-10 p-3 rounded-lg shadow-md"
              type="submit"
            >
              Register
            </button>
          </div>
        </form>

        <p className="mt-2 text-black">
          Already have an account? <span></span>
          <span>
            <a
              href="#"
              className="text-[#213555] font-semibold hover:underline"
              onClick={(e) => {
                e.preventDefault();
                navigate("/user/login/");
              }}
            >
              Login
            </a>
          </span>
        </p>

        <button
          onClick={() => navigate(-1)}
          className="mt-6 p-3 border-2 border-[#213555] text-[#213555] rounded-lg transition duration-150 hover:bg-[#213555] hover:text-white flex items-center justify-center"
          style={{ width: "50px", height: "50px" }}
        >
          <FaArrowLeft className="text-xl" />
        </button>
      </div>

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