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

import React, { useRef, useContext, useEffect, useState } from "react";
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
import { MapContainer, useMap, TileLayer } from "react-leaflet";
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
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  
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
    console.log("=== POLYGON SUBMISSION HANDLER STARTED ===");
    console.log("Polygons submitted:", polygons);
    
    // Ensure the polygons are saved to localStorage
    if (polygons && polygons.length > 0) {
      console.log(`Found ${polygons.length} polygons to save to localStorage`);
      
      // Save the drawn polygons to localStorage
      const polygonsJson = JSON.stringify(polygons);
      localStorage.setItem("drawn_polygons", polygonsJson);
      localStorage.setItem("polygon_ready", "true");
      
      console.log("Saved drawn_polygons to localStorage:", polygonsJson);
      console.log("Set polygon_ready to true");
      
      // For backward compatibility, also save the first polygon's data
      const firstPolygon = polygons[0];
      if (firstPolygon) {
        console.log("Saving first polygon data for backward compatibility:", firstPolygon);
        
        localStorage.setItem("polygon_geometry", firstPolygon.geometry);
        localStorage.setItem("shape_area", firstPolygon.shape_area.toString());
        localStorage.setItem("shape_length", firstPolygon.shape_length.toString());
        localStorage.setItem("latitude", firstPolygon.latitude.toString());
        localStorage.setItem("longitude", firstPolygon.longitude.toString());
        
        console.log("Saved numeric values to localStorage");
        
        // Also save formatted values if available
        if (firstPolygon.formatted_area) {
          localStorage.setItem("formatted_area", firstPolygon.formatted_area);
          console.log("Saved formatted_area:", firstPolygon.formatted_area);
        }
        if (firstPolygon.formatted_length) {
          localStorage.setItem("formatted_length", firstPolygon.formatted_length);
          console.log("Saved formatted_length:", firstPolygon.formatted_length);
        }
      }
      
      // Dispatch a custom event to notify other components that polygons have been updated
      const event = new CustomEvent('polygonsUpdated', { 
        detail: { count: polygons.length } 
      });
      document.dispatchEvent(event);
      console.log("Dispatched polygonsUpdated event with count:", polygons.length);
    } else {
      console.warn("No polygons to save to localStorage");
    }
    
    // Verify localStorage after saving
    console.log("Verifying localStorage after saving:");
    console.log("polygon_ready:", localStorage.getItem("polygon_ready"));
    console.log("drawn_polygons:", localStorage.getItem("drawn_polygons"));
    console.log("polygon_geometry:", localStorage.getItem("polygon_geometry"));
    console.log("shape_area:", localStorage.getItem("shape_area"));
    console.log("shape_length:", localStorage.getItem("shape_length"));
    
    // Try to parse the drawn_polygons to verify it's valid JSON
    try {
      const parsedPolygons = JSON.parse(localStorage.getItem("drawn_polygons"));
      console.log("Successfully parsed drawn_polygons:", parsedPolygons);
    } catch (e) {
      console.error("Error parsing drawn_polygons:", e);
    }
    
    // Show success message before closing
    setShowSuccessMessage(true);
    // Set a timeout to close the map after showing the message
    setTimeout(() => {
      setIsClosing(true);
      // Actually close the map after the fade animation
      setTimeout(() => {
        window.close();
        // As a fallback, navigate if window.close() doesn't work
        navigate("/user/homepage");
      }, 1000);
    }, 2000);
  };
  
  // Handle map close
  const handleClose = () => {
    // Just set the closing state to trigger the fade out animation
    setIsClosing(true);
    // Actually close after animation
    setTimeout(() => {
      window.close();
      // As a fallback, navigate if window.close() doesn't work
      navigate("/user/homepage");
    }, 1000);
  };
  
  // Effect to handle polygon submission success
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e && e.key === "polygon_submission_success" && e.newValue === "true") {
        console.log("Polygon submission success detected");
        setShowSuccessMessage(true);
        
        // Clear the success flag after a delay
        setTimeout(() => {
          localStorage.removeItem("polygon_submission_success");
          setShowSuccessMessage(false);
        }, 5000);
      }
    };
    
    // Check for existing success flag on mount
    if (localStorage.getItem("polygon_submission_success") === "true") {
      console.log("Polygon submission success flag found on mount");
      setShowSuccessMessage(true);
      
      // Clear the success flag after a delay
      setTimeout(() => {
        localStorage.removeItem("polygon_submission_success");
        setShowSuccessMessage(false);
      }, 5000);
    }
    
    // Add event listener for storage changes
    window.addEventListener("storage", handleStorageChange);
    
    // Also listen for the custom storage event
    window.addEventListener("storageUpdated", () => {
      if (localStorage.getItem("polygon_submission_success") === "true") {
        handleStorageChange({ 
          key: "polygon_submission_success", 
          newValue: "true" 
        });
      }
    });
    
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("storageUpdated", () => {});
    };
  }, []);
  
  return (
    // DrawingProvider component
    // This component provides the drawing context to its child components
    <DrawingProvider>
      {/* Success message overlay */}
      {showSuccessMessage && (
        <div className="fixed inset-0 flex items-center justify-center z-[9999] bg-black bg-opacity-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md text-center">
            <div className="text-green-600 text-5xl mb-4">✓</div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Success!</h2>
            <p className="text-gray-600 mb-4">Your polygon has been successfully created.</p>
            <p className="text-sm text-gray-500">The map will close automatically...</p>
          </div>
        </div>
      )}
      
      {/* Main container with full viewport height and width */}
      {/* This div element serves as the main container for the map and its controls */}
      <div 
        style={{ height: "100vh", width: "100%" }}
        className={`transition-opacity duration-1000 ${isClosing ? 'opacity-0' : 'opacity-100'}`}
      >
        {/* MapContainer component
        This component renders the map and its controls */}
        <MapContainer
          // Centers the map on a more global view
          center={[20, 122]}
          // Sets a lower zoom for global view
          zoom={5}
          // Sets the maximum zoom level to 22
          maxZoom={22}
          // Sets minimum zoom for globe view
          minZoom={2}
          // Styles the map container to take up the full height and width of its parent
          style={{ height: "100%", width: "100%" }}
          // Disables the default zoom control to use a custom control
          zoomControl={false}
        >
          {/* Map initializer component */}
          <MapInitializer />
          
          {/* Base Globe Layer */}
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          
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
          {/* <LayersControl /> */}
        </MapContainer>
      </div>
    </DrawingProvider>
  );
};

// Exports the UserHomePage component as the default export
export default UserMapPage;
