import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { IoArrowBack, IoCamera } from "react-icons/io5";

const EditProfile = () => {
  const navigate = useNavigate();
  const [userData, setUserData] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    email: "",
    profile_image: "",
  });
  const [profileImage, setProfileImage] = useState(null);

  useEffect(() => {
    const storedUserData = localStorage.getItem("userData");
    if (storedUserData) {
      setUserData(JSON.parse(storedUserData));
    }
  }, []);

  const handleChange = (e) => {
    setUserData({ ...userData, [e.target.name]: e.target.value });
  };

  const handleImageChange = (e) => {
    if (e.target.files[0]) {
      setProfileImage(e.target.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("first_name", userData.first_name);
    formData.append("middle_name", userData.middle_name);
    formData.append("last_name", userData.last_name);
    formData.append("email", userData.email);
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
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md flex flex-col items-center border border-gray-300">
        <button
          className="self-start flex items-center text-gray-700 mb-6 hover:text-gray-900"
          onClick={() => navigate(-1)}
        >
          <IoArrowBack className="mr-2 text-lg" /> Return
        </button>
        
        <div className="relative w-32 h-32 mb-6 rounded-full overflow-hidden border-4 border-gray-300">
          {profileImage ? (
            <img src={URL.createObjectURL(profileImage)} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <img src={userData.profile_image || "https://via.placeholder.com/150"} alt="Profile" className="w-full h-full object-cover" />
          )}
          <label className="absolute bottom-2 right-2 bg-gray-800 p-2 rounded-full cursor-pointer hover:bg-gray-900 transition">
            <IoCamera className="text-white text-xl" />
            <input type="file" onChange={handleImageChange} className="hidden" />
          </label>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 w-full">
          <div className="flex flex-col">
            <label className="text-gray-700 font-medium">First Name</label>
            <input
              type="text"
              name="first_name"
              value={userData.first_name}
              onChange={handleChange}
              className="border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="flex flex-col">
            <label className="text-gray-700 font-medium">Middle Name</label>
            <input
              type="text"
              name="middle_name"
              value={userData.middle_name}
              onChange={handleChange}
              className="border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-gray-700 font-medium">Last Name</label>
            <input
              type="text"
              name="last_name"
              value={userData.last_name}
              onChange={handleChange}
              className="border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="flex flex-col">
            <label className="text-gray-700 font-medium">Email</label>
            <input
              type="email"
              name="email"
              value={userData.email}
              onChange={handleChange}
              className="border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-all"
          >
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
};

export default EditProfile;