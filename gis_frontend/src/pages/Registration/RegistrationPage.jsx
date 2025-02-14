import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import api from "../../api";
import LoadingIndicator from "../../components/LoadingIndicator";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({}); // State for form validation errors
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    let newErrors = {};

    if (!formData.first_name) newErrors.first_name = "First name is required";
    if (!formData.last_name) newErrors.last_name = "Last name is required";
    if (!formData.middle_name) newErrors.middle_name = "Middle name is required";
    if (!formData.username) newErrors.username = "Username is required";
    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Confirm Password is required";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
  
    if (!validateForm()) return;
  
    setLoading(true);
    try {
      const { confirmPassword, ...dataToSend } = formData; // Remove confirmPassword
  
      console.log("Sending API request with data:", dataToSend);
  
      // Send request to Djoser's user registration endpoint
      const response = await api.post("/auth/users/", dataToSend);
      console.log("API response:", response.data);
  
      // alert("Registration successful! Please check your email to activate your account.");
      
      // Redirect to an activation-pending page instead of login
      navigate("/activation-pending");  
    } catch (error) {
      console.error("API error:", error.response?.data);
      setErrors(error.response?.data || {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen">
      <div className="w-1/3 flex flex-col justify-center items-center bg-white p-8">
        <img
          src="./src/assets/denr_logo.png" // Update with the correct path
          alt="DENR Logo"
          className="w-40 mb-2" // Increased size from w-24 to w-40
        />
        <h1 className="text-[#213555] text-6xl font-bold mb-2">Welcome!</h1>{" "}
        <p className="text-[#213555] font-medium mb-7">
          Please fill out the forms to register.
        </p>
        <form onSubmit={handleSubmit} className="w-full flex flex-col items-center">
          {Object.entries(formData).map(([key, value]) => (
            key !== "confirmPassword" && key !== "password" ? (
              <input
                key={key}
                type="text"
                name={key}
                placeholder={key
                  .replace(/_/g, " ") // Replace underscores with spaces
                  .replace(/\b\w/g, (char) => char.toUpperCase()) // Capitalize each word
                }
                className="w-80 p-3 border rounded-lg mb-3 shadow-md"
                value={value}
                onChange={handleChange}
              />
            ) : null
          ))}
          {errors.email && <p className="text-red-500 text-sm">{errors.email}</p>}
          <div className="relative w-80">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Password"
              className="w-full p-3 border rounded-lg shadow-md pr-10 text-gray-700"
              value={formData.password}
              onChange={handleChange}
            />
            <button type="button" className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <FaEye /> : <FaEyeSlash />}
            </button>
          </div>
          {errors.password && <p className="text-red-500 text-sm">{errors.password}</p>}
          <div className="relative w-80 mt-3">
            <input
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              placeholder="Confirm Password"
              className="w-full p-3 border rounded-lg shadow-md pr-10 text-gray-700"
              value={formData.confirmPassword}
              onChange={handleChange}
            />
            <button type="button" className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
              {showConfirmPassword ? <FaEye /> : <FaEyeSlash />}
            </button>
          </div>
          {errors.confirmPassword && <p className="text-red-500 text-sm">{errors.confirmPassword}</p>}
          {loading && <LoadingIndicator />}
          <button type="submit" className="w-80 bg-[#213555] text-white p-3 rounded-lg shadow-md mt-8">
            Register
          </button>
        </form>
        <p className="mt-1 text-black">
          Already have an account?
          <span className="ml-1">
            <a
              href="#"
              className="text-[#213555] font-semibold"
              onClick={(e) => {
                e.preventDefault();
                navigate("/user/login");
              }}
            >
              Login
            </a>
          </span>
        </p>
      </div>

      <div className="w-2/3">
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
