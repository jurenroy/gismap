/**
 * DrawingTools Component
 *
 * Provides drawing functionality on the map using Leaflet.Draw.
 * Allows users to draw various shapes:
 * - Points (markers)
 * - Lines
 * - Polygons
 * - Rectangles
 * - Circles
 *
 * Features:
 * - Shape drawing with consistent styling
 * - Clear all drawings functionality
 * - Automatic mode reset after drawing
 * - Proper cleanup of drawing tools
 */

import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import { useDrawing } from "../context/DrawingContext";
import { 
  IoLocationSharp,
  IoSquareOutline,
  IoEllipseOutline,
  IoTriangleOutline,
  IoSaveOutline,
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoTrashOutline
} from "react-icons/io5";
import { TbLine, TbPolygon } from "react-icons/tb";

/**
 * DrawingTools component
 *
 * Handles drawing functionality and map interactions
 */
const DrawingTools = () => {
  // Get the map instance from react-leaflet
  const map = useMap();

  // Drawing mode and its setter from DrawingContext
  const { drawingMode, setDrawingMode } = useDrawing();

  // Refs to store drawing layers and tools
  const drawnItemsRef = useRef(null);
  const drawingLayerRef = useRef(null); // For active drawing tool
  const geoServerLayersRef = useRef(null); // For GeoServer layers

  // State to store location information
  const [locationInfo, setLocationInfo] = useState({});

  // State to control the visibility of the dropdown
  const [showDropdown, setShowDropdown] = useState(false);
  
  // State to track loading and saving status
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  
  // State for polygon form popup
  const [showPolygonForm, setShowPolygonForm] = useState(false);
  const [currentPolygon, setCurrentPolygon] = useState(null);
  const [polygonFormData, setPolygonFormData] = useState({
    sitio: "",
    barangay: "",
    municipal: "",
    province: "",
    proponent: "",
    type: "User Submitted",
    assessed_by: "",
    index_code: ""
  });

  // State for storing all drawn items with their data
  const [drawnItemsData, setDrawnItemsData] = useState([]);

  /**
   * Fetch polygons from GeoServer via backend proxy
   * 
   * @returns {Object} GeoJSON data
   */
  const fetchPolygonsFromGeoServer = async () => {
    // Use the backend proxy endpoint to avoid CORS issues
    const proxyUrl = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/geoserver-wfs/`;

    try {
        setStatusMessage("Loading data from GeoServer...");
        const response = await fetch(proxyUrl);
        if (!response.ok) {
            const errorText = await response.text();
            console.error("Error response:", errorText);
            throw new Error(`Failed to fetch polygons from GeoServer: ${response.statusText}`);
        }
        const data = await response.json();
        console.log("Fetched GeoJSON data:", data);
        setStatusMessage("Data loaded successfully");
        
        // Clear status message after 5 seconds
        setTimeout(() => {
            setStatusMessage("");
        }, 5000);
        
        return data;
    } catch (error) {
        console.error("Error fetching polygons:", error);
        setStatusMessage(`Error: ${error.message}`);
        
        // Clear error message after 5 seconds
        setTimeout(() => {
            setStatusMessage("");
        }, 5000);
        
        throw error;
    }
  };

  /**
   * Function to save a polygon to PostGIS
   * 
   * Converts polygon to WKT format and sends to backend
   * 
   * @param {L.Polygon} layer Polygon layer to save
   * @returns {Object} Response from server
   */
  const savePolygonToPostGIS = async (layer) => {
    try {
      // Get polygon coordinates
      const latlngs = layer.getLatLngs()[0];
      
      // Convert to WKT format
      let wkt = "POLYGON((";
      latlngs.forEach((latlng, index) => {
        wkt += `${latlng.lng} ${latlng.lat}`;
        if (index < latlngs.length - 1) {
          wkt += ",";
        }
      });
      
      // Close the polygon by repeating the first point
      if (latlngs.length > 0) {
        wkt += `,${latlngs[0].lng} ${latlngs[0].lat}`;
      }
      
      wkt += "))";
      
      // Calculate area
      const area = L.GeometryUtil.geodesicArea(latlngs);
      let readableArea;
      if (area >= 1000000) {
        readableArea = (area / 1000000).toFixed(2) + " km²";
      } else {
        readableArea = area.toFixed(2) + " m²";
      }
      
      // Get current date for month and year
      const now = new Date();
      
      // Prepare data for backend
      const polygonData = {
        geom: wkt,
        sitio: "Sample Sitio", // You can get this from a form or user input
        barangay: "Sample Barangay", // You can get this from a form or user input
        municipal: "Sample Municipal", // You can get this from a form or user input
        province: "Sample Province", // You can get this from a form or user input
        proponent: "Sample Proponent", // You can get this from a form or user input
        type: "User Submitted", // You can get this from a form or user input
        shape_area: readableArea,
        month: now.getMonth() + 1, // JavaScript months are 0-indexed
        year: now.getFullYear()
      };
      
      console.log("Saving polygon data:", polygonData);
      
      // Send data to backend
      setStatusMessage("Saving polygon to database...");
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/save-polygon/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(polygonData)
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error("Error response:", errorText);
        throw new Error(`Failed to save polygon: ${response.statusText}`);
      }
      
      const result = await response.json();
      console.log("Polygon saved successfully:", result);
      setStatusMessage("Polygon saved successfully");
      
      // Clear status message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
      
      return result;
    } catch (error) {
      console.error("Error saving polygon:", error);
      setStatusMessage(`Error: ${error.message}`);
      
      // Clear error message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
      
      throw error;
    }
  };
  
  /**
   * Calculate perimeter of a polygon
   * 
   * @param {L.Polygon} polygon - Polygon to calculate perimeter for
   * @returns {String} Formatted perimeter
   */
  const calculatePerimeter = (polygon) => {
    try {
      const latlngs = polygon.getLatLngs()[0];
      let perimeter = 0;
      
      for (let i = 0; i < latlngs.length; i++) {
        const j = (i + 1) % latlngs.length;
        perimeter += map.distance(latlngs[i], latlngs[j]);
      }
      
      if (perimeter >= 1000) {
        return (perimeter / 1000).toFixed(2) + " km";
      } else {
        return perimeter.toFixed(2) + " m";
      }
    } catch (error) {
      console.error("Error calculating perimeter:", error);
      return "N/A";
    }
  };
  
  /**
   * Load GeoJSON data onto the map
   * 
   * @param {Object} geojson - GeoJSON data to load
   */
  const loadGeoJSONOnMap = (geojson) => {
    if (!geojson || !geojson.features || !map) return;
    
    try {
      // Clear existing GeoServer layers
      if (geoServerLayersRef.current) {
        geoServerLayersRef.current.clearLayers();
      }
      
      // Create GeoJSON layer with styling
      const geoJsonLayer = L.geoJSON(geojson, {
        style: {
          color: "#E52020",
          fillColor: "#FB4141",
          fillOpacity: 0.5,
          weight: 3
        },
        onEachFeature: (feature, layer) => {
          // Add popups with properties
          if (feature.properties) {
            let popupContent = '<div class="custom-popup">';
            popupContent += '<h4>Polygon Information</h4>';
            
            // Add each property to the popup
            for (const [key, value] of Object.entries(feature.properties)) {
              popupContent += `<p><strong>${key}:</strong> ${value}</p>`;
            }
            
            popupContent += '</div>';
            layer.bindPopup(popupContent);
          }
        }
      });
      
      // Add each feature to the GeoServer layer group
      geoJsonLayer.eachLayer(layer => {
        geoServerLayersRef.current.addLayer(layer);
      });
      
      // Fit the map to the GeoJSON bounds if there are features
      if (geojson.features.length > 0) {
        map.fitBounds(geoServerLayersRef.current.getBounds());
      }
      
      console.log(`Loaded ${geojson.features.length} features onto the map`);
      setStatusMessage(`Successfully loaded ${geojson.features.length} features from GeoServer`);
    } catch (error) {
      console.error("Error loading GeoJSON on map:", error);
      setStatusMessage(`Error loading data: ${error.message}`);
    }
  };

  /**
   * Save drawn items to localStorage
   *
   * Serializes drawn items and saves them to localStorage
   *
   * @param {L.FeatureGroup} featureGroup Feature group containing drawn items
   */
  const saveDrawnItems = (featureGroup) => {
    // This function is now deprecated as we're using GeoServer and PostGIS
    // We'll keep it temporarily for backward compatibility
    console.log("Using GeoServer and PostGIS instead of localStorage");
  };

  /**
   * Restore drawn items from localStorage
   *
   * Deserializes drawn items from localStorage and adds them to the map
   */
  const restoreDrawnItems = () => {
    // This function is now deprecated as we're using GeoServer and PostGIS
    console.log("Using GeoServer and PostGIS instead of localStorage");
  };

  /**
   * Function to clear specific drawing types
   *
   * Removes layers of the specified type from the map and updates localStorage
   *
   * @param {string} type Type of drawing to clear (e.g. 'point', 'line', 'polygon', etc.)
   */
  const clearDrawingType = (type) => {
    if (!drawnItemsRef.current) return;

    if (type === "all") {
      drawnItemsRef.current.clearLayers();
      return;
    }

    const layersToRemove = [];
    drawnItemsRef.current.eachLayer((layer) => {
      let layerType = "";
      if (layer instanceof L.Marker) layerType = "point";
      else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon))
        layerType = "line";
      else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle))
        layerType = "polygon";
      else if (layer instanceof L.Rectangle) layerType = "rectangle";
      else if (layer instanceof L.Circle) layerType = "circle";

      if (layerType === type) {
        layersToRemove.push(layer);
      }
    });

    layersToRemove.forEach((layer) => {
      drawnItemsRef.current.removeLayer(layer);
    });
  };

  /**
   * Function to handle dropdown visibility
   *
   * Toggles the visibility of the dropdown menu
   */
  const toggleDropdown = () => {
    setShowDropdown(!showDropdown);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDropdown && !event.target.closest(".clear-dropdown")) {
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showDropdown]);

  // Listen for clear drawing type events
  useEffect(() => {
    const handleClearDrawingType = (event) => {
      const type = event.detail;
      if (!drawnItemsRef.current) return;

      if (type === "all") {
        drawnItemsRef.current.clearLayers();
        return;
      }

      const layersToRemove = [];
      drawnItemsRef.current.eachLayer((layer) => {
        let layerType = "";
        if (layer instanceof L.Marker) layerType = "point";
        else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon))
          layerType = "line";
        else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle))
          layerType = "polygon";
        else if (layer instanceof L.Rectangle) layerType = "rectangle";
        else if (layer instanceof L.Circle) layerType = "circle";

        if (layerType === type) {
          layersToRemove.push(layer);
        }
      });

      layersToRemove.forEach((layer) => {
        drawnItemsRef.current.removeLayer(layer);
      });
    };

    document.addEventListener("clearDrawingType", handleClearDrawingType);
    return () => {
      document.removeEventListener("clearDrawingType", handleClearDrawingType);
    };
  }, []);

  // Handle drawing mode changes
  useEffect(() => {
    // Clear any active drawing
    if (drawingLayerRef.current) {
      // This is a drawing handler, so we can call disable()
      drawingLayerRef.current.disable();
      drawingLayerRef.current = null;
    }

    // Handle clear all functionality
    if (drawingMode === "clear") {
      setDrawingMode(null);
      return;
    }

    if (!drawingMode) return;

    // Initialize appropriate drawing tool based on mode
    let drawingTool;
    switch (drawingMode) {
      case "point":
        drawingTool = new L.Draw.Marker(map, {
          showLength: false,
          showRadius: false,
          showArea: false,
        });
        break;
      case "line":
        drawingTool = new L.Draw.Polyline(map, {
          shapeOptions: {
            color: "#FF9100",
            weight: 5,
          },
          showLength: false,
          showRadius: false,
          showArea: false,
        });
        break;
      case "polygon":
        drawingTool = new L.Draw.Polygon(map, {
          shapeOptions: {
            color: "#E52020",
            fillColor: "#FB4141",
            fillOpacity: 0.5,
          },
          showLength: false,
          showRadius: false,
          showArea: false,
          allowIntersection: false,
        });
        break;
      case "rectangle":
        drawingTool = new L.Draw.Rectangle(map, {
          shapeOptions: {
            color: "#06D001",
            fillColor: "#06D001",
            fillOpacity: 0.5,
          },
          showLength: false,
          showRadius: false,
          showArea: false,
        });
        break;
      case "circle":
        drawingTool = new L.Draw.Circle(map, {
          shapeOptions: {
            color: "#FFEB00",
            fillColor: "#FFEB00",
            fillOpacity: 0.5,
          },
          showLength: false,
          showRadius: false,
          showArea: false,
        });
        break;
      default:
        return;
    }

    // Enable the selected drawing tool
    if (drawingTool) {
      drawingLayerRef.current = drawingTool;
      drawingTool.enable();
    }
  }, [drawingMode, map]);

  useEffect(() => {
    // Initialize drawing controls
    if (!map) return;

    // Create a FeatureGroup to store editable layers
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

    // Create a separate layer group for GeoServer data
    const geoServerLayers = new L.FeatureGroup();
    geoServerLayersRef.current = geoServerLayers;
    map.addLayer(geoServerLayers);
    
    console.log("Setting up draw:created event listener");
    map.on(L.Draw.Event.CREATED, handleDrawCreated);
    
    // Call the function to load GeoServer data
    const loadGeoServerData = async () => {
      try {
        setIsLoading(true);
        setStatusMessage("Loading data from GeoServer...");
        
        const data = await fetchPolygonsFromGeoServer();
        if (data && data.features && data.features.length > 0) {
          loadGeoJSONOnMap(data);
        } else {
          setStatusMessage("No features found in GeoServer data");
        }
      } catch (error) {
        console.error("Error loading from GeoServer:", error);
        setStatusMessage(`Error loading data: ${error.message}`);
      } finally {
        setIsLoading(false);
        // Clear message after 5 seconds
        setTimeout(() => setStatusMessage(""), 5000);
      }
    };
    
    // Call the function to load GeoServer data
    loadGeoServerData();

    // Add layer control to toggle between drawn items and GeoServer data
    const baseLayerMaps = {};
    const overlayMaps = {
      "Drawing": drawnItems,
      "GeoServer Data": geoServerLayers
    };
    L.control.layers(baseLayerMaps, overlayMaps).addTo(map);

    // Clean up on unmount
    return () => {
      // Remove event listener
      map.off(L.Draw.Event.CREATED, handleDrawCreated);
      
      if (drawingLayerRef.current) {
        drawingLayerRef.current.disable();
      }
    };
  }, [map]);

  /**
   * Get location name from coordinates using OpenStreetMap Nominatim API
   * 
   * @param {Number} lat - Latitude
   * @param {Number} lng - Longitude
   * @returns {String} Location name
   */
  const getLocationName = async (lat, lng) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
      );
      const data = await response.json();
      return data.display_name || "Unknown location";
    } catch (error) {
      console.error("Error fetching location name:", error);
      return "Unknown location";
    }
  };

  /**
   * Handle draw created event
   * 
   * @param {Object} e - Event object from Leaflet.Draw
   */
  const handleDrawCreated = async (e) => {
    console.log("Draw created event triggered:", e.layerType);
    
    const layer = e.layer;
    const type = e.layerType;
    
    // Apply styling based on shape type
    if (type === "polyline") {
      layer.setStyle({
        color: "#FF9100",
        weight: 5
      });
    } else if (type === "polygon" || type === "rectangle") {
      layer.setStyle({
        color: "#E52020",
        fillColor: "#FB4141",
        fillOpacity: 0.5,
        weight: 3
      });
      layer.on('mouseover', () => {
        layer.setStyle({
          fillOpacity: 0.8
        });
      });
      layer.on('mouseout', () => {
        layer.setStyle({
          fillOpacity: 0.5
        });
      });
    } else if (type === "circle") {
      layer.setStyle({
        color: "#4D90FE",
        fillColor: "#4D90FE",
        fillOpacity: 0.5
      });
    }

    // Add the layer to the drawn items layer
    drawnItemsRef.current.addLayer(layer);

    // Handle different shape types
    if (type === "marker") {
      // Get location name for markers
      const latlng = layer.getLatLng();
      
      try {
        const locationName = await getLocationName(latlng.lat, latlng.lng);
        
        // Create popup with location info
        const popupContent = `
          <div>
            <h4>Location Information</h4>
            <p>${locationName}</p>
            <p>Coordinates: ${latlng.lat.toFixed(6)}, ${latlng.lng.toFixed(6)}</p>
            <button id="save-marker-btn" class="btn btn-primary btn-sm">Save Marker</button>
            <button id="edit-marker-btn" class="btn btn-secondary btn-sm ml-2">Edit Details</button>
          </div>
        `;
        
        layer.bindPopup(popupContent).openPopup();
        
        // Add event listeners to buttons after popup is opened
        setTimeout(() => {
          const saveBtn = document.getElementById('save-marker-btn');
          if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
              try {
                setStatusMessage("Saving marker...");
                const result = await saveMarkerToPostGIS(layer, locationName);
                console.log("Marker saved:", result);
                
                // Update popup with save confirmation
                layer.setPopupContent(`
                  <div>
                    <h4>Marker Saved</h4>
                    <p>${locationName}</p>
                    <p>Coordinates: ${latlng.lat.toFixed(6)}, ${latlng.lng.toFixed(6)}</p>
                  </div>
                `);
                
                setStatusMessage("Marker saved successfully");
                // Clear status message after 5 seconds
                setTimeout(() => setStatusMessage(""), 5000);
              } catch (error) {
                console.error("Failed to save marker:", error);
                setStatusMessage(`Error: ${error.message}`);
                // Clear error message after 5 seconds
                setTimeout(() => setStatusMessage(""), 5000);
              }
            });
          }
          
          const editBtn = document.getElementById('edit-marker-btn');
          if (editBtn) {
            editBtn.addEventListener('click', () => {
              console.log("Edit marker button clicked");
              // Show the form
              setCurrentPolygon(layer); // Store the marker for later use
              setShowPolygonForm(true);
              // Close the popup
              layer.closePopup();
            });
          }
        }, 100);
      } catch (error) {
        console.error("Error getting location name:", error);
        layer.bindPopup(`
          <div>
            <h4>Location Information</h4>
            <p>Unknown Location</p>
            <p>Coordinates: ${latlng.lat.toFixed(6)}, ${latlng.lng.toFixed(6)}</p>
            <button id="edit-marker-btn" class="btn btn-secondary btn-sm">Edit Details</button>
          </div>
        `).openPopup();
        
        // Add event listener to edit button
        setTimeout(() => {
          const editBtn = document.getElementById('edit-marker-btn');
          if (editBtn) {
            editBtn.addEventListener('click', () => {
              console.log("Edit marker button clicked");
              // Show the form
              setCurrentPolygon(layer); // Store the marker for later use
              setShowPolygonForm(true);
              // Close the popup
              layer.closePopup();
            });
          }
        }, 100);
      }
    } else {
      // Get center point of the drawn shape
      let centerPoint;
      if (type === "circle") {
        centerPoint = layer.getLatLng();
      } else {
        centerPoint = layer.getBounds().getCenter();
      }
      
      // Calculate area for polygons and rectangles
      let areaText = "";
      if (type === "polygon" || type === "rectangle") {
        try {
          const area = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]);
          let readableArea;
          if (area >= 1000000) {
            readableArea = (area / 1000000).toFixed(2) + " km²";
          } else {
            readableArea = area.toFixed(2) + " m²";
          }
          areaText = readableArea;
        } catch (error) {
          console.error("Error calculating area:", error);
          areaText = "Area calculation failed";
        }
      }
      
      // Calculate distance for lines
      let distanceText = "";
      if (type === "polyline") {
        try {
          const latlngs = layer.getLatLngs();
          let totalDistance = 0;
          
          for (let i = 0; i < latlngs.length - 1; i++) {
            totalDistance += map.distance(latlngs[i], latlngs[i + 1]);
          }
          
          distanceText = (totalDistance / 1000).toFixed(2) + " km";
        } catch (error) {
          console.error("Error calculating distance:", error);
          distanceText = "Distance calculation failed";
        }
      }
      
      // Calculate perimeter for polygons and rectangles
      let perimeterText = "";
      if (type === "polygon" || type === "rectangle") {
        try {
          perimeterText = calculatePerimeter(layer);
        } catch (error) {
          console.error("Error calculating perimeter:", error);
          perimeterText = "Perimeter calculation failed";
        }
      }
      
      // Get current date
      const now = new Date();
      const month = now.getMonth() + 1; // JavaScript months are 0-indexed
      const year = now.getFullYear();
      
      // Create popup content based on shape type
      let popupContent = `
        <div class="shape-popup p-3">
          <h4 class="text-lg font-bold mb-2">Shape Information</h4>
      `;
      
      // Add shape-specific information
      if (type === "polyline") {
        popupContent += `<p class="mb-1"><strong>Type:</strong> Line</p>`;
        popupContent += `<p class="mb-1"><strong>Length:</strong> ${distanceText}</p>`;
      } else if (type === "polygon" || type === "rectangle") {
        popupContent += `<p class="mb-1"><strong>Type:</strong> ${type === "polygon" ? "Polygon" : "Rectangle"}</p>`;
        popupContent += `<p class="mb-1"><strong>Area:</strong> ${areaText}</p>`;
        popupContent += `<p class="mb-1"><strong>Perimeter:</strong> ${perimeterText}</p>`;
        
        // Store the current polygon for later use
        setCurrentPolygon(layer);
      } else if (type === "circle") {
        const radius = (layer.getRadius() / 1000).toFixed(2);
        popupContent += `<p class="mb-1"><strong>Type:</strong> Circle</p>`;
        popupContent += `<p class="mb-1"><strong>Radius:</strong> ${radius} km</p>`;
      }
      
      // Add common information
      popupContent += `
        <p class="mb-1"><strong>Date:</strong> ${month}/${year}</p>
        <button id="edit-shape-btn" class="mt-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 w-full">Edit Details</button>
      </div>
      `;
      
      // Create a popup at the center of the shape
      const popup = L.popup()
        .setLatLng(centerPoint)
        .setContent(popupContent)
        .openOn(map);
      
      // Add event listener to the edit button
      setTimeout(() => {
        const editBtn = document.getElementById('edit-shape-btn');
        if (editBtn) {
          console.log("Edit button found, adding event listener");
          editBtn.addEventListener('click', () => {
            console.log("Edit button clicked");
            // Show the form
            setShowPolygonForm(true);
            // Close the popup
            map.closePopup();
          });
        } else {
          console.log("Edit button not found");
        }
      }, 100);
    }
    
    // Reset drawing mode after creating a shape
    setDrawingMode(null);
    
    // Store the drawn item data
    const drawnItemData = {
      type: type,
      layer: layer,
      data: {
        area: areaText,
        distance: distanceText,
        perimeter: perimeterText,
        date: `${month}/${year}`,
      },
    };
    setDrawnItemsData((prevData) => [...prevData, drawnItemData]);
  };

  /**
   * Save all drawn items to PostGIS
   */
  const saveAllToPostGIS = async () => {
    if (drawnItemsData.length === 0) {
      setStatusMessage("No items to save");
      setTimeout(() => setStatusMessage(""), 5000);
      return;
    }
    
    setStatusMessage("Saving all items to database...");
    
    let successCount = 0;
    let errorCount = 0;
    
    for (const item of drawnItemsData) {
      if (item.type === "polygon" || item.type === "rectangle") {
        try {
          // Skip if already saved
          if (item.saved) continue;
          
          // Get polygon coordinates
          const latlngs = item.layer.getLatLngs()[0];
          
          // Convert to WKT format
          let wkt = "POLYGON((";
          latlngs.forEach((latlng, index) => {
            wkt += `${latlng.lng} ${latlng.lat}`;
            if (index < latlngs.length - 1) {
              wkt += ",";
            }
          });
          
          // Close the polygon by repeating the first point
          if (latlngs.length > 0) {
            wkt += `,${latlngs[0].lng} ${latlngs[0].lat}`;
          }
          
          wkt += "))";
          
          // Get current date for month and year
          const now = new Date();
          
          // Use form data if available, otherwise use defaults
          const formData = item.data.formData || {
            sitio: "Unknown",
            barangay: "Unknown",
            municipal: "Unknown",
            province: "Unknown",
            proponent: "Unknown",
            type: "User Submitted",
            assessed_by: "",
            index_code: ""
          };
          
          // Prepare data for backend
          const polygonData = {
            geom: wkt,
            sitio: formData.sitio,
            barangay: formData.barangay,
            municipal: formData.municipal,
            province: formData.province,
            proponent: formData.proponent,
            type: formData.type,
            shape_area: item.data.area,
            shape_perimeter: item.data.perimeter,
            month: now.getMonth() + 1, // JavaScript months are 0-indexed
            year: now.getFullYear(),
            assessed_by: formData.assessed_by,
            index_code: formData.index_code
          };
          
          console.log("Saving polygon data:", polygonData);
          
          // Send data to backend
          const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/save-polygon/`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(polygonData)
          });
          
          if (!response.ok) {
            const errorText = await response.text();
            console.error("Error response:", errorText);
            throw new Error(`Failed to save polygon: ${response.statusText}`);
          }
          
          const result = await response.json();
          console.log("Polygon saved successfully:", result);
          
          // Mark as saved
          item.saved = true;
          
          // Update popup with success message
          item.layer.bindPopup(`<div class="popup-content p-3">
            <h4 class="font-bold mb-2">Polygon Saved</h4>
            <p><strong>ID:</strong> ${result.id || 'N/A'}</p>
            <p><strong>Location:</strong> ${formData.barangay}, ${formData.municipal}</p>
            <p><strong>Type:</strong> ${formData.type}</p>
            <p><strong>Proponent:</strong> ${formData.proponent}</p>
            <p><strong>Assessed By:</strong> ${formData.assessed_by || 'N/A'}</p>
            <p><strong>Index Code:</strong> ${formData.index_code || 'N/A'}</p>
            <p><strong>Area:</strong> ${item.data.area}</p>
            <p><strong>Perimeter:</strong> ${item.data.perimeter}</p>
            <p><strong>Date:</strong> ${now.getMonth() + 1}/${now.getFullYear()}</p>
          </div>`);
          
          successCount++;
        } catch (error) {
          console.error("Error saving polygon:", error);
          errorCount++;
          
          // Update popup with error message
          item.layer.bindPopup(`<div>
            <h4>Error Saving Polygon</h4>
            <p>${error.message || 'Unknown error'}</p>
          </div>`);
        }
      }
    }
    
    // Update status message
    if (successCount > 0 && errorCount === 0) {
      setStatusMessage(`Successfully saved ${successCount} items to database`);
    } else if (successCount > 0 && errorCount > 0) {
      setStatusMessage(`Saved ${successCount} items, but ${errorCount} failed`);
    } else if (successCount === 0 && errorCount > 0) {
      setStatusMessage(`Failed to save ${errorCount} items`);
    } else {
      setStatusMessage("No items needed to be saved");
    }
    
    // Clear status message after 5 seconds
    setTimeout(() => {
      setStatusMessage("");
    }, 5000);
  };

  /**
   * Helper function to create delete button HTML
   * 
   * @param {L.Layer} layer - Layer to delete
   * @returns {String} Delete button HTML
   */
  const createDeleteButton = (layer) => {
    return `
      <div style="text-align: center; margin-top: 8px;">
        <button 
          id="deleteShape" 
          style="
            background-color: #ff4444;
            color: white;
            border: none;
            padding: 4px 8px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
          "
        >
          Delete Shape
        </button>
      </div>
    `;
  };

  /**
   * Helper function to setup delete button event listener
   * 
   * @param {L.Layer} layer - Layer to delete
   */
  const setupDeleteButton = (layer) => {
    setTimeout(() => {
      const deleteBtn = document.getElementById("deleteShape");
      if (deleteBtn) {
        deleteBtn.addEventListener("click", () => {
          drawnItemsRef.current.removeLayer(layer);
          map.closePopup();
        });
      }
    }, 0);
  };

  // Function to convert distance to selected unit
  const convertDistance = (meters, unit) => {
    switch (unit) {
      case "km":
        return (meters / 1000).toFixed(2) + " km";
      case "m":
        return Math.round(meters) + " m";
      case "mi":
        return (meters / 1609.344).toFixed(2) + " mi";
      default:
        return (meters / 1000).toFixed(2) + " km";
    }
  };

  // Function to create popup content with unit selector
  const createDistancePopup = (
    segmentDistances,
    totalDistance,
    selectedUnit
  ) => {
    let content =
      '<div style="text-align: left; min-width: 200px; color: #213555;">';
    content +=
      '<strong style="display: block; margin-bottom: 8px; text-align: center;">Segment Distances</strong>';

    // Add unit selector
    content += `
      <div style="text-align: center; margin-bottom: 15px;">
        <select id="unitSelector" style="padding: 2px; border: 1px solid #ccc; border-radius: 4px;">
          <option value="km" ${
            selectedUnit === "km" ? "selected" : ""
          }>Kilometers</option>
          <option value="m" ${
            selectedUnit === "m" ? "selected" : ""
          }>Meters</option>
          <option value="mi" ${
            selectedUnit === "mi" ? "selected" : ""
          }>Miles</option>
        </select>
      </div>
    `;

    // Add each segment's distance
    segmentDistances.forEach((distance, index) => {
      content += `
        <div class="flex justify-center mb-1">
          <strong>Segment ${index + 1}:</strong> ${convertDistance(
        distance,
        selectedUnit
      )}
        </div>
      `;
    });

    // Add total distance at the bottom
    content += `
      <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; text-align: center;">
        <strong>Total Distance:</strong> ${convertDistance(
          totalDistance,
          selectedUnit
        )}
      </div>
    </div>
    `;
    content += `
      <div class="popup-buttons mt-3 gap-2">
        <div class="flex justify-center mt-2 gap-10">
          <button class="bg-[#213555] text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-[#213555] transition">
            Save
          </button>
          <button class="delete-button bg-red-500 text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-red-500 transition">
            Delete
          </button>
        </div>
      </div>
    `;
    return content;
  };

  // Function to create area popup content
  const createAreaPopup = (area, selectedUnit = "sqm") => {
    const sqMeters = area;
    const hectares = area / 10000;
    const sqKilometers = area / 1000000;

    return `
      <div class="popup-content">
        <h3 class="text-center text-lg font-semibold mb-4">Area Measurement</h3>
        <div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <select id="areaUnitSelector" class="unit-selector" style="flex: 1; padding: 4px; border: 1px solid #ccc; border-radius: 4px;">
              <option value="sqm" ${
                selectedUnit === "sqm" ? "selected" : ""
              }>Square Meters</option>
              <option value="ha" ${
                selectedUnit === "ha" ? "selected" : ""
              }>Hectares</option>
              <option value="sqkm" ${
                selectedUnit === "sqkm" ? "selected" : ""
              }>Square Kilometers</option>
            </select>
            <div class="measurement-value" style="flex: 1; text-align: right; font-size: 14px;">
              ${
                selectedUnit === "sqm"
                  ? sqMeters.toFixed(2) + " m²"
                  : selectedUnit === "ha"
                  ? hectares.toFixed(2) + " ha"
                  : sqKilometers.toFixed(4) + " km²"
              }
            </div>
          </div>
        </div>
        <div class="popup-buttons mt-4 gap-2">
          <div class="flex justify-center mt-2 gap-10">
            <button class="bg-[#213555] text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-[#213555] transition">
              Save
            </button>
            <button class="delete-button bg-red-500 text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-red-500 transition">
              Delete
            </button>
          </div>
        </div>
      </div>
    `;
  };

  // Function to create circle popup content with both radius and area
  const createCirclePopup = (
    radius,
    area,
    selectedAreaUnit,
    selectedRadiusUnit
  ) => {
    const sqMeters = area;
    const hectares = area / 10000;
    const sqKilometers = area / 1000000;

    // Radius conversions
    const meters = radius;
    const kilometers = meters / 1000;

    return `
      <div class="popup-content">
        <h3 class="text-center text-lg font-semibold mb-4">Circle Measurements</h3>
        
        <!-- Radius Section -->
        <div style="margin-bottom: 16px;">
          <div style="font-weight: 600; margin-bottom: 4px;">Radius:</div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <select id="radiusUnitSelector" class="unit-selector" style="flex: 1; padding: 4px; border: 1px solid #ccc; border-radius: 4px;">
              <option value="m" ${
                selectedRadiusUnit === "m" ? "selected" : ""
              }>Meters</option>
              <option value="km" ${
                selectedRadiusUnit === "km" ? "selected" : ""
              }>Kilometers</option>
            </select>
            <div class="measurement-value" style="flex: 1; text-align: right; font-size: 14px;">
              ${
                selectedRadiusUnit === "m"
                  ? meters.toFixed(2) + " m"
                  : kilometers.toFixed(4) + " km"
              }
            </div>
          </div>
        </div>

        <!-- Area Section -->
        <div>
          <div style="font-weight: 600; margin-bottom: 4px;">Area:</div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <select id="areaUnitSelector" class="unit-selector" style="flex: 1; padding: 4px; border: 1px solid #ccc; border-radius: 4px;">
              <option value="sqm" ${
                selectedAreaUnit === "sqm" ? "selected" : ""
              }>Square Meters</option>
              <option value="ha" ${
                selectedAreaUnit === "ha" ? "selected" : ""
              }>Hectares</option>
              <option value="sqkm" ${
                selectedAreaUnit === "sqkm" ? "selected" : ""
              }>Square Kilometers</option>
            </select>
            <div class="measurement-value" style="flex: 1; text-align: right; font-size: 14px;">
              ${
                selectedAreaUnit === "sqm"
                  ? sqMeters.toFixed(2) + " m²"
                  : selectedAreaUnit === "ha"
                  ? hectares.toFixed(2) + " ha"
                  : sqKilometers.toFixed(4) + " km²"
              }
            </div>
          </div>
        </div>
        <div class="popup-buttons mt-6 gap-10">
          <div class="flex justify-center gap-10">
            <button class="bg-[#213555] text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-[#213555] transition">
              Save
            </button>
            <button class="delete-button bg-red-500 text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-red-500 transition" id="deleteShape">
              Delete
            </button>
          </div>
        </div>
      </div>
    `;
  };

  // Function to create point popup content
  const createPointPopup = (locationName, lat, lng) => {
    return `
      <div class="popup-content">
        <h3 class="text-[15px] text-justify text-[#1a2a44] font-bold">${locationName}</h3>
        <div class="flex justify-center gap-4">
          <p class="text-sm italic text-[#213555]"><span class="font-semibold">Latitude:</span> ${lat.toFixed(
            6
          )}</p>
          <p class="text-sm italic text-[#213555]"><span class="font-semibold">Longitude:</span> ${lng.toFixed(
            6
          )}</p>
        </div>
        <div class="flex justify-center gap-10">
          <button class="bg-[#213555] text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-[#213555] transition">
            Save
          </button>
          <button class="delete-button bg-red-500 text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-red-500 transition">
            Delete
          </button>
        </div>
      </div>
    `;
  };

  // Function to add event handlers for the popup buttons
  const setupPopupButtons = (layer) => {
    setTimeout(() => {
      const popup = layer.getPopup();
      if (!popup) return;

      const container = popup.getElement();
      if (!container) return;

      // Remove existing event listeners to prevent duplicates
      const oldSaveButton = container.querySelector(".save-button");
      const oldDeleteButton = container.querySelector(".delete-button");
      if (oldSaveButton) {
        const newSaveButton = oldSaveButton.cloneNode(true);
        oldSaveButton.parentNode.replaceChild(newSaveButton, oldSaveButton);
      }
      if (oldDeleteButton) {
        const newDeleteButton = oldDeleteButton.cloneNode(true);
        oldDeleteButton.parentNode.replaceChild(
          newDeleteButton,
          oldDeleteButton
        );
      }

      // Get fresh references to the buttons
      const saveButton = container.querySelector(".save-button");
      const deleteButton = container.querySelector(".delete-button");

      if (saveButton) {
        saveButton.addEventListener("click", () => {
          // Save the current layer to 
          setDrawingMode(null);
          layer.closePopup();
        });
      }

      if (deleteButton) {
        deleteButton.addEventListener("click", () => {
          drawnItemsRef.current.removeLayer(layer);
        });
      }

      // Set up measurement unit selectors
      const areaSelector = container.querySelector("#areaUnitSelector");
      const radiusSelector = container.querySelector("#radiusUnitSelector");
      const distanceSelector = container.querySelector("#unitSelector");

      if (areaSelector) {
        const newAreaSelector = areaSelector.cloneNode(true);
        areaSelector.parentNode.replaceChild(newAreaSelector, areaSelector);
        newAreaSelector.addEventListener("change", (event) => {
          const selectedUnit = event.target.value;
          let area;

          if (layer instanceof L.Circle) {
            area = Math.PI * layer.getRadius() * layer.getRadius();
          } else if (
            layer instanceof L.Polygon ||
            layer instanceof L.Rectangle
          ) {
            area = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]);
          }

          if (area) {
            const content =
              layer instanceof L.Circle
                ? createCirclePopup(
                    layer.getRadius(),
                    area,
                    selectedUnit,
                    radiusSelector?.value || "m"
                  )
                : createAreaPopup(area, selectedUnit);

            layer.setPopupContent(content);
            setupPopupButtons(layer);
          }
        });
      }

      if (radiusSelector) {
        const newRadiusSelector = radiusSelector.cloneNode(true);
        radiusSelector.parentNode.replaceChild(
          newRadiusSelector,
          radiusSelector
        );
        newRadiusSelector.addEventListener("change", (event) => {
          if (layer instanceof L.Circle) {
            const radius = layer.getRadius();
            const area = Math.PI * radius * radius;
            const content = createCirclePopup(
              radius,
              area,
              areaSelector?.value || "sqm",
              event.target.value
            );
            layer.setPopupContent(content);
            setupPopupButtons(layer);
          }
        });
      }

      if (distanceSelector) {
        const newDistanceSelector = distanceSelector.cloneNode(true);
        distanceSelector.parentNode.replaceChild(
          newDistanceSelector,
          distanceSelector
        );
        newDistanceSelector.addEventListener("change", (event) => {
          if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
            const latlngs = layer.getLatLngs();
            let totalDistance = 0;
            const segmentDistances = [];

            for (let i = 0; i < latlngs.length - 1; i++) {
              const distance = map.distance(latlngs[i], latlngs[i + 1]);
              segmentDistances.push(distance);
              totalDistance += distance;
            }

            const content = createDistancePopup(
              segmentDistances,
              totalDistance,
              event.target.value
            );
            layer.setPopupContent(content);
            setupPopupButtons(layer);
          }
        });
      }
    }, 100);
  };

  const handleToolClick = (mode) => {
    setDrawingMode(mode);
  };

  const handleLoadFromGeoServer = async () => {
    setIsLoading(true);
    setStatusMessage("Loading data from GeoServer...");
    
    try {
      const data = await fetchPolygonsFromGeoServer();
      if (data && data.features && data.features.length > 0) {
        loadGeoJSONOnMap(data);
      } else {
        setStatusMessage("No features found in GeoServer data");
      }
    } catch (error) {
      console.error("Error loading from GeoServer:", error);
      setStatusMessage(`Error loading data: ${error.message}`);
    } finally {
      setIsLoading(false);
      // Clear message after 5 seconds
      setTimeout(() => setStatusMessage(""), 5000);
    }
  };

  const handleImportGeoJSON = async (e) => {
    // Implementation for importing GeoJSON
    console.log("Import GeoJSON");
  };

  /**
   * Handle polygon form input changes
   * 
   * @param {Object} e - Event object
   */
  const handlePolygonFormChange = (e) => {
    const { name, value } = e.target;
    setPolygonFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  /**
   * Handle polygon form submission
   * 
   * @param {Object} e - Event object
   */
  const handlePolygonFormSubmit = async (e) => {
    e.preventDefault();
    
    if (!currentPolygon) {
      console.error("No polygon selected");
      return;
    }
    
    try {
      // Create a tooltip with the form data
      const tooltipContent = `
        <div class="tooltip-content p-2">
          <h4 class="font-bold mb-2">Polygon Information</h4>
          <p><strong>Location:</strong> ${polygonFormData.sitio}, ${polygonFormData.barangay}, ${polygonFormData.municipal}, ${polygonFormData.province}</p>
          <p><strong>Type:</strong> ${polygonFormData.type}</p>
          <p><strong>Proponent:</strong> ${polygonFormData.proponent}</p>
          <p><strong>Assessed By:</strong> ${polygonFormData.assessed_by || 'N/A'}</p>
          <p><strong>Index Code:</strong> ${polygonFormData.index_code || 'N/A'}</p>
        </div>
      `;
      
      // Bind tooltip to the polygon
      currentPolygon.bindTooltip(tooltipContent, {
        sticky: true,
        direction: 'top',
        opacity: 0.9,
        className: 'custom-tooltip'
      });
      
      // Update the drawn items data
      setDrawnItemsData(prevData => {
        return prevData.map(item => {
          if (item.layer === currentPolygon) {
            return {
              ...item,
              data: {
                ...item.data,
                formData: polygonFormData
              }
            };
          }
          return item;
        });
      });
      
      // Close the form
      setShowPolygonForm(false);
      
      // Show success message
      setStatusMessage("Polygon information updated. Hover over the polygon to see details. Click 'Save all to POSTGIS' to save permanently.");
      setTimeout(() => setStatusMessage(""), 5000);
      
    } catch (error) {
      console.error("Error updating polygon:", error);
      setStatusMessage(`Error: ${error.message}`);
      setTimeout(() => setStatusMessage(""), 5000);
    }
  };

  return (
    <div className="drawing-tools-container p-1 mx-3">
      {statusMessage && (
        <div className="status-message bg-blue-100 border-l-4 border-blue-500 text-blue-700 p-2 mb-2 rounded">
          {statusMessage}
        </div>
      )}
      <div className="flex flex-row gap-1">
        <button
          onClick={() => handleToolClick("point")}
          className={`p-2 rounded-lg hover:bg-gray-100 ${
            drawingMode === "point" ? "bg-gray-200" : ""
          }`}
          title="Draw Point"
        >
          <IoLocationSharp />
        </button>
        <button
          onClick={() => handleToolClick("line")}
          className={`p-2 rounded-lg hover:bg-gray-100 ${
            drawingMode === "line" ? "bg-gray-200" : ""
          }`}
          title="Draw Line"
        >
          <TbLine />
        </button>
        <button
          onClick={() => handleToolClick("polygon")}
          className={`p-2 rounded-lg hover:bg-gray-100 ${
            drawingMode === "polygon" ? "bg-gray-200" : ""
          }`}
          title="Draw Polygon"
        >
          <TbPolygon />
        </button>
        <button
          onClick={() => handleToolClick("rectangle")}
          className={`p-2 rounded-lg hover:bg-gray-100 ${
            drawingMode === "rectangle" ? "bg-gray-200" : ""
          }`}
          title="Draw Rectangle"
        >
          <IoSquareOutline />
        </button>
        <button
          onClick={() => handleToolClick("circle")}
          className={`p-2 rounded-lg hover:bg-gray-100 ${
            drawingMode === "circle" ? "bg-gray-200" : ""
          }`}
          title="Draw Circle"
        >
          <IoEllipseOutline />
        </button>
        <button
          onClick={() => {
            if (drawnItemsRef.current) {
              drawnItemsRef.current.clearLayers();
            }
          }}
          className="p-2 rounded-lg bg-red-500 hover:bg-red-600 text-white"
          title="Clear All Drawings"
        >
          <IoTrashOutline />
        </button>
        
        {/* GeoServer Load Button */}
        <button
          onClick={handleLoadFromGeoServer}
          className={`p-2 rounded-lg ${isLoading ? 'bg-blue-300' : 'bg-blue-500 hover:bg-blue-600'} text-white`}
          disabled={isLoading}
          title="Load from GeoServer"
        >
          <IoCloudDownloadOutline />
        </button>
        
        {/* Save to PostGIS Button */}
        <button
          onClick={saveAllToPostGIS}
          className={`p-2 rounded-lg bg-green-500 hover:bg-green-600 text-white`}
          title="Save All to PostGIS"
        >
          <IoSaveOutline />
        </button>
        
        {/* Status message display */}
        {statusMessage && (
          <div className="status-message bg-gray-100 text-gray-800 p-2 rounded-lg text-sm mt-2">
            {statusMessage}
          </div>
        )}
      </div>
      {showPolygonForm && (
        <div className="polygon-form-popup fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Polygon Details</h3>
            <form onSubmit={handlePolygonFormSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Sitio:
                    <input 
                      type="text" 
                      name="sitio" 
                      value={polygonFormData.sitio} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Barangay:
                    <input 
                      type="text" 
                      name="barangay" 
                      value={polygonFormData.barangay} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                      required
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Municipal:
                    <input 
                      type="text" 
                      name="municipal" 
                      value={polygonFormData.municipal} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                      required
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Province:
                    <input 
                      type="text" 
                      name="province" 
                      value={polygonFormData.province} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                      required
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Proponent:
                    <input 
                      type="text" 
                      name="proponent" 
                      value={polygonFormData.proponent} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Type:
                    <select 
                      name="type" 
                      value={polygonFormData.type} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    >
                      <option value="User Submitted">User Submitted</option>
                      <option value="Mining">Mining</option>
                      <option value="Quarry">Quarry</option>
                      <option value="Sand and Gravel">Sand and Gravel</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Assessed By:
                    <input 
                      type="text" 
                      name="assessed_by" 
                      value={polygonFormData.assessed_by} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Index Code:
                    <input 
                      type="text" 
                      name="index_code" 
                      value={polygonFormData.index_code} 
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                    />
                  </label>
                </div>
              </div>
              
              <div className="flex justify-end space-x-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => {
                    setShowPolygonForm(false);
                    setCurrentPolygon(null);
                  }}
                  className="px-4 py-2 bg-gray-300 text-gray-800 rounded hover:bg-gray-400"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Save Polygon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DrawingTools;
