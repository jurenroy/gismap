import React from "react";
import { useMap } from "react-leaflet";

const CustomZoomControl = () => {
  const map = useMap();

  const zoomIn = () => {
    map.setZoom(map.getZoom() + 1);
  };

  const zoomOut = () => {
    map.setZoom(map.getZoom() - 1);
  };

  return (
    <div className="custom-zoom-control">
      <button onClick={zoomIn} className="zoom-button">
        +
      </button>
      <button onClick={zoomOut} className="zoom-button">
        -
      </button>
    </div>
  );
};

export default CustomZoomControl;