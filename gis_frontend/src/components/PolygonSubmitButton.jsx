import React, { useState, useEffect, useRef } from "react";
import { FaCheck, FaSpinner } from "react-icons/fa";
import api from "../api";
import { ACCESS_TOKEN } from "../constants";
import { useNavigate } from "react-router-dom";

const PolygonSubmitButton = ({
  mapRef,
  editableLayers,
  onPolygonSubmit,
  onClose
}) => {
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

  // Function to validate polygon completion
  const validatePolygonCompletion = () => {
    // Check if we have the required data in localStorage
    const hasCoordinates = localStorage.getItem("coordinates") !== null;
    const hasLatitude = localStorage.getItem("latitude") !== null;
    const hasLongitude = localStorage.getItem("longitude") !== null;
    
    // Check for drawn polygons array (new format)
    const drawnPolygonsStr = localStorage.getItem("drawn_polygons");
    let hasDrawnPolygons = false;
    
    if (drawnPolygonsStr) {
      try {
        const drawnPolygons = JSON.parse(drawnPolygonsStr);
        hasDrawnPolygons = drawnPolygons && Array.isArray(drawnPolygons) && drawnPolygons.length > 0;
        console.log(`Found ${drawnPolygons.length} drawn polygons in localStorage`);
      } catch (e) {
        console.error("Error parsing drawn polygons:", e);
      }
    }
    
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
    
    // If we have access to the map and drawn items, check for layers
    if (mapRef && mapRef.current && window.drawnItems) {
      layerCount = window.drawnItems.getLayers().length;
      hasDrawings = layerCount > 0;
      console.log(`Found ${layerCount} layers on the map`);
    }
    
    // Check if polygon is completed in the popup
    const popupPolygonCompleted = localStorage.getItem("popup_polygon_completed") === "true";
    
    // Final validation - either we have a valid file uploaded or a valid drawn shape
    const hasValidDrawnShape = (hasDrawings || popupPolygonCompleted || hasDrawnPolygons) && 
                              hasLatitude && hasLongitude;
    
    // Final validation result
    const isValid = hasValidFileUploaded || hasValidDrawnShape;
    
    console.log("Shape validation:", {
      hasCoordinates,
      hasLatitude,
      hasLongitude,
      hasDrawnPolygons,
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
    console.log("=== POLYGON SUBMIT BUTTON CLICKED ===");
    
    // Get the coordinates from localStorage
    const storedCoordinatesStr = localStorage.getItem("coordinates");
    console.log("Stored coordinates string:", storedCoordinatesStr ? "Found" : "Not found");
    
    if (!storedCoordinatesStr) {
      console.error("No coordinates found in localStorage");
      setError("No polygon coordinates found. Please draw a polygon first.");
      return;
    }
    
    // Parse the coordinates
    let storedCoordinates;
    try {
      storedCoordinates = JSON.parse(storedCoordinatesStr);
      console.log("Parsed coordinates successfully:", storedCoordinates);
    } catch (e) {
      console.error("Error parsing coordinates:", e);
      setError("Error parsing polygon coordinates. Please try again.");
      return;
    }
    
    // Validate the coordinates
    if (!storedCoordinates || !Array.isArray(storedCoordinates) || storedCoordinates.length < 3) {
      console.error("Invalid coordinates:", storedCoordinates);
      setError("Invalid polygon. Please draw a valid polygon with at least 3 points.");
      return;
    }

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
          navigate("/user/homepage");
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
      if (!validatePolygonCompletion()) {
        setError("Please draw a shape or upload a geo file before proceeding.");
        return;
      }
      
      console.log("Submitting polygon data...");
      
      // Get the coordinates from the drawn polygon
      const storedCoordinates = getPolygonCoordinates();
      
      if (!storedCoordinates || storedCoordinates.length === 0) {
        console.error("No coordinates found for polygon");
        setError("No coordinates found for polygon. Please try again.");
        return;
      }
      
      console.log(`Polygon has ${storedCoordinates.length} coordinates`);
      
      // Convert coordinates to WKT format
      // Ensure the polygon is closed by checking if first and last points are the same
      let geometryWKT;
      if (storedCoordinates.length > 0) {
        const firstPoint = storedCoordinates[0];
        const lastPoint = storedCoordinates[storedCoordinates.length - 1];
        
        if (firstPoint[0] !== lastPoint[0] || firstPoint[1] !== lastPoint[1]) {
          // If the first and last points are not the same, add the first point to close the polygon
          const closedCoordinates = [...storedCoordinates, firstPoint];
          geometryWKT = `POLYGON((${closedCoordinates.map(coord => `${coord[0]} ${coord[1]}`).join(", ")}))`;
          console.log("Closed polygon by adding first point to the end");
        } else {
          geometryWKT = `POLYGON((${storedCoordinates.map(coord => `${coord[0]} ${coord[1]}`).join(", ")}))`;
        }
      } else {
        geometryWKT = `POLYGON((${storedCoordinates.map(coord => `${coord[0]} ${coord[1]}`).join(", ")}))`;
      }
      console.log("Polygon WKT:", geometryWKT);
      
      // Calculate shape metrics
      const { area, length, centroid } = calculateShapeMetrics(storedCoordinates);
      console.log("Shape metrics:", { area, length, centroid });
      
      // Format the metrics with proper units and precision for display
      const formattedArea = area.toFixed(2) + " sq. meters";
      const formattedLength = length.toFixed(2) + " meters";
      const formattedLatitude = centroid[1].toFixed(6);
      const formattedLongitude = centroid[0].toFixed(6);
      
      // Create a new polygon object with numeric values for backend
      const newPolygon = {
        geometry: geometryWKT,
        shape_area: area,
        shape_length: length,
        latitude: parseFloat(formattedLatitude),
        longitude: parseFloat(formattedLongitude),
        // Add formatted values for display
        formatted_area: formattedArea,
        formatted_length: formattedLength
      };
      
      console.log("Created new polygon object:", newPolygon);
      
      // Get existing polygons from localStorage
      let drawnPolygons = [];
      const existingPolygonsStr = localStorage.getItem("drawn_polygons");
      
      if (existingPolygonsStr) {
        try {
          drawnPolygons = JSON.parse(existingPolygonsStr);
          console.log(`Found ${drawnPolygons.length} existing polygons in localStorage`);
        } catch (e) {
          console.error("Error parsing existing polygons:", e);
          drawnPolygons = [];
        }
      }
      
      // If we don't have any drawn polygons yet, add the new one
      if (drawnPolygons.length === 0) {
        drawnPolygons.push(newPolygon);
        console.log("Added new polygon to empty array");
      }
      
      console.log(`Total polygons: ${drawnPolygons.length}`);
      
      // Store the updated array back to localStorage
      const drawnPolygonsJson = JSON.stringify(drawnPolygons);
      localStorage.setItem("drawn_polygons", drawnPolygonsJson);
      console.log("Stored drawn_polygons in localStorage:", drawnPolygonsJson);
      
      // Also store in individual localStorage items for backward compatibility
      localStorage.setItem("polygon_geometry", geometryWKT);
      localStorage.setItem("polygon_ready", "true");
      localStorage.setItem("shape_area", area.toString());
      localStorage.setItem("shape_length", length.toString());
      localStorage.setItem("latitude", formattedLatitude);
      localStorage.setItem("longitude", formattedLongitude);
      // Store formatted values for display
      localStorage.setItem("formatted_area", formattedArea);
      localStorage.setItem("formatted_length", formattedLength);
      
      console.log("Polygon data saved to localStorage");
      console.log("polygon_ready:", localStorage.getItem("polygon_ready"));
      console.log("drawn_polygons:", localStorage.getItem("drawn_polygons"));
      
      // Verify the data is correctly stored
      try {
        const storedPolygons = JSON.parse(localStorage.getItem("drawn_polygons"));
        console.log("Verification - Stored polygons:", storedPolygons);
      } catch (e) {
        console.error("Verification failed - Error parsing stored polygons:", e);
      }
      
      // Clear the map for a new polygon if map and drawnItems are available
      try {
        if (window.map && window.drawnItems) {
          window.drawnItems.clearLayers();
          console.log("Map cleared for new polygon");
        } else {
          console.log("Map or drawnItems not available, skipping map clear");
        }
      } catch (e) {
        console.warn("Error clearing map layers:", e);
      }
      
      // Notify parent component
      if (onPolygonSubmit) {
        console.log("Calling onPolygonSubmit callback");
        onPolygonSubmit(drawnPolygons);
      }
      
      // Close the map
      if (onClose) {
        console.log("Calling onClose callback");
        onClose();
      }
      
      // Show success message
      setSuccess(`Polygon added successfully! You can draw another polygon or continue with submission.`);
      setTimeout(() => setSuccess(""), 5000);
      
      // Navigate back to the dashboard
      setTimeout(() => {
        navigate("/user/homepage");
      }, 1000);
      
      return drawnPolygons;
    } catch (error) {
      console.error("Error in submitPolygonData:", error);
      setError(`Error submitting polygon data: ${error.message}`);
    }
  };

  const navigate = useNavigate();

  const getPolygonCoordinates = () => {
    const storedCoordinatesStr = localStorage.getItem("coordinates");
    return storedCoordinatesStr ? JSON.parse(storedCoordinatesStr) : null;
  };

  const calculateShapeMetrics = (coordinates) => {
    // Calculate area and length for polygon
    const area = calculatePolygonArea(coordinates);
    const length = calculatePolygonLength(coordinates);
    const centroid = calculatePolygonCentroid(coordinates);
    
    return { area, length, centroid };
  };

  const calculatePolygonArea = (coordinates) => {
    // Calculate area using the Shoelace formula
    let area = 0;
    for (let i = 0; i < coordinates.length; i++) {
      const j = (i + 1) % coordinates.length;
      area += coordinates[i][0] * coordinates[j][1];
      area -= coordinates[j][0] * coordinates[i][1];
    }
    area = Math.abs(area) / 2;
    return area;
  };

  const calculatePolygonLength = (coordinates) => {
    // Calculate length by summing up the distances between consecutive points
    let length = 0;
    for (let i = 0; i < coordinates.length; i++) {
      const j = (i + 1) % coordinates.length;
      const dx = coordinates[j][0] - coordinates[i][0];
      const dy = coordinates[j][1] - coordinates[i][1];
      length += Math.sqrt(dx * dx + dy * dy);
    }
    return length;
  };

  const calculatePolygonCentroid = (coordinates) => {
    // Calculate centroid using the average of all points
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < coordinates.length; i++) {
      sumX += coordinates[i][0];
      sumY += coordinates[i][1];
    }
    const centroidX = sumX / coordinates.length;
    const centroidY = sumY / coordinates.length;
    return [centroidX, centroidY];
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
