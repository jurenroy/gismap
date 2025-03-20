import React, { useState, useEffect, useRef } from "react";
import { FaCheck, FaSpinner } from "react-icons/fa";
import axios from 'axios';
import { ACCESS_TOKEN } from "../constants";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const PolygonSubmitButton = ({
  mapRef,
  editableLayers,
  onPolygonSubmit,
  onClose
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  useEffect(() => {
    console.log("Component mounted");
    return () => {
      console.log("Component will unmount");
    };
  }, []);

  const handleDoneClick = async () => {
    console.log("Done button clicked");
    
    try {
      setIsSubmitting(true);
      setError(null);
      
      // Get all drawn items from the map
      await submitPolygonData();
      
      // If we have an onPolygonSubmit callback, call it
      if (onPolygonSubmit) {
        const drawnPolygons = JSON.parse(localStorage.getItem("drawn_polygons") || "[]");
        onPolygonSubmit(drawnPolygons);
      }
      
      // If we have an onClose callback, call it after a delay to allow time for the success message to be seen
      setTimeout(() => {
        if (onClose) {
          onClose();
        }
      }, 2000);
      
    } catch (error) {
      console.error("Error in handleDoneClick:", error);
      setError(`Error: ${error.message || "Unknown error occurred"}`);
    } finally {
      setIsSubmitting(false);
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
    const polygonCompleted = localStorage.getItem("polygonCompleted") === "true";
    
    // Get the geometry type from localStorage
    const geometryType = localStorage.getItem("geometry_type");
    console.log("Geometry type from localStorage:", geometryType);
    
    // Final validation - either we have a valid file uploaded or a valid drawn shape
    const hasValidDrawnShape = (hasDrawings || popupPolygonCompleted || hasDrawnPolygons || polygonCompleted) && 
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
      polygonCompleted,
      geometryType,
      hasValidDrawnShape,
      isValid
    });
    
    return isValid;
  };

  const getShapeCountText = () => {
    const polygonCount = parseInt(localStorage.getItem("polygon_count") || "0", 10);
    const lineCount = parseInt(localStorage.getItem("line_count") || "0", 10);
    const pointCount = parseInt(localStorage.getItem("point_count") || "0", 10);
    const totalShapes = parseInt(localStorage.getItem("total_shapes") || "0", 10);
    
    // Calculate total count
    const totalCount = totalShapes > 0 ? totalShapes : 
                      window.drawnItemsLayerGroup ? window.drawnItemsLayerGroup.getLayers().length : 0;
    
    if (totalCount === 0) return "No shapes drawn";
    
    // Generate shape type text
    let result = `${totalCount} shape${totalCount !== 1 ? 's' : ''} ready for submission`;
    
    if (polygonCount > 0 || lineCount > 0 || pointCount > 0) {
      const types = [];
      if (polygonCount > 0) types.push(`${polygonCount} polygon${polygonCount !== 1 ? 's' : ''}`);
      if (lineCount > 0) types.push(`${lineCount} line${lineCount !== 1 ? 's' : ''}`);
      if (pointCount > 0) types.push(`${pointCount} point${pointCount !== 1 ? 's' : ''}`);
      
      if (types.length > 0) {
        result += ` (${types.join(', ')})`;
      }
    }
    
    return result;
  };

  // Main useEffect for polygon status checking
  useEffect(() => {
    // Define the interval ID
    let intervalId = null;
    
    // Function to check polygon status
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
                
                // Ensure polygon is closed
                if (coordinates.length > 0 && 
                    (coordinates[0][0] !== coordinates[coordinates.length - 1][0] || 
                     coordinates[0][1] !== coordinates[coordinates.length - 1][1])) {
                  coordinates.push([...coordinates[0]]);
                }
                
                localStorage.setItem("coordinates", JSON.stringify(coordinates));
                localStorage.setItem("geometry_type", "Polygon");
                setActualCoordinates(coordinates);
              }
            } else if (featureType === "Marker" || featureType === "Point") {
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
            } else if (featureType === "Polyline" || featureType === "Line") {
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
                  if (layer.feature.properties.length) {
                    localStorage.setItem("shape_length", layer.feature.properties.length);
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
                
                // For circles, we need to approximate with points
                const points = 32; // Number of points to use for the circle approximation
                const coordinates = [];
                
                for (let i = 0; i <= points; i++) {
                  const angle = (i / points) * 2 * Math.PI;
                  const lng =
                    center.lng +
                    ((radius * Math.cos(angle)) / 111320) *
                      Math.cos((center.lat * Math.PI) / 180);
                  const lat = center.lat + (radius * Math.sin(angle)) / 110574;
                  coordinates.push([lng, lat]);
                }
                
                localStorage.setItem("coordinates", JSON.stringify(coordinates));
                localStorage.setItem("geometry_type", "Circle");
                setActualCoordinates(coordinates);
              }
            }
          }
        });
      }
    };
    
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
    
    // Handle polygon cleared event
    const handlePolygonCleared = () => {
      console.log("Polygon cleared event detected in PolygonSubmitButton");
      setPolygonCompleted(false);
      setFileUploaded(false);
      setActualCoordinates(null);
      setError(null);
      setSuccess(null);
      checkPolygonStatus();
    };

    document.addEventListener("geoFileUploaded", handleGeoFileUploaded);
    document.addEventListener("polygonClearedEvent", handlePolygonCleared);
    
    // Check initially
    checkPolygonStatus();
    
    // Check status every second to catch any changes
    intervalId = setInterval(checkPolygonStatus, 1000);
    
    // Cleanup function
    return () => {
      document.removeEventListener("geoFileUploaded", handleGeoFileUploaded);
      document.removeEventListener("polygonClearedEvent", handlePolygonCleared);
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, []); // Empty dependency array means this effect runs once on mount

  const submitPolygonData = async () => {
    try {
      if (!validatePolygonCompletion()) {
        setError("Please draw a shape or upload a geo file before proceeding.");
        return;
      }
      
      console.log("Submitting polygon data...");
      
      // Get all drawn items from the map
      const allDrawnItems = [];
      
      if (window.drawnItemsLayerGroup) {
        window.drawnItemsLayerGroup.eachLayer((layer) => {
          // Extract layer data
          let layerData = {
            geometry_type: null,
            coordinates: null,
            properties: {}
          };
          
          // Determine geometry type and extract coordinates
          let geometryType;
          if (layer instanceof L.Circle) {
            geometryType = "Polygon"; // Treat circles as polygons
          } else if (layer instanceof L.Polygon) {
            if (layer.options.layerType === "circle" || layer.options.layerType === "circlemarker") {
              geometryType = "Polygon"; // Treat circles as polygons
            } else if (layer.options.layerType === "rectangle") {
              geometryType = "Polygon"; // Treat rectangles as polygons
            } else {
              geometryType = "Polygon";
            }
          } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
            geometryType = "LineString";
          } else if (layer instanceof L.Marker) {
            geometryType = "Point";
          } else {
            console.warn("Unknown layer type:", layer);
            return; // Skip this layer and continue with the next one
          }
          
          layerData.geometry_type = geometryType;
          
          // Extract coordinates based on geometry type
          if (geometryType === "Polygon") {
            if (layer instanceof L.Circle) {
              const center = layer.getLatLng();
              const radius = layer.getRadius();
              
              // Approximate circle with polygon points
              const points = 32;
              const coordinates = [];
              
              for (let i = 0; i <= points; i++) {
                const angle = (i / points) * 2 * Math.PI;
                const lng = center.lng + ((radius * Math.cos(angle)) / 111320) * Math.cos((center.lat * Math.PI) / 180);
                const lat = center.lat + (radius * Math.sin(angle)) / 110574;
                coordinates.push([lng, lat]);
              }
              
              layerData.coordinates = coordinates;
              
              // Calculate metrics
              const metrics = calculateShapeMetrics(layerData.coordinates);
              layerData.properties = {
                area: metrics.area,
                length: metrics.length,
                centroid: metrics.centroid,
                radius: radius
              };
            } else {
              const latlngs = layer.getLatLngs()[0];
              layerData.coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
              
              // Ensure the polygon is closed (first and last points are the same)
              if (layerData.coordinates.length > 0 && 
                  (layerData.coordinates[0][0] !== layerData.coordinates[layerData.coordinates.length - 1][0] || 
                   layerData.coordinates[0][1] !== layerData.coordinates[layerData.coordinates.length - 1][1])) {
                layerData.coordinates.push([...layerData.coordinates[0]]);
              }
              
              // Calculate metrics
              const metrics = calculateShapeMetrics(layerData.coordinates);
              layerData.properties = {
                area: metrics.area,
                length: metrics.length,
                centroid: metrics.centroid
              };
            }
          } else if (geometryType === "LineString") {
            const latlngs = layer.getLatLngs();
            layerData.coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
            
            // Calculate length
            let length = 0;
            for (let i = 0; i < layerData.coordinates.length - 1; i++) {
              const dx = layerData.coordinates[i+1][0] - layerData.coordinates[i][0];
              const dy = layerData.coordinates[i+1][1] - layerData.coordinates[i][1];
              length += Math.sqrt(dx * dx + dy * dy);
            }
            layerData.properties = {
              length: length
            };
          } else if (geometryType === "Point") {
            const latlng = layer.getLatLng();
            layerData.coordinates = [[latlng.lng, latlng.lat]];
            layerData.properties = {
              latitude: latlng.lat,
              longitude: latlng.lng
            };
          }
          
          // Add to collection if valid
          if (layerData.geometry_type && layerData.coordinates) {
            allDrawnItems.push(layerData);
          }
        });
      }
      
      console.log(`Found ${allDrawnItems.length} drawn items on the map`);
      
      // If no items found, check localStorage as fallback
      if (allDrawnItems.length === 0) {
        const storedCoordinates = getPolygonCoordinates();
        const geometryType = localStorage.getItem("geometry_type");
        
        if (storedCoordinates && geometryType) {
          console.log("Using stored coordinates from localStorage");
          
          const layerData = {
            geometry_type: geometryType,
            coordinates: storedCoordinates,
            properties: {}
          };
          
          // Calculate metrics based on geometry type
          if (geometryType === "Polygon") {
            const metrics = calculateShapeMetrics(layerData.coordinates);
            layerData.properties = {
              area: metrics.area,
              length: metrics.length,
              centroid: metrics.centroid
            };
          } else if (geometryType === "LineString") {
            let length = 0;
            for (let i = 0; i < storedCoordinates.length - 1; i++) {
              const dx = storedCoordinates[i+1][0] - storedCoordinates[i][0];
              const dy = storedCoordinates[i+1][1] - storedCoordinates[i][1];
              length += Math.sqrt(dx * dx + dy * dy);
            }
            layerData.properties = {
              length: length
            };
          } else if (geometryType === "Point") {
            layerData.properties = {
              latitude: storedCoordinates[0][1],
              longitude: storedCoordinates[0][0]
            };
          }
          
          allDrawnItems.push(layerData);
        }
      }
      
      if (allDrawnItems.length === 0) {
        console.error("No drawn items found");
        setError("No shapes found. Please draw at least one shape or upload a geo file.");
        return;
      }
      
      console.log(`Submitting ${allDrawnItems.length} shapes to the backend...`);
      console.log("Shape types:", allDrawnItems.map(item => item.geometry_type));
      
      // Process and submit each drawn item
      const submissionPromises = allDrawnItems.map(async (item, index) => {
        // Convert coordinates to WKT format based on geometry type
        let geometryWKT;
        
        console.log(`Processing shape ${index + 1} (${item.geometry_type})...`);
        console.log(`Shape ${index + 1} coordinates:`, item.coordinates);
        
        if (item.geometry_type === "Polygon") {
          // Ensure polygon has at least 4 points (3 unique points + closing point)
          if (item.coordinates.length < 4) {
            console.error(`Polygon ${index + 1} has too few points:`, item.coordinates.length);
            throw new Error(`Polygon must have at least 3 points (has ${item.coordinates.length - 1})`);
          }
          
          geometryWKT = `POLYGON((${item.coordinates.map(coord => `${coord[0]} ${coord[1]}`).join(", ")}))`;
        } else if (item.geometry_type === "LineString") {
          // Ensure line has at least 2 points
          if (item.coordinates.length < 2) {
            console.error(`LineString ${index + 1} has too few points:`, item.coordinates.length);
            throw new Error(`LineString must have at least 2 points (has ${item.coordinates.length})`);
          }
          
          geometryWKT = `LINESTRING(${item.coordinates.map(coord => `${coord[0]} ${coord[1]}`).join(", ")})`;
        } else if (item.geometry_type === "Point") {
          // Ensure point has coordinates
          if (item.coordinates.length < 1) {
            console.error(`Point ${index + 1} has no coordinates`);
            throw new Error("Point must have coordinates");
          }
          
          geometryWKT = `POINT(${item.coordinates[0][0]} ${item.coordinates[0][1]})`;
        } else {
          console.error(`Unsupported geometry type for shape ${index + 1}:`, item.geometry_type);
          throw new Error(`Unsupported geometry type: ${item.geometry_type}`);
        }
        
        console.log(`Created WKT for shape ${index + 1} (${item.geometry_type}):`, geometryWKT);
        
        // Create polygon object for submission
        const polygonData = {
          geometry: geometryWKT,
          request_form_id: localStorage.getItem("request_form_id") || null,
          geometry_type: item.geometry_type
        };
        
        // Add appropriate properties based on geometry type
        if (item.geometry_type === "Polygon") {
          polygonData.shape_area = item.properties.area || 0;
          polygonData.shape_length = item.properties.length || 0;
          if (item.properties.centroid) {
            polygonData.latitude = item.properties.centroid[1];
            polygonData.longitude = item.properties.centroid[0];
          }
        } else if (item.geometry_type === "LineString") {
          polygonData.shape_length = item.properties.length || 0;
          // For lines, use the midpoint as the representative point
          if (item.coordinates && item.coordinates.length > 0) {
            const midIndex = Math.floor(item.coordinates.length / 2);
            polygonData.longitude = item.coordinates[midIndex][0];
            polygonData.latitude = item.coordinates[midIndex][1];
          }
        } else if (item.geometry_type === "Point") {
          // For points, use the point coordinates
          if (item.coordinates && item.coordinates.length > 0) {
            polygonData.longitude = item.coordinates[0][0];
            polygonData.latitude = item.coordinates[0][1];
          }
        }
        
        console.log("Submitting geometry:", polygonData);
        
        // Submit to API
        try {
          // In Vite, use import.meta.env instead of process.env
          const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
          
          // Use the correct endpoint with request_form_id if available
          const endpoint = polygonData.request_form_id 
            ? `${API_URL}/api/request-forms/${polygonData.request_form_id}/polygons/`
            : `${API_URL}/api/request-forms/polygons/`;
            
          console.log(`Using endpoint: ${endpoint}`);
          
          const response = await axios.post(
            endpoint,
            polygonData,
            {
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `JWT ${localStorage.getItem('access')}`
              }
            }
          );
          
          console.log(`Shape ${index + 1} submitted successfully:`, response.data);
          return { success: true, data: response.data };
        } catch (error) {
          console.error(`Error submitting polygon:`, error.response?.data || error.message);
          
          // Provide more detailed error message
          let errorMessage = "Unknown error";
          if (error.response) {
            // The request was made and the server responded with a status code
            // that falls out of the range of 2xx
            errorMessage = error.response.data?.detail || 
                          error.response.data?.error || 
                          `Server error: ${error.response.status}`;
            console.log(`Error details for shape ${index + 1}:`, JSON.stringify(error.response.data));
          } else if (error.request) {
            // The request was made but no response was received
            errorMessage = "No response from server";
          } else {
            // Something happened in setting up the request that triggered an Error
            errorMessage = error.message;
          }
          
          return { success: false, error: errorMessage };
        }
      });
      
      // Use Promise.allSettled to handle partial failures
      const results = await Promise.allSettled(submissionPromises);
      
      console.log("Submission results:", results);
      
      // Count successful and failed submissions
      const successful = results.filter(result => result.status === "fulfilled" && result.value.success).length;
      const failed = results.filter(result => result.status === "rejected" || (result.status === "fulfilled" && !result.value.success)).length;
      
      // Log detailed error messages for failed submissions
      results.forEach((result, index) => {
        if (result.status === "rejected" || (result.status === "fulfilled" && !result.value.success)) {
          console.error(`Shape ${index + 1} submission failed:`, result.reason || result.value.error);
        }
      });
      
      // Count successful submissions by type
      const successfulResults = results.filter(result => result.status === 'fulfilled' && result.value.success).map(result => result.value.data);
      const polygonCount = successfulResults.filter(result => result.geometry_type === 'Polygon').length;
      const lineCount = successfulResults.filter(result => result.geometry_type === 'LineString').length;
      const pointCount = successfulResults.filter(result => result.geometry_type === 'Point').length;
      
      console.log(`Successfully submitted: ${polygonCount} polygons, ${lineCount} lines, ${pointCount} points`);
      
      // Update submission counts in localStorage
      localStorage.setItem("polygon_count", polygonCount);
      localStorage.setItem("line_count", lineCount);
      localStorage.setItem("point_count", pointCount);
      localStorage.setItem("total_shapes", successfulResults.length);
      
      // Force the counts to be immediately available
      window.dispatchEvent(new Event('storage'));
      
      // Display success/failure message
      if (failed === 0) {
        // All submissions successful
        let successMessage = `Successfully submitted ${successful} shape${successful !== 1 ? 's' : ''}`;
        if (polygonCount > 0 || lineCount > 0 || pointCount > 0) {
          const typeCounts = [];
          if (polygonCount > 0) typeCounts.push(`${polygonCount} polygon${polygonCount !== 1 ? 's' : ''}`);
          if (lineCount > 0) typeCounts.push(`${lineCount} line${lineCount !== 1 ? 's' : ''}`);
          if (pointCount > 0) typeCounts.push(`${pointCount} point${pointCount !== 1 ? 's' : ''}`);
          successMessage += ` (${typeCounts.join(', ')})`;
        }
        toast.success(successMessage);
      } else if (successful === 0) {
        // All submissions failed
        toast.error(`Failed to submit ${failed} shape${failed !== 1 ? 's' : ''}. Please check the console for details.`);
      } else {
        // Partial success
        toast.warning(`Submitted ${successful} shape${successful !== 1 ? 's' : ''} successfully, but ${failed} failed. Please check the console for details.`);
      }
      
      // Set success message
      const successMessage = `Successfully submitted ${successfulResults.length} shape${successfulResults.length !== 1 ? 's' : ''} (${polygonCount} polygon${polygonCount !== 1 ? 's' : ''}, ${lineCount} line${lineCount !== 1 ? 's' : ''}, ${pointCount} point${pointCount !== 1 ? 's' : ''})`;
      setSuccess(successMessage);
      
      // Only navigate if we have a request form ID (meaning we're in the form submission flow)
      const requestFormId = localStorage.getItem("request_form_id");
      if (requestFormId) {
        console.log(`Request form ID found: ${requestFormId}. Navigating back to form page...`);
        
        // Clear the drawn items from localStorage
        localStorage.removeItem("drawn_polygons");
        localStorage.removeItem("coordinates");
        localStorage.removeItem("geometry_type");
        localStorage.removeItem("polygon_ready");
        
        // Set submission success flag
        localStorage.setItem("polygon_submission_success", "true");
        
        // Navigate back to user homepage
        setTimeout(() => {
          navigate("/user/homepage");
        }, 2000);
      } else {
        console.log("No request form ID found. Staying on the current page.");
        
        // Update the UI to reflect the successful submission
        // This will trigger the storage event listener in UserDashboard
        localStorage.setItem("polygon_submission_success", "true");
        window.dispatchEvent(new Event('storage'));
      }
      
    } catch (error) {
      console.error("Error in polygon submission:", error);
      setError(`Error submitting shapes: ${error.response?.data?.error || error.message || 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="absolute bottom-[130px] left-5 z-[1000]">
      <ToastContainer position="top-right" autoClose={5000} />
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
        disabled={!polygonCompleted || isSubmitting}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg shadow-md transition-colors ${
          polygonCompleted && !isSubmitting
            ? "bg-green-600 text-white hover:bg-green-700 cursor-pointer"
            : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`}
        title={!polygonCompleted ? "Please draw a polygon or upload a geo file (SHP, GeoJSON, KML) first" : "Submit your polygon"}
      >
        {isSubmitting ? (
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
