import api from "../../api";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IoLogOut, IoCamera, IoMenu } from "react-icons/io5";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import profileImagePlaceholder from "../../assets/pedro-racoon.gif"; // Default image

export default function UserProfile() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [profileImageUrl, setProfileImageUrl] = useState(
    profileImagePlaceholder
  );
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const response = await api.get("/auth/users/me/", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        });
        const data = response.data;
        setFirstName(data.first_name);
        setMiddleName(data.middle_name);
        setLastName(data.last_name);
        setEmail(data.email);
        setUsername(data.username); // Store username
        if (data.profile_image) {
          setProfileImageUrl(data.profile_image);
        }
        // Update localStorage with fresh data
        localStorage.setItem("userData", JSON.stringify(data));
      } catch (error) {
        console.error("Error fetching user data:", error);
        // Fallback to localStorage if API call fails
        const storedUserData = localStorage.getItem("userData");
        if (storedUserData) {
          const data = JSON.parse(storedUserData);
          setFirstName(data.first_name);
          setMiddleName(data.middle_name);
          setLastName(data.last_name);
          setEmail(data.email);
          setUsername(data.username); // Store username
          if (data.profile_image) {
            setProfileImageUrl(data.profile_image);
          }
        }
      }
    };

    fetchUserData();
  }, []);

  const handleImageChange = (e) => {
    if (e.target.files[0]) {
      const file = e.target.files[0];
      setProfileImage(file);
      setProfileImageUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    
    // Include username in the update
    if (username) formData.append("username", username);
    if (firstName) formData.append("first_name", firstName);
    if (middleName) formData.append("middle_name", middleName);
    if (lastName) formData.append("last_name", lastName);
    if (email) formData.append("email", email);

    if (profileImage instanceof File) {
      formData.append("profile_image", profileImage);
    }

    // Log the data being sent
    console.log("Sending data:", {
      username,
      first_name: firstName,
      middle_name: middleName,
      last_name: lastName,
      email: email,
      has_profile_image: profileImage instanceof File
    });

    try {
      const response = await api.put("/auth/users/me/", formData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem(ACCESS_TOKEN)}`,
        },
      });

      // Update localStorage with new data
      localStorage.setItem("userData", JSON.stringify(response.data));
      
      // Show success message
      alert("Profile updated successfully!");
      
      // Refresh the page
      window.location.reload();
    } catch (error) {
      console.error("Error updating profile:", error);
      if (error.response) {
        console.error("Response Data:", error.response.data);
        // Show more detailed error message
        const errorMessage = error.response.data.detail || 
                           Object.values(error.response.data).flat().join('\n') ||
                           "Failed to update profile. Please try again.";
        alert(errorMessage);
      }
    }
  };

  const handleLogout = () => {
    // Clear all auth-related items
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
    localStorage.removeItem("userPermissions");
    navigate("/");
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile toggle button */}
      <button 
        className={`fixed top-4 left-4 z-50 p-2 rounded-lg md:hidden transition-all duration-300 ${
          isSidebarOpen
            ? "bg-white text-[#213555] shadow-lg"
            : "bg-[#213555] text-white"
        }`}
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
      >
        <IoMenu size={24} className="transform transition-transform duration-300" />
      </button>

      {/* Sidebar */}
      <aside
        className={`bg-[#213555] w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] fixed md:relative h-full z-40 transition-transform duration-300 ease-in-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center">
            <img
              src="../src/assets/logofinal.png"
              alt="DENR Logo"
              className="h-[50px] w-auto"
            />
          </div>
        </div>
        <div className="w-full h-[2px] bg-white mt-2 border-b border-[#213555]"></div>
        <div className="mt-2">
          <div className="text-base font-semibold uppercase">
            <button
              onClick={() => navigate("/user/homepage")}
              className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
            >
              Homepage
            </button>
            <button
              onClick={() => navigate("/user/profile")}
              className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
            >
              Profile
            </button>
          </div>
        </div>
        {/* Logout Button */}
        <div className="absolute bottom-5 left-5 right-5">
          <button
            className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-white text-[#213555] rounded-lg hover:bg-gray-800 hover:text-white transition-colors font-medium"
            onClick={handleLogout}
          >
            <IoLogOut className="text-xl" />
            LOGOUT
          </button>
        </div>
      </aside>

      {/* Right Panel with Form */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 bg-white">
        <div className="flex flex-col items-center mb-6 relative w-full max-w-4xl">
          <div className="relative w-32 h-32 md:w-40 md:h-40 rounded-full overflow-hidden border-4 border-[#213555]">
            <img
              src={profileImageUrl}
              alt="Profile"
              className="w-full h-full object-cover"
            />
            <label className="absolute bottom-2 right-2 bg-[#213555] p-2 rounded-full cursor-pointer hover:bg-gray-900">
              <IoCamera className="text-white text-xl" />
              <input
                type="file"
                onChange={handleImageChange}
                className="hidden"
                accept="image/*"
              />
            </label>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 w-full max-w-2xl px-4 md:px-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col">
              <label className="text-[#213555] font-medium mb-1">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="border border-[#213555] rounded-md p-2 w-full"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[#213555] font-medium mb-1">Middle Name</label>
              <input
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                className="border border-[#213555] rounded-md p-2 w-full"
              />
            </div>
          </div>
          <div className="flex flex-col">
            <label className="text-[#213555] font-medium mb-1">Last Name</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="border border-[#213555] rounded-md p-2 w-full"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-[#213555] text-white py-3 rounded-lg hover:bg-[#1a2a35] transition-colors duration-300"
          >
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}
