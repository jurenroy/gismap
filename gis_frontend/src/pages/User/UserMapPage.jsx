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
 * - Shapefile submission to PostGIS database
 */

import React, { useRef, useContext, useEffect } from "react";
import "../../assets/styles.css";
import CustomZoomControl from "../../components/CustomZoomControl";
import MapSearch from "../../components/MapSearch";
import CloseMap from "../../components/CloseMap";
import CustomLayerControl from "../../components/CustomLayerControl";
import GeoUploadButton from "../../components/GeoUploadButton";
import DrawingTools  from "../../components/DrawingTools";
import LayersControl from "../../components/LayersControl";
import PolygonSubmitButton from "../../components/PolygonSubmitButton";
import { DrawingProvider } from "../../context/DrawingContext";
import DrawingContext from "../../context/DrawingContext";
import { MapContainer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { FaArrowLeft } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

// Custom Marker Icon configuration for map markers
// This icon is used to display markers on the map
const customIcon = new L.Icon({
  iconUrl:
    "https://cdn.jsdelivr.net/npm/leaflet@1.7.1/dist/images/marker-icon.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

// UserMapPage component function
// This function returns the JSX elements that make up the UserMapPage component
const UserMapPage = () => {
  const navigate = useNavigate();
  const mapRef = useRef(null);
  const editableLayersRef = useRef(null);
  
  // Function to handle map initialization
  const MapInitializer = () => {
    const map = useMap();
    const { setMap, setEditableLayers } = useContext(DrawingContext);
    
    useEffect(() => {
      if (map) {
        // Store the map reference
        mapRef.current = map;
        setMap(map);
        
        // Create editable layers group
        const editableLayers = new L.FeatureGroup();
        map.addLayer(editableLayers);
        editableLayersRef.current = editableLayers;
        setEditableLayers(editableLayers);
        
        // Make L available globally for components that need it
        window.L = L;
      }
    }, [map, setMap, setEditableLayers]);
    
    return null;
  };
  
  // Handle polygon submission completion
  const handlePolygonSubmit = (polygons) => {
    console.log("Polygons submitted:", polygons);
  };
  
  // Handle map close
  const handleClose = () => {
    navigate("/user/dashboard");
  };
  
  return (
    // DrawingProvider component
    // This component provides the drawing context to its child components
    <DrawingProvider>
      {/* Main container with full viewport height and width */}
      {/* This div element serves as the main container for the map and its controls */}
      <div style={{ height: "100vh", width: "100%" }}>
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
          {/* Map initializer component */}
          <MapInitializer />
          
          {/* Map Controls */}
          <CustomZoomControl />
          <MapSearch />
          <CloseMap />
          <CustomLayerControl />
          <PolygonSubmitButton 
            mapRef={mapRef} 
            editableLayers={editableLayersRef} 
            onPolygonSubmit={handlePolygonSubmit}
            onClose={handleClose}
          />
          <GeoUploadButton />
          <DrawingTools />
          <LayersControl />
        </MapContainer>
      </div>
    </DrawingProvider>
  );
};

// Exports the UserHomePage component as the default export
export default UserMapPage;
