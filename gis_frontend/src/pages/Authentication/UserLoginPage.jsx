import { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import LoadingIndicator from "../../components/LoadingIndicator";
import api from "../../api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false); // State to toggle password visibility
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate(); // Hook for navigation

  // dri nalang ibutang ang form para mas plastar ang code
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await api.post("/api/token/", {
        username,
        password,
      });
      localStorage.setItem(ACCESS_TOKEN, res.data.access);
      localStorage.setItem(REFRESH_TOKEN, res.data.refresh);
      navigate("/user/homepage");
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Invalid username or password";
      alert("Login failed: " + errorMessage);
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
          Login to your DENR account
        </p>

        <form onSubmit={handleSubmit} className="space-y-3 w-full">
          <div className="space-y-3 w-full">
            {/* Username Field */}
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

            {/* Password Field */}
            <div className="flex items-center w-full border border-gray-300 rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition">
              {/* Lock Icon */}
              <div className="px-4 py-3 text-gray-500 border-r border-gray-300">
                <FaLock className="text-lg" />
              </div>

              {/* Password Input */}
              <input
                type={showPassword ? "text" : "password"}
                className="w-full px-3 py-2 text-gray-700 bg-white outline-none"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
              />

              {/* Toggle Visibility Button */}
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

            <div className="text-right text-[#213555] text-sm">
              <a
                href="#"
                className="text-[#213555] font-semibold hover:underline"
                onClick={(e) => {
                  e.preventDefault(); // Prevent default link behavior
                  navigate("#"); // edit here to redirect to somewhere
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

        <p className="mt-2 text-black"> TESTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT</p>

        {/* Back Button */}
        <button
          onClick={() => navigate(-1)} // Goes back to the previous page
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
