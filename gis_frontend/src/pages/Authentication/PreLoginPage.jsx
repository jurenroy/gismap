// PreLoginPage Component
// Provides an interface for users to choose their login path (Admin or User).

import { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash } from "react-icons/fa"; // Importing FontAwesome icons

export default function PreLoginPage() {
  // State to store the email
  const [email, setEmail] = useState("");
  // State to store the password
  const [password, setPassword] = useState("");
  // State to toggle password visibility
  const [showPassword, setShowPassword] = useState(false);
  // State to track loading status
  const [loading, setLoading] = useState(false);
  // Hook for navigation
  const navigate = useNavigate(); // Hook for navigation

  // Handle form submission for login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Send login request to the server
      const res = await api.post("/admin/login", { username: email, password });
      // Store access and refresh tokens in localStorage
      localStorage.setItem(ACCESS_TOKEN, res.data.access);
      localStorage.setItem(REFRESH_TOKEN, res.data.refresh);
      // Navigate to the homepage on successful login
      navigate("/");
    } catch (error) {
      alert("Login failed: " + error.message);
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
        <h1 className="text-[#213555] text-5xl font-bold mb-2 lg:text-6xl">
          Welcome!
        </h1>
        <p className="text-[#213555] font-medium mb-10">
          Please choose to proceed.
        </p>

        <div className="flex flex-col items-center space-y-3 w-full">
          <button
            onClick={() => navigate("/admin/login")}
            className="w-full font-semibold bg-[#213555] hover:bg-[#1a2e4e] transition duration-150  text-white mt-10 p-3 rounded-lg shadow-md"
          >
            Login as Admin
          </button>

          <div className="flex items-center w-72 my-2">
            <hr className="flex-grow border-gray-400 h-0.5" />
            <span className="px-4 text-gray-700 font-bold">OR</span>
            <hr className="flex-grow border-gray-400 h-0.5" />
          </div>

          <button
            onClick={() => navigate("/user/login")}
            className="w-full font-semibold bg-[#213555] hover:bg-[#1a2e4e] transition duration-150  text-white mt-10 p-3 rounded-lg shadow-md"
          >
            Login as User
          </button>
        </div>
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
