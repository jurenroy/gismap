/**
 * UserHomePage Component
 * 
 * Main component that renders the GIS map interface with all its controls and tools.
 * The map is centered on coordinates [8.48222, 124.64722] with a default zoom level of 13.
 * 
 * Features:
 * - Interactive map with custom zoom controls
 * - Search functionality
 * - Layer switching (Terrain, Satellite, Streets, Hybrid)
 * - Shape file upload capability
 * - Drawing tools for creating points, lines, polygons, rectangles, and circles
 * - Hamburger menu for tool selection
 */

import React from "react";
import "../../assets/styles.css"
import CustomZoomControl from "../../components/CustomZoomControl";
import MapSearch from "../../components/MapSearch";
import HamburgerMenu from "../../components/HamburgerMenu";
import CustomLayerControl from "../../components/CustomLayerControl";
import ShpUploadButton from "../../components/ShpUploadButton";
import DrawingTools from "../../components/DrawingTools";
import { DrawingProvider } from "../../context/DrawingContext";
import {
  MapContainer
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Custom Marker Icon configuration for map markers
const customIcon = new L.Icon({
  iconUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.7.1/dist/images/marker-icon.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const UserHomePage = () => {
  return (
    <DrawingProvider>
      {/* Main container with full viewport height and width */}
      <div style={{ height: "100vh", width: "100%", position: "relative" }}>
        <MapContainer
          center={[8.48222, 124.64722]} // Centers the map on specified coordinates
          zoom={13}
          maxZoom={22}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false} // Disabled default zoom control to use custom control
        >
          {/* Map Controls */}
          <CustomZoomControl /> {/* Custom zoom in/out buttons */}
          <MapSearch /> {/* Search functionality */}
          <CustomLayerControl /> {/* Layer switching control (Hybrid is default) */}
          <ShpUploadButton /> {/* Shape file upload functionality */}
          <DrawingTools /> {/* Drawing tools for shapes */}
        </MapContainer>
        {/* Hamburger menu for tool selection */}
        <HamburgerMenu />
      </div>
    </DrawingProvider>
  );
};

export default UserHomePage;