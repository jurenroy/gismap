import React from 'react';
import { useMap } from 'react-leaflet';
import { IoAdd, IoRemove } from 'react-icons/io5';

const CustomZoomControl = () => {
  const map = useMap();

  const handleZoomIn = () => {
    map.zoomIn();
  };

  const handleZoomOut = () => {
    map.zoomOut();
  };

  return (
    <div className="custom-zoom-control">
      <button className="zoom-button" onClick={handleZoomIn} aria-label="Zoom in">
        <IoAdd />
      </button>
      <button className="zoom-button" onClick={handleZoomOut} aria-label="Zoom out">
        <IoRemove />
      </button>
    </div>
  );
};

export default CustomZoomControl;
