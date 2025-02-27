import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useDrawing } from "../context/DrawingContext";
import api from "../api";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../constants";
import {
  IoDownload,
  IoPerson,
  IoLogOut,
} from "react-icons/io5";
import { TbPolygon, TbLine } from "react-icons/tb";

const HamburgerMenu = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [userData, setUserData] = useState(null);
  const { drawingMode, setDrawingMode } = useDrawing();
  const [showClearDropdown, setShowClearDropdown] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".clear-dropdown-container")) {
        setShowClearDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const storedUserData = localStorage.getItem("userData");
    if (storedUserData) {
      try {
        setUserData(JSON.parse(storedUserData));
      } catch (e) {
        console.error("Error parsing stored user data:", e);
      }
    }

    const fetchUserData = async () => {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        navigate("/user/login");
        return;
      }

      try {
        const response = await api.get("/auth/users/me/");
        const newUserData = response.data;
        setUserData(newUserData);
        localStorage.setItem("userData", JSON.stringify(newUserData));
      } catch (error) {
        console.error("Error fetching user data:", error);
        if (error.response?.status === 401) {
          localStorage.removeItem("userData");
          localStorage.removeItem(ACCESS_TOKEN);
          localStorage.removeItem(REFRESH_TOKEN);
          navigate("/user/login");
        }
      }
    };
    fetchUserData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
    navigate("/user/login");
  };

  const handleToolClick = (toolId) => {
    if (drawingMode === toolId) {
      setDrawingMode(null);
    } else {
      setDrawingMode(toolId);
    }
  };

  const handleClearDrawing = (type) => {
    const event = new CustomEvent("clearDrawingType", { detail: type });
    document.dispatchEvent(event);
    setShowClearDropdown(false);
  };

  const handleSave = () => {
    console.log("Save functionality to be implemented");
  };

  return (
    <>
      {/* Hamburger button */}
      <button
        className="fixed top-5 left-5 z-[9999] flex flex-col justify-center items-center w-10 h-10 bg-white rounded-lg shadow-lg hover:bg-gray-50 transition-colors gap-1.5"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Menu"
      >
        <div
          className="w-6 h-0.5 bg-[#213555] rounded-full transition-all duration-300"
          style={{
            transform: isOpen ? "rotate(45deg) translate(2px, 2px)" : "none",
          }}
        />
        <div
          className="w-6 h-0.5 bg-[#213555] rounded-full transition-all duration-300"
          style={{
            opacity: isOpen ? "0" : "1",
          }}
        />
        <div
          className="w-6 h-0.5 bg-[#213555] rounded-full transition-all duration-300"
          style={{
            transform: isOpen ? "rotate(-45deg) translate(2px, -2px)" : "none",
          }}
        />
      </button>

      {/* Menu Panel */}
      <div
        className={`fixed top-0 left-0 h-screen w-[300px] bg-white shadow-xl transform transition-transform duration-300 ease-in-out z-[9998] ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Profile Section */}
          <div className="flex flex-col items-center px-6 py-8 border-b border-gray-200 mt-16">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-gray-100 flex items-center justify-center mb-4">
              {userData?.profile_image ? (
                <img
                  src={userData.profile_image}
                  alt="Profile Image"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-gray-500">
                  <IoPerson className="w-12 h-12" />
                </div>
              )}
            </div>
            <h3 className="text-lg font-semibold text-gray-800 mb-3">
              {userData?.first_name && userData?.last_name
                ? `${userData.first_name} ${userData.last_name}`
                : "User"}
            </h3>
            <button
              className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#1a2a44] transition-colors duration-200 text-sm font-medium"
              onClick={() => navigate("/user/edit-profile")}
            >
              Edit Profile
            </button>
          </div>

          {/* Actions Section */}
          <div className="p-4 border-t border-gray-200">
            <div className="space-y-2">
              <div className="mb-8">
                <div className="text-base font-semibold text-[#213555] mb-4 uppercase">
                  Certificate
                </div>
                <div className="flex flex-col gap-2">
                  {/* Download button */}
                  <button className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left">
                    <IoDownload className="text-xl" />
                    Download Certificate
                  </button>
                  {/* Request button */}
                  <button className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left">
                    <IoDownload className="text-xl" />
                    Request Certificate
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Logout Button */}
          <div className="absolute bottom-5 left-5 right-5">
            {/* Logout button */}
            <button
              className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-[#213555] text-white rounded-lg hover:bg-[#1a2a44] transition-colors font-medium"
              onClick={handleLogout}
            >
              <IoLogOut className="text-xl" />
              LOGOUT
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default HamburgerMenu;
