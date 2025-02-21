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
// This icon is used to display markers on the map
const customIcon = new L.Icon({
  iconUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.7.1/dist/images/marker-icon.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

// UserHomePage component function
// This function returns the JSX elements that make up the UserHomePage component
const UserHomePage = () => {
  return (
    // DrawingProvider component
    // This component provides the drawing context to its child components
    <DrawingProvider>
      {/* Main container with full viewport height and width */}
      {/* This div element serves as the main container for the map and its controls */}
      <div style={{ height: "100vh", width: "100%", position: "relative" }}>
        {/* MapContainer component
        This component renders the map and its controls */}
        <MapContainer
          // Centers the map on specified coordinates
          center={[8.48222, 124.64722]} 
          // Sets the default zoom level to 13
          zoom={13}
          // Sets the maximum zoom level to 22
          maxZoom={22}
          // Styles the map container to take up the full height and width of its parent
          style={{ height: "100%", width: "100%" }}
          // Disables the default zoom control to use a custom control
          zoomControl={false} 
        >
          {/* Map Controls */}
          {/* // CustomZoomControl component
          // This component provides custom zoom in/out buttons */}
          <CustomZoomControl /> 
          {/* // MapSearch component
          // This component provides search functionality */}
          <MapSearch /> 
          {/* // CustomLayerControl component
          // This component provides layer switching control (Hybrid is default) */}
          <CustomLayerControl /> 
          {/* // ShpUploadButton component
          // This component provides shape file upload functionality */}
          <ShpUploadButton /> 
          {/* // DrawingTools component
          // This component provides drawing tools for shapes */}
          <DrawingTools /> 
        </MapContainer>
        {/* // HamburgerMenu component
        // This component provides a hamburger menu for tool selection */}
        <HamburgerMenu />
      </div>
    </DrawingProvider>
  );
};

// Exports the UserHomePage component as the default export
export default UserHomePage;