// import { useState } from "react";
// import { useNavigate } from "react-router-dom";
// import { FaEye, FaEyeSlash } from "react-icons/fa"; // Importing FontAwesome icons

// export default function RegisterPage() {
//   const [formData, setFormData] = useState({
//     firstName: "",
//     middleName: "",
//     lastName: "",
//     username: "",
//     email: "",
//     password: "",
//     confirmPassword: "",
//   });
//   const [showPassword, setShowPassword] = useState(false); // State to toggle password visibility
//   const [showConfirmPassword, setShowConfirmPassword] = useState(false); // State to toggle confirm password visibility
//   const navigate = useNavigate(); // Hook for navigation

//   const handleChange = (e) => {
//     setFormData({ ...formData, [e.target.name]: e.target.value });
//   };

//   return (
//     <div className="flex h-screen">
//       {/* Left Panel - Registration Form */}
//       <div className="w-1/3 flex flex-col justify-center items-center bg-white p-8">
//         <img
//           src="./src/assets/denr_logo.png" // Update with the correct path
//           alt="DENR Logo"
//           className="w-40 mb-4" // Increased size from w-24 to w-40
//         />
//         <h1 className="text-[#213555] text-6xl font-bold mb-2">Welcome!</h1>
//         <p className="text-[#213555] font-medium mb-10">Please fill out the forms to register.</p>
//         <input
//           type="text"
//           name="firstName"
//           placeholder="First name"
//           className="w-80 p-3 border rounded-lg mb-3 shadow-md"
//           value={formData.firstName}
//           onChange={handleChange}
//         />
//         <input
//           type="text"
//           name="middleName"
//           placeholder="Middle Name"
//           className="w-80 p-3 border rounded-lg mb-3 shadow-md"
//           value={formData.middleName}
//           onChange={handleChange}
//         />
//         <input
//           type="text"
//           name="lastName"
//           placeholder="Last name"
//           className="w-80 p-3 border rounded-lg mb-3 shadow-md"
//           value={formData.lastName}
//           onChange={handleChange}
//         />
//         <input
//           type="text"
//           name="username"
//           placeholder="Username"
//           className="w-80 p-3 border rounded-lg mb-3 shadow-md"
//           value={formData.username}
//           onChange={handleChange}
//         />
//         <input
//           type="email"
//           name="email"
//           placeholder="Email"
//           className="w-80 p-3 border rounded-lg mb-3 shadow-md"
//           value={formData.email}
//           onChange={handleChange}
//         />
//         {/* Password */}
//         <div className="relative w-80">
//           <input
//             type={showPassword ? "text" : "password"}
//             name="password"
//             placeholder="Password"
//             className="w-full p-3 border rounded-lg shadow-md pr-10 text-gray-700"
//             value={formData.password}
//             onChange={handleChange}
//           />
//           <button
//             type="button"
//             className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]"
//             onClick={() => setShowPassword(!showPassword)}
//           >
//             {showPassword ? <FaEye /> : <FaEyeSlash />} {/* Updated icons */}
//           </button>
//         </div>

//         {/* Confirm Password */}
//         <div className="relative w-80 mt-3">
//           <input
//             type={showConfirmPassword ? "text" : "password"}
//             name="confirmPassword"
//             placeholder="Confirm Password"
//             className="w-full p-3 border rounded-lg shadow-md pr-10 text-gray-700"
//             value={formData.confirmPassword}
//             onChange={handleChange}
//           />
//           <button
//             type="button"
//             className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]"
//             onClick={() => setShowConfirmPassword(!showConfirmPassword)}
//           >
//             {showConfirmPassword ? <FaEye /> : <FaEyeSlash />} {/* Toggle confirm password visibility */}
//           </button>
//         </div>
//         <button className="w-80 bg-[#213555] text-white mt-10 p-3 rounded-lg shadow-md">Register</button>
//         <p className="mt-2 text-black">
//           Already have an account?
//           <span className="ml-1">
//             <a
//               href="#"
//               className="text-[#213555] font-semibold"
//               onClick={(e) => {
//                 e.preventDefault(); // Prevent default link behavior
//                 navigate("/login"); // Redirect to login page
//               }}
//             >
//               Login
//             </a>
//           </span>
//         </p>
//       </div>
//       {/* Right Panel - Map */}
//       <div className="w-2/3">
//         <iframe
//           src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d125782.66351101962!2d124.58497920736772!3d8.45423621854137!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x32ff8bf9f49051cf%3A0x70f92a2cf9b08a27!2sCagayan%20de%20Oro%2C%20Misamis%20Oriental!5e0!3m2!1sen!2sph!4v1707550250032!5m2!1sen!2sph"
//           width="100%"
//           height="100%"
//           style={{ border: 0 }}
//           allowFullScreen=""
//           loading="lazy"
//         ></iframe>
//       </div>
//     </div>
//   );
// }

//v2
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({}); // State for form validation errors
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    let newErrors = {};

    if (!formData.firstName) newErrors.firstName = "First name is required";
    if (!formData.lastName) newErrors.lastName = "Last name is required";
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      console.log("Form submitted successfully", formData);
      navigate("/dashboard"); // Redirect after successful validation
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
        <form
          onSubmit={handleSubmit}
          className="w-full flex flex-col items-center"
        >
          <input
            type="text"
            name="firstName"
            placeholder="First name"
            className="w-80 p-3 border rounded-lg mb-3 shadow-md"
            value={formData.firstName}
            onChange={handleChange}
          />
          {errors.firstName && (
            <p className="text-red-500 text-sm">{errors.firstName}</p>
          )}

          <input
            type="text"
            name="middleName"
            placeholder="Middle Name"
            className="w-80 p-3 border rounded-lg mb-3 shadow-md"
            value={formData.middleName}
            onChange={handleChange}
          />

          <input
            type="text"
            name="lastName"
            placeholder="Last name"
            className="w-80 p-3 border rounded-lg mb-3 shadow-md"
            value={formData.lastName}
            onChange={handleChange}
          />
          {errors.lastName && (
            <p className="text-red-500 text-sm">{errors.lastName}</p>
          )}

          <input
            type="text"
            name="username"
            placeholder="Username"
            className="w-80 p-3 border rounded-lg mb-3 shadow-md"
            value={formData.username}
            onChange={handleChange}
          />
          {errors.username && (
            <p className="text-red-500 text-sm">{errors.username}</p>
          )}

          <input
            type="email"
            name="email"
            placeholder="Email"
            className="w-80 p-3 border rounded-lg mb-3 shadow-md"
            value={formData.email}
            onChange={handleChange}
          />
          {errors.email && (
            <p className="text-red-500 text-sm">{errors.email}</p>
          )}

          <div className="relative w-80">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Password"
              className="w-full p-3 border rounded-lg shadow-md pr-10 text-gray-700"
              value={formData.password}
              onChange={handleChange}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <FaEye /> : <FaEyeSlash />}
            </button>
          </div>
          {errors.password && (
            <p className="text-red-500 text-sm">{errors.password}</p>
          )}

          <div className="relative w-80 mt-3">
            <input
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              placeholder="Confirm Password"
              className="w-full p-3 border rounded-lg shadow-md pr-10 text-gray-700"
              value={formData.confirmPassword}
              onChange={handleChange}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              {showConfirmPassword ? <FaEye /> : <FaEyeSlash />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-red-500 text-sm">{errors.confirmPassword}</p>
          )}

          <button
            type="submit"
            className="w-80 bg-[#213555] text-white p-3 rounded-lg shadow-md mt-8"
          >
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
                navigate("/login");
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
