import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { IoArrowBack, IoCamera } from "react-icons/io5";
import profileImagePlaceholder from "../assets/pedro-racoon.gif"; // Update the path accordingly
import backgroundImage from "../assets/mining.gif"; // Update the path accordingly

const EditProfile = () => {
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [userData, setUserData] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    email: "",
    profile_image: "",
  });

  useEffect(() => {
    const storedUserData = localStorage.getItem("userData");
    if (storedUserData) {
      setUserData(JSON.parse(storedUserData));
      setFirstName(JSON.parse(storedUserData).first_name);
      setMiddleName(JSON.parse(storedUserData).middle_name);
      setLastName(JSON.parse(storedUserData).last_name);
      setEmail(JSON.parse(storedUserData).email);
    }
  }, []);

  const handleImageChange = (e) => {
    if (e.target.files[0]) {
      setProfileImage(e.target.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("first_name", firstName);
    formData.append("middle_name", middleName);
    formData.append("last_name", lastName);
    formData.append("email", email);
    if (profileImage) {
      formData.append("profile_image", profileImage);
    }

    try {
      const response = await api.put("/auth/users/me/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      localStorage.setItem("userData", JSON.stringify(response.data));
      navigate("/profile");
    } catch (error) {
      console.error("Error updating profile:", error);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{
        backgroundColor: "#F5EFE7", // Set the background color
      }}
    >
      <div className="min-h-[500px] w-[45%] flex items-center justify-center">
        <div className="bg-white p-6 rounded-2xl shadow-lg w-full max-w-full flex flex-col items-center border border-gray-300">
          <button
            className="self-start flex items-center text-[#213555] text-m font-bold mb-6 hover:text-gray-900 transition duration-200"
            onClick={() => navigate(-1)}
          >
            <IoArrowBack className="mr-2 text-lg" /> Return
          </button>

          <div className="relative mb-6">
            {/* Profile Image */}
            <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-[#213555]">
              {profileImage ? (
                <img
                  src={URL.createObjectURL(profileImage)}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={profileImagePlaceholder}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* Camera Icon - Positioned Outside */}
            <label className="absolute -bottom-1 -right-1 bg-[#213555] p-2 rounded-full cursor-pointer hover:bg-gray-900 transition z-10 shadow-lg">
              <IoCamera className="text-white text-xl" />
              <input
                type="file"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 w-[65%] mt-4">
            <div className="flex flex-col">
              <label className="text-[#213555] font-medium">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="border border-[#213555] rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-[#213555]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[#213555] font-medium">Middle Name</label>
              <input
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                className="border border-[#213555] rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-[#213555]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[#213555] font-medium">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="border border-[#213555] rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-[#213555]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[#213555] font-medium">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="border border-[#213555] rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-[#213555]"
              />
            </div>
            <button
              type="submit"
              style={{ marginTop: "35px", marginBottom: "20px" }} // Inline style for margin
              className="w-full bg-[#213355] text-white py-3 rounded-lg hover:bg-[#1a2a35] transition-all shadow-md hover:shadow-lg"
            >
              Save Changes
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditProfile;
