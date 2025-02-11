// import React from "react";

// const LoginPage = () => {
//   return (
//     <div className="bg-gray-100 flex items-center justify-center min-h-screen">
//       <div className="bg-white p-8 rounded-lg shadow-md w-96">
//         <h2 className="text-2xl font-bold text-center mb-6">Login</h2>
//         <form action="#" method="POST">
//           <div className="mb-4">
//             <label
//               htmlFor="email"
//               className="block text-sm font-medium text-gray-700"
//             >
//               Email
//             </label>
//             <input
//               type="email"
//               id="email"
//               name="email"
//               required
//               className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring focus:ring-blue-500"
//               placeholder="you@example.com"
//             />
//           </div>
//           <div className="mb-6">
//             <label
//               htmlFor="password"
//               className="block text-sm font-medium text-gray-700"
//             >
//               Password
//             </label>
//             <input
//               type="password"
//               id="password"
//               name="password"
//               required
//               className="mt-1 block w-full p-2 border border-gray-300 rounded-md focus:outline-none focus:ring focus:ring-blue-500"
//               placeholder="••••••••"
//             />
//           </div>
//           <button
//             type="submit"
//             className="w-full bg-blue-500 text-white font-semibold py-2 rounded-md hover:bg-blue-600 transition duration-200"
//           >
//             Login
//           </button>
//         </form>
//         <p className="mt-4 text-center text-sm text-gray-600">
//           Don't have an account?{" "}
//           <a href="#" className="text-blue-500 hover:underline">
//             Sign up
//           </a>
//         </p>
//       </div>
//     </div>
//   );
// };

// export default LoginPage;

//test 

//v2
import { useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa"; // Importing FontAwesome icons

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false); // State to toggle password visibility
  const navigate = useNavigate(); // Hook for navigation

  return (
    <div className="flex h-screen">
      {/* Left Panel - Login Form */}
      <div className="w-1/3 flex flex-col justify-center items-center bg-white p-8">
        <img
          src="./src/assets/denr_logo.png" //Logo path here
          alt="DENR Logo"
          className="w-80 mb-6"
        />
        <h1 className="text-[#213555] text-6xl font-bold mb-2">Welcome!</h1>
        <p className="text-[#213555] font-medium mb-10">
          Login to your DENR account
        </p>
        <input
          type="email"
          placeholder="Username/Email"
          className="w-80 p-3 border rounded-lg mb-3 shadow-md"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="relative w-80">
          <input
            type={showPassword ? "text" : "password"} // Toggle password visibility
            placeholder="Password"
            className="w-full p-3 border rounded-lg shadow-md pr-10" // Added padding for the icon
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#213555]" // Centered icon vertically
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <FaEye /> : <FaEyeSlash />} {/* Updated icons */}
          </button>
        </div>
        <button className="w-80 bg-[#213555] text-white mt-10 p-3 rounded-lg shadow-md">
          Login
        </button>
        <p className="mt-2 text-[#213555]">
          Don't have an account?
          <span>
            {" "}
            {/* Added margin-left for spacing */}
            <a
              href="#"
              className="text-[#213555] font-semibold"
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
      {/* Right Panel - Map */}
      <div className="w-3/4">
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
