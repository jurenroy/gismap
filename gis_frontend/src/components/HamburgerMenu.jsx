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
import { ACCESS_TOKEN, REFRESH_TOKEN } from '../constants';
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
  
  // State to store user data
  const [userData, setUserData] = useState(null);
  
  // Drawing mode and its setter from DrawingContext
  const { drawingMode, setDrawingMode } = useDrawing();
  
  // State to control the visibility of the clear dropdown
  const [showClearDropdown, setShowClearDropdown] = useState(false);
  
  // Hook to navigate programmatically
  const navigate = useNavigate();

  // Add click outside listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.clear-dropdown-container')) {
        setShowClearDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Effect to load user data from localStorage on mount
  useEffect(() => {
    // Try to get user data from localStorage first
    const storedUserData = localStorage.getItem('userData');
    if (storedUserData) {
      try {
        // Parse and set user data if available
        setUserData(JSON.parse(storedUserData));
      } catch (e) {
        console.error('Error parsing stored user data:', e);
      }
    }

    // Then try to fetch fresh data
    const fetchUserData = async () => {
      // Get the access token from localStorage
      const token = localStorage.getItem(ACCESS_TOKEN);
      
      // If no token is found, navigate to the login page
      if (!token) {
        navigate('/user/login');
        return;
      }

      try {
        // Fetch user data from the API
        const response = await api.get('/auth/users/me/');  
        const newUserData = response.data;
        console.log('User data fetched:', newUserData);  
        
        // Set the user data in state and localStorage
        setUserData(newUserData);
        localStorage.setItem('userData', JSON.stringify(newUserData));
      } catch (error) {
        console.error('Error fetching user data:', error);
        
        // If the error is a 401, remove the user data from localStorage and navigate to the login page
        if (error.response?.status === 401) {
          // Only remove auth-related items
          localStorage.removeItem('userData');
          localStorage.removeItem(ACCESS_TOKEN);
          localStorage.removeItem(REFRESH_TOKEN);
          navigate('/user/login');
        }
      }
    };
    fetchUserData();
  }, [navigate]);

  // Handle logout functionality
  const handleLogout = () => {
    // Only remove auth-related items, preserve saved accounts
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem('userData');
    
    // Navigate to the login page
    navigate("/user/login"); 
  };

  /**
   * Toggle menu open/close
   */
  const toggleMenu = () => {
    // Toggle the isOpen state
    setIsOpen(!isOpen);
  };

  /**
   * Handle drawing tool selection
   * @param {string} toolId - The drawing mode to activate
   */
  const handleToolClick = (toolId) => {
    // If the tool is already active, turn it off
    if (drawingMode === toolId) {
      setDrawingMode(null); 
    } else {
      // Activate the selected tool
      setDrawingMode(toolId); 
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
    // Close the dropdown after selection
    setShowClearDropdown(false);
  };

  /**
   * Toggle clear dropdown
   */
  const toggleClearDropdown = () => {
    // Toggle the showClearDropdown state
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
      {/* Hamburger button container */}
      <div className="absolute top-5 left-5 z-[1000]">
        {/* Hamburger button */}
        <button 
          className="flex flex-col justify-around w-10 h-10 bg-white border-none cursor-pointer p-2 z-10 rounded-lg shadow-md hover:bg-gray-50 transition-colors"
          onClick={toggleMenu}
        >
          {/* Hamburger button lines */}
          <span className={`block w-6 h-0.5 bg-[#213555] rounded-lg transition-all duration-300 origin-left ${isOpen ? 'rotate-45' : ''}`}></span>
          <span className={`block w-6 h-0.5 bg-[#213555] rounded-lg transition-all duration-300 ${isOpen ? 'opacity-0' : ''}`}></span>
          <span className={`block w-6 h-0.5 bg-[#213555] rounded-lg transition-all duration-300 origin-left ${isOpen ? '-rotate-45' : ''}`}></span>
        </button>
      </div>
      
      {/* Menu container */}
      <div className={`fixed top-0 left-0 h-screen w-[300px] bg-white shadow-md transition-all duration-300 ease-in-out z-[1001] p-5 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Menu header */}
        <div className="flex items-center mb-5">
          {/* Back button */}
          <button 
            className="bg-transparent border-none cursor-pointer text-2xl text-[#213555] p-0 mr-4"
            onClick={toggleMenu}
          >
            <IoChevronBack />
          </button>
          {/* User greeting */}
          <div className="text-lg font-medium text-[#213555]">
            Hi {userData?.first_name || 'User'}!
          </div>
        </div>

        {/* Tools section */}
        <div className="mb-8">
          {/* Tools header */}
          <div className="text-base font-semibold text-[#213555] mb-4 uppercase">Tools</div>
          {/* Tools list */}
          <div className="flex flex-col gap-2">
            {/* Point tool button */}
            <button 
              onClick={() => handleToolClick('point')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'point' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <IoLocationSharp className="text-xl" />
              Draw point
            </button>
            {/* Line tool button */}
            <button 
              onClick={() => handleToolClick('line')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'line' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <TbLine className="text-xl" />
              Draw LineString
            </button>
            {/* Polygon tool button */}
            <button 
              onClick={() => handleToolClick('polygon')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'polygon' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <TbPolygon className="text-xl" />
              Draw Polygon
            </button>
            {/* Rectangle tool button */}
            <button 
              onClick={() => handleToolClick('rectangle')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'rectangle' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <IoSquareOutline className="text-xl" />
              Draw Rectangle Polygon
            </button>
            {/* Circle tool button */}
            <button 
              onClick={() => handleToolClick('circle')}
              className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg transition-colors text-left ${
                drawingMode === 'circle' ? 'bg-[#213555] text-white' : 'text-[#213555] hover:bg-[#213555]/10'
              }`}
            >
              <IoEllipseOutline className="text-xl" />
              Draw Circular Polygon
            </button>
            <div className="relative clear-dropdown-container">
              {/* Clear drawings button */}
              <button 
                className={`flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left ${showClearDropdown ? 'active' : ''}`}
                onClick={toggleClearDropdown}
              >
                <IoTrashOutline className="text-xl" />
                Clear All Drawings
                <span className="ml-auto">▼</span>
              </button>
              {/* Clear drawings dropdown */}
              {showClearDropdown && (
                <div className="absolute left-0 w-full bg-white rounded-lg shadow-lg mt-1 py-1 z-50 clear-dropdown">
                  {/* Clear points button */}
                  <button
                    onClick={() => handleClearDrawing('point')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>📍</span> Clear Markers
                  </button>
                   {/* Clear lines button */}
                  <button
                    onClick={() => handleClearDrawing('line')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>↗️</span> Clear Lines
                  </button>
                  {/* Clear polygons button */}
                  <button
                    onClick={() => handleClearDrawing('polygon')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>🔷</span> Clear Polygons
                  </button>
                  {/* Clear rectangles button */}
                  <button
                    onClick={() => handleClearDrawing('rectangle')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>⬜</span> Clear Rectangles
                  </button>
                  {/* Clear circles button */}
                  <button
                    onClick={() => handleClearDrawing('circle')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-[#213555] hover:bg-[#213555]/10 text-left text-sm"
                  >
                    <span>⭕</span> Clear Circles
                  </button>
                  <div className="h-px bg-gray-200 my-1" />
                  {/* Clear all button */}
                  <button
                    onClick={() => handleClearDrawing('all')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-red-600 hover:bg-red-50 text-left text-sm"
                  >
                    <span>🗑️</span> Clear All
                  </button>
                </div>
              )}
            </div>
             {/* Save drawings button */}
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
            {/* Download button */}
            <button className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left">
              <IoDownload className="text-xl" />
              Download Certificate
            </button>
          </div>
        </div>

        <div className="mb-8">
          <div className="text-base font-semibold text-[#213555] mb-4 uppercase">Settings</div>
          <div className="flex flex-col gap-2">
            {/* Profile button */}
            <button className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/10 rounded-lg transition-colors text-left">
              <IoPerson className="text-xl" />
              Edit Profile
            </button>
          </div>
        </div>

        <div className="absolute bottom-5 left-5 right-5">
           {/* Logout button */}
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
