import React, { useState, useEffect } from "react";
import { FaCheck, FaSpinner } from "react-icons/fa";
import api from "../api";

const PolygonSubmitButton = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [polygonCompleted, setPolygonCompleted] = useState(false);
  const [actualCoordinates, setActualCoordinates] = useState(null);

  useEffect(() => {
    // Function to check if a polygon has been drawn or a geo file has been uploaded
    const checkPolygonStatus = () => {
      // Check if a geo file has been uploaded
      const geoFileUploaded = localStorage.getItem("geo_file_uploaded") === "true";
      
      // Check if there are any drawn items on the map
      let hasDrawings = false;
      
      // Access the drawnItemsLayerGroup from the window object
      if (window.drawnItemsLayerGroup) {
        window.drawnItemsLayerGroup.eachLayer((layer) => {
          if (layer.feature && 
              (layer.feature.properties.type === "Polygon" || 
               layer.feature.properties.type === "Rectangle")) {
            hasDrawings = true;
            
            // If we find a polygon, also store its properties for submission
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
              
              setActualCoordinates(coordinates);
            }
          }
        });
      }
      
      // Set polygonCompleted based on either drawn flag or uploaded flag
      setPolygonCompleted(hasDrawings || geoFileUploaded);
    };
    
    // Check initially
    checkPolygonStatus();
    
    // Set up event listener for geo file upload completion
    const handleGeoFileUploaded = () => {
      console.log("Geo file upload detected in PolygonSubmitButton");
      localStorage.setItem("geo_file_uploaded", "true");
      setPolygonCompleted(true);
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
    // Retrieve stored polygon attributes
    const shapeArea = localStorage.getItem("shape_area");
    const shapeLength = localStorage.getItem("shape_length");
    const latitude = localStorage.getItem("latitude");
    const longitude = localStorage.getItem("longitude");

    if (!polygonCompleted || !shapeArea || !shapeLength || !latitude || !longitude) {
      setError("Please draw at least one polygon or upload a geo file before proceeding.");
      setTimeout(() => setError(null), 5000);
      return;
    }

    setIsProcessing(true);

    try {
      // Get the current transaction ID and request form ID
      const transactionId = sessionStorage.getItem("transaction_id");
      const requestFormId = localStorage.getItem("request_form_id");
      
      if (!requestFormId) {
        console.error("Request form ID not found in localStorage");
        setError("Missing request form ID. Please try again or contact support.");
        setIsProcessing(false);
        return;
      }

      // Use actual coordinates from the drawn polygon if available
      const coordinates = actualCoordinates || [
        [parseFloat(longitude), parseFloat(latitude)],
        [parseFloat(longitude) + 0.001, parseFloat(latitude)],
        [parseFloat(longitude) + 0.001, parseFloat(latitude) + 0.001],
        [parseFloat(longitude), parseFloat(latitude) + 0.001],
        [parseFloat(longitude), parseFloat(latitude)],
      ];

      console.log("Submitting polygon with coordinates:", coordinates);

      // Create the GeoJSON geometry
      const geometryData = {
        type: "Polygon",
        coordinates: [coordinates]
      };

      // Convert to WKT format for Django GeoDjango
      const geometryWKT = `POLYGON((${coordinates.map(coord => `${coord[0]} ${coord[1]}`).join(', ')}))`;
      
      // Create the data object with the correct field names
      const polygonData = {
        geometry: geometryWKT,
        shape_area: parseFloat(shapeArea),
        shape_length: parseFloat(shapeLength),
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        transaction_id: transactionId || null
      };

      console.log("Sending polygon data:", polygonData);
      
      // Make the API request to save the polygon
      const response = await api.post(
        `/api/v1/request-forms/${requestFormId}/polygons/`,
        polygonData
      );

      console.log("API response:", response);

      if (response.status === 201 || response.status === 200) {
        // Successfully created the polygon
        console.log("Polygon saved successfully");
        
        // Navigate back to user homepage
        setTimeout(() => {
          window.location.href = "/user/homepage";
        }, 1500);
      } else {
        setError("Error saving polygon. Please try again.");
      }
    } catch (err) {
      console.error("Error submitting polygon:", err);
      setError(`Error processing your request: ${err.message || "Unknown error"}. Please try again.`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="absolute bottom-[130px] left-5 z-[1000]">
      {error && (
        <div className="mt-2 bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded w-64">
          {error}
        </div>
      )}

      <button
        onClick={handleDoneClick}
        disabled={isProcessing || !polygonCompleted}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg shadow-md transition-colors ${
          polygonCompleted
            ? "bg-green-600 text-white hover:bg-green-700 cursor-pointer"
            : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`}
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
    </div>
  );
};

export default PolygonSubmitButton;
