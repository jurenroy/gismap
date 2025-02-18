// CustomZoomControl Component
// Provides custom zoom controls for the map using buttons.
// Utilizes react-icons for zoom in and zoom out icons.

import React from 'react';
import { useMap } from 'react-leaflet';
import { IoAdd, IoRemove } from 'react-icons/io5';

const CustomZoomControl = () => {
  // Get the map instance from react-leaflet
  const map = useMap();

  // Function to handle zooming in on the map
  const handleZoomIn = () => {
    map.zoomIn();
  };

  // Function to handle zooming out on the map
  const handleZoomOut = () => {
    map.zoomOut();
  };

  return (
    // Render custom zoom control buttons with respective icons
    <div className="custom-zoom-control">
      {/* // Button to zoom in */}
      <button className="zoom-button" onClick={handleZoomIn} aria-label="Zoom in">
        <IoAdd />
      </button>
      {/* // Button to zoom out */}
      <button className="zoom-button" onClick={handleZoomOut} aria-label="Zoom out">
        <IoRemove />
      </button>
    </div>
  );
};

export default CustomZoomControl;
