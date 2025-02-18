/**
 * HamburgerMenu Component
 * 
 * Provides a collapsible menu with drawing tools and actions.
 * Features:
 * - Toggle menu visibility
 * - Drawing tools selection (point, line, polygon, rectangle, circle)
 * - Clear all drawings
 * - Save drawn items
 * 
 * The menu uses the DrawingContext to manage drawing modes and state.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from "react-router-dom";
import { useDrawing } from '../context/DrawingContext';
import api from '../api';
import { ACCESS_TOKEN } from '../constants';
import { 
  IoChevronBack,
  IoLocationSharp,
  IoDownload,
  IoPerson,
  IoLogOut,
  IoSquareOutline,
  IoEllipseOutline,
  IoTrashOutline,
  IoSaveOutline
} from 'react-icons/io5';
import { TbPolygon, TbLine } from 'react-icons/tb';


/**
 * HamburgerMenu component
 * 
 * @returns {JSX.Element} The HamburgerMenu component
 */
const HamburgerMenu = () => {
  // State for menu visibility
  const [isOpen, setIsOpen] = useState(false);
  const [userData, setUserData] = useState(null);
  const { drawingMode, setDrawingMode } = useDrawing();
  const [showClearDropdown, setShowClearDropdown] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Try to get user data from localStorage first
    const storedUserData = localStorage.getItem('userData');
    if (storedUserData) {
      try {
        setUserData(JSON.parse(storedUserData));
      } catch (e) {
        console.error('Error parsing stored user data:', e);
      }
    }

    // Then try to fetch fresh data
    const fetchUserData = async () => {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        navigate('/user/login');
        return;
      }

      try {
        const response = await api.get('/auth/users/me/');  
        const newUserData = response.data;
        console.log('User data fetched:', newUserData);  
        setUserData(newUserData);
        localStorage.setItem('userData', JSON.stringify(newUserData));
      } catch (error) {
        console.error('Error fetching user data:', error);
        if (error.response?.status === 401) {
          localStorage.removeItem('userData');
          localStorage.clear();
          navigate('/user/login');
        }
      }
    };
    fetchUserData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.clear(); // Clear storage
    navigate("/user/login"); // Navigate to login page
  };

  /**
   * Toggle menu open/close
   */
  const toggleMenu = () => {
    setIsOpen(!isOpen);
  };

  /**
   * Handle drawing tool selection
   * @param {string} toolId - The drawing mode to activate
   */
  const handleToolClick = (toolId) => {
    if (drawingMode === toolId) {
      setDrawingMode(null); // Turn off the tool if it's already active
    } else {
      setDrawingMode(toolId); // Activate the selected tool
    }
  };

  /**
   * Clear specific type of drawings
   * @param {string} type - The type of drawing to clear
   */
  const handleClearDrawing = (type) => {
    // Dispatch the clearDrawingType event
    const event = new CustomEvent('clearDrawingType', { detail: type });
    document.dispatchEvent(event);
  };

  /**
   * Toggle clear dropdown
   */
  const toggleClearDropdown = () => {
    setShowClearDropdown(!showClearDropdown);
  };

  /**
   * Save all drawn items (placeholder for future implementation)
   */
  const handleSave = () => {
    // TODO: Implement save functionality
    console.log('Save functionality to be implemented');
  };

  return (
    <>
      <div className="absolute top-5 left-5 z-[1000]">
        {/* Hamburger button */}
        <button 
          className="flex flex-col justify-around w-10 h-10 bg-white border-none cursor-pointer p-2 z-10 rounded-lg shadow-md hover:bg-gray-50 transition-colors"
          onClick={toggleMenu}
        >
          <span className={`block w-6 h-0.5 bg-[#213555] rounded-lg transition-all duration-300 origin-left ${isOpen ? 'rotate-45' : ''}`}></span>
          <span className={`block w-6 h-0.5 bg-[#213555] rounded-lg transition-all duration-300 ${isOpen ? 'opacity-0' : ''}`}></span>
          <span className={`block w-6 h-0.5 bg-[#213555] rounded-lg transition-all duration-300 origin-left ${isOpen ? '-rotate-45' : ''}`}></span>
        </button>
      </div>
      
      <div className={`fixed top-0 left-0 h-screen w-[300px] bg-white shadow-md transition-all duration-300 ease-in-out z-[1001] p-5 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center mb-5">
          <button 
            className="bg-transparent border-none cursor-pointer text-2xl text-[#213555] p-0 mr-4"
            onClick={toggleMenu}
          >
            <IoChevronBack />
          </button>
          <div className="text-lg font-medium text-[#213555]">
            Hi {userData?.first_name || 'User'}!
          </div>
        </div>

        <div className="mb-8">
          <div className="text-base font-semibold text-[#213555] mb-4 uppercase">Tools</div>
          <div className="flex flex-col gap-2">
            <button 
              onClick={() => handleToolClick('point')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'point' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <IoLocationSharp className="text-xl" />
              Draw point
            </button>
            <button 
              onClick={() => handleToolClick('line')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'line' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <TbLine className="text-xl" />
              Draw LineString
            </button>
            <button 
              onClick={() => handleToolClick('polygon')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'polygon' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <TbPolygon className="text-xl" />
              Draw Polygon
            </button>
            <button 
              onClick={() => handleToolClick('rectangle')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'rectangle' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <IoSquareOutline className="text-xl" />
              Draw Rectangle Polygon
            </button>
            <button 
              onClick={() => handleToolClick('circle')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'circle' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <IoEllipseOutline className="text-xl" />
              Draw Circular Polygon
            </button>
            <div className="relative">
              <button 
                onClick={toggleClearDropdown}
                className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left"
              >
                <IoTrashOutline className="text-xl" />
                Clear All Drawings
                <span className="ml-auto">▼</span>
              </button>
              {showClearDropdown && (
                <div className="absolute left-0 w-full bg-white rounded-lg shadow-lg mt-1 py-1 z-50">
                  <button
                    onClick={() => handleClearDrawing('point')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>📍</span> Clear Markers
                  </button>
                  <button
                    onClick={() => handleClearDrawing('line')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>↗️</span> Clear Lines
                  </button>
                  <button
                    onClick={() => handleClearDrawing('polygon')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>🔷</span> Clear Polygons
                  </button>
                  <button
                    onClick={() => handleClearDrawing('rectangle')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>⬜</span> Clear Rectangles
                  </button>
                  <button
                    onClick={() => handleClearDrawing('circle')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>⭕</span> Clear Circles
                  </button>
                  <div className="h-px bg-gray-200 my-1" />
                  <button
                    onClick={() => handleClearDrawing('all')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-red-600 hover:bg-red-50 text-left text-sm"
                  >
                    <span>🗑️</span> Clear All
                  </button>
                </div>
              )}
            </div>
            <button 
              onClick={handleSave}
              className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left"
            >
              <IoSaveOutline className="text-xl" />
              Save Drawings
            </button>
          </div>
        </div>

        <div className="mb-8">
          <div className="text-base font-semibold text-[#213555] mb-4 uppercase">Certificate</div>
          <div className="flex flex-col gap-2">
            <button className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left">
              <IoDownload className="text-xl" />
              Download Certificate
            </button>
          </div>
        </div>

        <div className="mb-8">
          <div className="text-base font-semibold text-[#213555] mb-4 uppercase">Settings</div>
          <div className="flex flex-col gap-2">
            <button className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left">
              <IoPerson className="text-xl" />
              Edit Profile
            </button>
          </div>
        </div>

        <div className="absolute bottom-5 left-5 right-5">
          <button className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-[#213555] text-white rounded-lg hover:bg-[#1a2a44] transition-colors font-medium"
          onClick={handleLogout}>
            <IoLogOut className="text-xl" />
            LOGOUT
          </button>
        </div>
      </div>
    </>
  );
};

export default HamburgerMenu;
