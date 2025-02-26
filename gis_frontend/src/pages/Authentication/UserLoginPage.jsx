import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { FaEye, FaUser, FaLock, FaEyeSlash, FaArrowLeft } from "react-icons/fa"; // Importing FontAwesome icons
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import LoadingIndicator from "../../components/LoadingIndicator";
import api from "../../api";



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

  // Load saved accounts on component mount
  // useEffect(() => {
  //   try {
  //     // Check if localStorage is available
  //     if (typeof localStorage === 'undefined') {
  //       console.error('localStorage is not available');
  //       return;
  //     }

  //     // Get and parse saved accounts
  //     const savedAccountsStr = localStorage.getItem('savedAccounts');
  //     console.log('Raw saved accounts from localStorage:', savedAccountsStr);
      
  //     if (savedAccountsStr) {
  //       const accounts = JSON.parse(savedAccountsStr);
  //       console.log('Parsed saved accounts:', accounts);
  //       if (accounts && accounts.length > 0) {
  //         console.log('Found saved accounts:', accounts.length);
  //         setSavedAccounts(accounts);
  //       } else {
  //         console.log('No saved accounts found');
  //       }
  //     } else {
  //       console.log('No savedAccounts key in localStorage');
  //     }
      
  //     // Add back the saved account
  //     const savedAccount = {
  //       username: 'gabriel0794',
  //       password: 'outoforder',
  //       lastUsed: new Date().toISOString()
  //     };
      
  //     localStorage.setItem('savedAccounts', JSON.stringify([savedAccount]));
  //     setSavedAccounts([savedAccount]);
      
  //     console.log('Restored saved account:', savedAccount);
  //   } catch (error) {
  //     console.error('Error loading saved accounts:', error);
  //   }
  // }, []);

  // // Save accounts to localStorage
  // const saveAccountToStorage = (accountData) => {
  //   try {
  //     const currentAccounts = JSON.parse(localStorage.getItem('savedAccounts') || '[]');
  //     console.log('Current accounts before saving:', currentAccounts);
      
  //     const accountExists = currentAccounts.some(acc => acc.username === accountData.username);
  //     let updatedAccounts;
      
  //     if (!accountExists) {
  //       updatedAccounts = [...currentAccounts, accountData];
  //     } else {
  //       updatedAccounts = currentAccounts.map(acc => 
  //         acc.username === accountData.username 
  //           ? { ...accountData, lastUsed: new Date().toISOString() }
  //           : acc
  //       );
  //     }
      
  //     console.log('Saving accounts to localStorage:', updatedAccounts);
  //     localStorage.setItem('savedAccounts', JSON.stringify(updatedAccounts));
  //     setSavedAccounts(updatedAccounts);
      
  //     // Verify the save
  //     const savedData = localStorage.getItem('savedAccounts');
  //     console.log('Verified saved data:', savedData);
  //   } catch (error) {
  //     console.error('Error saving account:', error);
  //   }
  // };

  // // Handle click outside dropdown to close it
  // useEffect(() => {
  //   const handleClickOutside = (event) => {
  //     if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
  //       setShowDropdown(false);
  //     }
  //   };

  //   document.addEventListener('mousedown', handleClickOutside);
  //   return () => document.removeEventListener('mousedown', handleClickOutside);
  // }, []);

  // // Handle saved account selection
  // const selectAccount = (account) => {
  //   console.log('Selecting account:', account);
  //   setUsername(account.username);
  //   setPassword(account.password);
  //   setRememberMe(true);
  //   setShowDropdown(false);
  // };

  // Handle form submission for user login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ username: true, password: true });

    if (!username || !password) {
      return;
    }

    setLoading(true);

    try {
      // First check if user is a superuser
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

      // Proceed with regular user login
      const res = await api.post("auth/jwt/create/", {
        username,
        password,
        is_admin_login: false // Explicitly indicate this is not an admin login
      });
      
      // Save account if remember me is checked
      if (rememberMe) {
        try {
          const accountData = {
            username,
            password,
            lastUsed: new Date().toISOString()
          };
          
          // Get current saved accounts
          const currentAccounts = JSON.parse(localStorage.getItem('savedAccounts') || '[]');
          
          // Check if account already exists
          const accountExists = currentAccounts.some(acc => acc.username === username);
          let updatedAccounts;
          
          if (!accountExists) {
            updatedAccounts = [...currentAccounts, accountData];
          } else {
            updatedAccounts = currentAccounts.map(acc => 
              acc.username === username 
                ? { ...accountData, lastUsed: new Date().toISOString() }
                : acc
            );
          }
          
          // Save updated accounts
          localStorage.setItem('savedAccounts', JSON.stringify(updatedAccounts));
          setSavedAccounts(updatedAccounts);
        } catch (saveError) {
          console.error('Error saving account:', saveError);
        }
      }

      localStorage.setItem(ACCESS_TOKEN, res.data.access);
      localStorage.setItem(REFRESH_TOKEN, res.data.refresh);

      try {
        const userResponse = await api.get("/auth/users/me/", {
          headers: {
            'Authorization': `JWT ${res.data.access}`  
          }
        });
        localStorage.setItem('userData', JSON.stringify(userResponse.data));
      } catch (userError) {
        console.error('Error fetching user data:', userError);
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
              <div className={`flex items-center w-full border ${touched.username && !username ? 'border-red-500' : 'border-gray-300'} rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}>
                <div className={`px-4 py-3 ${touched.username && !username ? 'text-red-500' : 'text-gray-500'} border-r border-gray-300`}>
                  <FaUser className="text-lg" />
                </div>
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-r-lg focus:ring-0 ${touched.username && !username ? 'placeholder-red-400' : 'placeholder-gray-400'}`}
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
                  onBlur={() => setTouched(prev => ({ ...prev, username: true }))}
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
                        <span className="text-gray-700">{account.username}</span>
                      </div>
                      <button
                        className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50"
                        onClick={(e) => {
                          e.stopPropagation();
                          const updatedAccounts = savedAccounts.filter(acc => acc.username !== account.username);
                          localStorage.setItem('savedAccounts', JSON.stringify(updatedAccounts));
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
                <p className="text-red-500 text-sm mt-1">Username is required</p>
              )}
            </div>

            {/* Password Field */}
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
                <p className="text-red-500 text-sm mt-1">Password is required</p>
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

        {/* Back Button */}
        <button
          onClick={() => navigate("/")} // Goes back to the previous page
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
