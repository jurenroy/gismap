import React, { useState, useEffect, useRef } from "react";
import { FaCheck, FaSpinner } from "react-icons/fa";
import api from "../api";
import { ACCESS_TOKEN } from "../constants";

const PolygonSubmitButton = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [polygonCompleted, setPolygonCompleted] = useState(false);
  const [actualCoordinates, setActualCoordinates] = useState(null);
  const [fileUploaded, setFileUploaded] = useState(false);
  const [success, setSuccess] = useState(null);
  // Keep track of initialization
  const isInitialized = useRef(false);
  
  // Clear any stale data on component mount
  useEffect(() => {
    if (!isInitialized.current) {
      console.log("PolygonSubmitButton: Initializing and clearing stale data");
      // Clear any stale data from previous sessions
      localStorage.removeItem("polygonCompleted");
      localStorage.removeItem("geo_file_uploaded");
      localStorage.removeItem("uploaded_file_type");
      isInitialized.current = true;
    }
  }, []);

  // Function to validate if a polygon is actually complete
  const validatePolygonCompletion = () => {
    // Check for required data in localStorage
    const hasCoordinates = localStorage.getItem("coordinates") !== null;
    const hasLatitude = localStorage.getItem("latitude") !== null;
    const hasLongitude = localStorage.getItem("longitude") !== null;
    
    // Check if a geo file has been uploaded (SHP, GeoJSON, KML, etc.)
    const geoFileUploaded = localStorage.getItem("geo_file_uploaded") === "true";
    const fileType = localStorage.getItem("uploaded_file_type");
    const validFileTypes = ["shp", "geojson", "kml", "gpx", "json", "kmz"];
    
    // Validate file upload
    const hasValidFileUploaded = geoFileUploaded && 
      (fileType ? validFileTypes.includes(fileType.toLowerCase()) : false);
    
    // Check for drawn items on the map
    let hasDrawings = false;
    let layerCount = 0;
    
    if (window.drawnItemsLayerGroup) {
      window.drawnItemsLayerGroup.eachLayer((layer) => {
        layerCount++;
        // Accept any type of drawing (Polygon, Rectangle, Polyline, Marker, Circle)
        if (layer.feature) {
          const featureType = layer.feature.properties.type;
          console.log("Found feature type:", featureType);
          
          if (featureType === "Polygon" || 
              featureType === "Rectangle" || 
              featureType === "Polyline" || 
              featureType === "Marker" ||
              featureType === "Circle") {
            hasDrawings = true;
            
            // For markers and polylines, we need to handle coordinates differently
            if (featureType === "Marker") {
              // For markers, we just need the single point
              if (layer.getLatLng) {
                const latlng = layer.getLatLng();
                localStorage.setItem("latitude", latlng.lat.toFixed(6));
                localStorage.setItem("longitude", latlng.lng.toFixed(6));
                localStorage.setItem("geometry_type", "Point");
                
                // Create a single-point coordinate array
                const coordinates = [[latlng.lng, latlng.lat]];
                localStorage.setItem("coordinates", JSON.stringify(coordinates));
              }
            } else if (featureType === "Polyline") {
              // For polylines, we need to capture all points
              if (layer.getLatLngs) {
                const latlngs = layer.getLatLngs();
                
                // Get center point for reference
                let sumLat = 0;
                let sumLng = 0;
                let count = 0;
                
                // Flatten in case it's a multi-polyline
                const flatLatlngs = Array.isArray(latlngs[0]) ? latlngs.flat() : latlngs;
                
                flatLatlngs.forEach(latlng => {
                  sumLat += latlng.lat;
                  sumLng += latlng.lng;
                  count++;
                });
                
                if (count > 0) {
                  localStorage.setItem("latitude", (sumLat / count).toFixed(6));
                  localStorage.setItem("longitude", (sumLng / count).toFixed(6));
                  localStorage.setItem("geometry_type", "LineString");
                  
                  // Create a linestring coordinate array
                  const coordinates = flatLatlngs.map(latlng => [latlng.lng, latlng.lat]);
                  localStorage.setItem("coordinates", JSON.stringify(coordinates));
                }
              }
            }
          }
        }
      });
      console.log(`Found ${layerCount} layers in drawnItemsLayerGroup`);
    }
    
    // Check if a polygon was completed via the createPopupContent function
    const popupPolygonCompleted = localStorage.getItem("polygonCompleted") === "true";
    
    // For a drawn shape to be valid, we need coordinates and location data
    const hasValidDrawnShape = (hasDrawings || popupPolygonCompleted) && 
                              hasLatitude && hasLongitude;
    
    // Final validation result
    const isValid = hasValidFileUploaded || hasValidDrawnShape;
    
    console.log("Shape validation:", {
      hasCoordinates,
      hasLatitude,
      hasLongitude,
      geoFileUploaded,
      fileType,
      hasValidFileUploaded,
      hasDrawings,
      layerCount,
      popupPolygonCompleted,
      hasValidDrawnShape,
      isValid
    });
    
    return isValid;
  };

  useEffect(() => {
    // Function to check if a polygon has been drawn or a geo file has been uploaded
    const checkPolygonStatus = () => {
      // Validate polygon completion
      const isValid = validatePolygonCompletion();
      
      // Update state based on validation result
      setPolygonCompleted(isValid);
      setFileUploaded(localStorage.getItem("geo_file_uploaded") === "true");
      
      // If we have a valid polygon, store its properties for submission
      if (window.drawnItemsLayerGroup) {
        window.drawnItemsLayerGroup.eachLayer((layer) => {
          if (layer.feature) {
            const featureType = layer.feature.properties.type;
            
            // Handle different geometry types
            if (featureType === "Polygon" || featureType === "Rectangle") {
              // For polygons and rectangles
              if (layer.feature.properties.Area) {
                localStorage.setItem("shape_area", layer.feature.properties.Area);
              }
              
              if (layer.feature.properties.Perimeter) {
                localStorage.setItem("shape_length", layer.feature.properties.Perimeter);
              }
              
              // Get center coordinates for the polygon
              const bounds = layer.getBounds();
              const center = bounds.getCenter();
              localStorage.setItem("latitude", center.lat.toFixed(6));
              localStorage.setItem("longitude", center.lng.toFixed(6));
              
              // Store the actual coordinates of the polygon
              if (layer.getLatLngs && layer.getLatLngs()[0]) {
                const latlngs = layer.getLatLngs()[0];
                const coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
                
                // Ensure the polygon is closed (first and last points are the same)
                if (coordinates.length > 0 && 
                    (coordinates[0][0] !== coordinates[coordinates.length - 1][0] || 
                     coordinates[0][1] !== coordinates[coordinates.length - 1][1])) {
                  coordinates.push([coordinates[0][0], coordinates[0][1]]);
                }
                
                localStorage.setItem("coordinates", JSON.stringify(coordinates));
                localStorage.setItem("geometry_type", "Polygon");
                setActualCoordinates(coordinates);
              }
            } else if (featureType === "Marker") {
              // For markers
              if (layer.getLatLng) {
                const latlng = layer.getLatLng();
                localStorage.setItem("latitude", latlng.lat.toFixed(6));
                localStorage.setItem("longitude", latlng.lng.toFixed(6));
                localStorage.setItem("geometry_type", "Point");
                
                // Create a single-point coordinate array
                const coordinates = [[latlng.lng, latlng.lat]];
                localStorage.setItem("coordinates", JSON.stringify(coordinates));
                setActualCoordinates(coordinates);
              }
            } else if (featureType === "Polyline") {
              // For polylines
              if (layer.getLatLngs) {
                const latlngs = layer.getLatLngs();
                
                // Get center point for reference
                let sumLat = 0;
                let sumLng = 0;
                let count = 0;
                
                // Flatten in case it's a multi-polyline
                const flatLatlngs = Array.isArray(latlngs[0]) ? latlngs.flat() : latlngs;
                
                flatLatlngs.forEach(latlng => {
                  sumLat += latlng.lat;
                  sumLng += latlng.lng;
                  count++;
                });
                
                if (count > 0) {
                  localStorage.setItem("latitude", (sumLat / count).toFixed(6));
                  localStorage.setItem("longitude", (sumLng / count).toFixed(6));
                  
                  // Calculate length for polyline
                  if (layer.feature.properties.Length) {
                    localStorage.setItem("shape_length", layer.feature.properties.Length);
                  }
                  
                  localStorage.setItem("geometry_type", "LineString");
                  
                  // Create a linestring coordinate array
                  const coordinates = flatLatlngs.map(latlng => [latlng.lng, latlng.lat]);
                  localStorage.setItem("coordinates", JSON.stringify(coordinates));
                  setActualCoordinates(coordinates);
                }
              }
            } else if (featureType === "Circle") {
              // For circles
              if (layer.getLatLng) {
                const center = layer.getLatLng();
                const radius = layer.getRadius();
                
                localStorage.setItem("latitude", center.lat.toFixed(6));
                localStorage.setItem("longitude", center.lng.toFixed(6));
                
                // Calculate area and perimeter for circle
                const area = Math.PI * radius * radius;
                const perimeter = 2 * Math.PI * radius;
                
                localStorage.setItem("shape_area", area.toFixed(2));
                localStorage.setItem("shape_length", perimeter.toFixed(2));
                localStorage.setItem("geometry_type", "Circle");
                
                // For circles, we'll need to approximate with points
                // This should be handled in validatePolygonCompletion
              }
            }
          }
        });
      }
    };
    
    // Check initially
    checkPolygonStatus();
    
    // Set up event listener for geo file upload completion
    const handleGeoFileUploaded = (event) => {
      console.log("Geo file upload detected in PolygonSubmitButton", event.detail);
      localStorage.setItem("geo_file_uploaded", "true");
      
      // Store the file type if available in the event
      if (event.detail && event.detail.fileType) {
        localStorage.setItem("uploaded_file_type", event.detail.fileType);
      } else if (event.detail && event.detail.file_type) {
        localStorage.setItem("uploaded_file_type", event.detail.file_type);
      } else if (event.detail && event.detail.filename) {
        // Extract file type from filename
        const filename = event.detail.filename;
        const extension = filename.split('.').pop().toLowerCase();
        if (extension) {
          localStorage.setItem("uploaded_file_type", extension);
        }
      }
      
      checkPolygonStatus();
    };
    
    document.addEventListener("geoFileUploaded", handleGeoFileUploaded);
    
    // Check status every second to catch any changes
    const intervalId = setInterval(checkPolygonStatus, 1000);
    
    return () => {
      document.removeEventListener("geoFileUploaded", handleGeoFileUploaded);
      clearInterval(intervalId);
    };
  }, []);

  const handleDoneClick = async () => {
    console.log("Done button clicked");
    
    // Double-check validation before proceeding
    if (!validatePolygonCompletion()) {
      setError("Please draw a shape or upload a geo file (SHP, GeoJSON, KML) before proceeding.");
      setTimeout(() => setError(null), 5000);
      return;
    }

    // Set flag to prevent warning when navigating away
    localStorage.setItem("polygon_submission_completed", "true");

    // Check if we're dealing with an uploaded geo file or drawn polygon
    const isGeoFileUploaded = localStorage.getItem("geo_file_uploaded") === "true";
    
    if (isGeoFileUploaded) {
      // For uploaded geo files, we can navigate directly back to the dashboard
      // The file has already been saved to the database by the GeoUploadButton component
      setIsProcessing(true);
      
      try {
        // Navigate back to user homepage
        setTimeout(() => {
          window.location.href = "/user/homepage";
        }, 1000);
      } catch (err) {
        console.error(err);
        setError("Error processing your request. Please try again.");
      } finally {
        setIsProcessing(false);
      }
      
      return;
    }
    
    // For drawn polygons, continue with the original flow
    await submitPolygonData();
  };

  const submitPolygonData = async () => {
    try {
      // Check if user is authenticated - try both possible token keys
      const token = localStorage.getItem(ACCESS_TOKEN) || localStorage.getItem("access");
      
      if (!token) {
        setError("You must be logged in to submit a polygon. Please log in and try again.");
        return;
      }

      // Get the geometry type from localStorage
      const geometryType = localStorage.getItem("geometry_type") || "Polygon";
      
      // Get coordinates from localStorage
      const storedCoordinatesStr = localStorage.getItem("coordinates");
      const storedCoordinates = storedCoordinatesStr ? JSON.parse(storedCoordinatesStr) : null;
      
      if (!storedCoordinates || storedCoordinates.length === 0) {
        setError("No coordinates found. Please draw a shape on the map first.");
        return;
      }

      // Get other data from localStorage
      const shapeArea = localStorage.getItem("shape_area") || 0;
      const shapeLength = localStorage.getItem("shape_length") || 0;
      const latitude = localStorage.getItem("latitude") || 0;
      const longitude = localStorage.getItem("longitude") || 0;

      // Create WKT geometry string based on geometry type
      let geometryWKT = "";
      
      if (geometryType === "Point") {
        // For markers (points)
        geometryWKT = `POINT(${storedCoordinates[0][0]} ${storedCoordinates[0][1]})`;
      } else if (geometryType === "LineString") {
        // For polylines
        geometryWKT = `LINESTRING(${storedCoordinates
          .map((coord) => `${coord[0]} ${coord[1]}`)
          .join(", ")})`;
      } else {
        // For polygons and circles (both are treated as polygons in PostGIS)
        geometryWKT = `POLYGON((${storedCoordinates
          .map((coord) => `${coord[0]} ${coord[1]}`)
          .join(", ")}))`;
      }
      
      // Store the polygon data in localStorage for later submission
      localStorage.setItem("polygon_geometry", geometryWKT);
      localStorage.setItem("polygon_ready", "true");
      
      // Broadcast a message to other tabs that polygon data is ready
      // This helps with cross-tab communication
      try {
        // Create a BroadcastChannel for cross-tab communication
        const bc = new BroadcastChannel('polygon_data_channel');
        bc.postMessage({
          type: 'polygon_ready',
          data: {
            polygon_geometry: geometryWKT,
            polygon_ready: true
          }
        });
        // Close the channel after sending
        setTimeout(() => bc.close(), 500);
      } catch (e) {
        console.log("BroadcastChannel not supported, falling back to localStorage only");
      }
      
      // Debug logging
      console.log("Polygon data saved to localStorage:");
      console.log("polygon_geometry:", geometryWKT);
      console.log("polygon_ready:", localStorage.getItem("polygon_ready"));
      console.log("coordinates:", storedCoordinatesStr);
      
      // Show success message
      setSuccess("Polygon prepared successfully! Returning to the form...");
      
      // Close this tab and return to the original page after a short delay
      setTimeout(() => {
        window.close();
      }, 1500);
      
    } catch (err) {
      console.error("Error preparing polygon:", err);
      
      // Extract and display the specific error message from the backend
      let errorMessage = "Error preparing polygon. Please try again.";
      if (err.response && err.response.data) {
        if (err.response.data.error) {
          errorMessage = err.response.data.error;
        } else if (err.response.data.detail) {
          errorMessage = err.response.data.detail;
        } else if (typeof err.response.data === 'string') {
          errorMessage = err.response.data;
        }
      }
      
      setError(errorMessage);
    }
  };

  return (
    <div className="absolute bottom-[130px] left-5 z-[1000]">
      <button
        onClick={(e) => {
          // Add extra validation right at click time
          console.log("Button clicked, validating again...");
          const isValid = validatePolygonCompletion();
          console.log("Final validation result:", isValid);
          
          if (!isValid) {
            e.preventDefault();
            setError("Validation failed: Please draw a polygon or upload a valid file first.");
            setTimeout(() => setError(null), 5000);
            return;
          }
          
          handleDoneClick();
        }}
        disabled={!polygonCompleted || isProcessing}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg shadow-md transition-colors ${
          polygonCompleted && !isProcessing
            ? "bg-green-600 text-white hover:bg-green-700 cursor-pointer"
            : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`}
        title={!polygonCompleted ? "Please draw a polygon or upload a geo file (SHP, GeoJSON, KML) first" : "Submit your polygon"}
      >
        {isProcessing ? (
          <>
            <FaSpinner className="animate-spin text-lg" /> Processing...
          </>
        ) : (
          <>
            <FaCheck className="text-lg" /> Done
          </>
        )}
      </button>
      {!polygonCompleted && !error && !success && (
        <div className="mt-2 bg-yellow-100 border border-yellow-400 text-yellow-700 px-3 py-2 rounded w-64 text-sm">
          Draw a polygon or upload a geo file (SHP, GeoJSON, KML) to enable submission
        </div>
      )}
      {error && (
        <div className="mt-2 bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded w-64">
          {error}
        </div>
      )}
      {success && (
        <div className="mt-2 bg-green-100 border border-green-400 text-green-700 px-3 py-2 rounded w-64">
          {success}
        </div>
      )}
    </div>
  );
};

export default PolygonSubmitButton;
