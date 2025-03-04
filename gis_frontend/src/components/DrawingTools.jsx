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
import "leaflet-geometryutil"; // Import GeometryUtil for area calculations
import { useDrawing } from "../context/DrawingContext";
import {
  IoLocationSharp,
  IoSquareOutline,
  IoEllipseOutline,
  IoTriangleOutline,
  IoSaveOutline,
  IoCloudDownloadOutline,
  IoCloudUploadOutline,
  IoTrashOutline,
  IoClose,
} from "react-icons/io5";
import { TbLine, TbPolygon } from "react-icons/tb";
import { v4 as uuidv4 } from "uuid";

// Create a global reference to the drawnItems layer group
// This will be accessible by other components
window.drawnItemsLayerGroup = null;

/**
 * Function to calculate area of a polygon with high precision
 * Uses Leaflet's GeometryUtil for geodesic area calculation
 *
 * @param {L.Polygon} layer - Polygon layer to calculate area for
 * @returns {String} Formatted area value
 */
const calculateArea = (layer) => {
  try {
    // Get the coordinates of the polygon
    const latlngs = layer.getLatLngs()[0];

    // Use Leaflet's GeometryUtil for geodesic area calculation
    const areaInSquareMeters = L.GeometryUtil.geodesicArea(latlngs);

    // Return the raw value for precise calculations
    return areaInSquareMeters.toString();
  } catch (error) {
    console.error("Error calculating area:", error);
    return "0";
  }
};

/**
 * Function to calculate perimeter of a polygon with high precision
 *
 * @param {L.Polygon} layer - Polygon layer to calculate perimeter for
 * @returns {String} Formatted perimeter value
 */
const calculatePerimeter = (layer) => {
  try {
    // Get the coordinates of the polygon
    const latlngs = layer.getLatLngs()[0];

    // Calculate perimeter by summing distances between consecutive points
    let perimeter = 0;
    for (let i = 0; i < latlngs.length; i++) {
      const j = (i + 1) % latlngs.length; // Get next point, wrapping to first point
      perimeter += latlngs[i].distanceTo(latlngs[j]);
    }

    // Return the raw value for precise calculations
    return perimeter.toString();
  } catch (error) {
    console.error("Error calculating perimeter:", error);
    return "0";
  }
};

/**
 * Calculate area and perimeter for a circle with high precision
 *
 * @param {L.Circle} circle - Circle layer to calculate for
 * @returns {Object} Object with area and perimeter values
 */
const calculateCircleMetrics = (circle) => {
  try {
    const radius = circle.getRadius();

    // Calculate area (πr²)
    const area = Math.PI * radius * radius;

    // Calculate perimeter (2πr)
    const perimeter = 2 * Math.PI * radius;

    return {
      area: area.toString(),
      perimeter: perimeter.toString(),
    };
  } catch (error) {
    console.error("Error calculating circle metrics:", error);
    return {
      area: "0",
      perimeter: "0",
    };
  }
};

/**
 * Function to calculate the length of a polyline
 *
 * @param {L.Polyline} polyline - Polyline to calculate length for
 * @returns {string} Length in meters as a string
 */
const calculatePolylineLength = (polyline) => {
  try {
    // Get the coordinates of the polyline
    const latlngs = polyline.getLatLngs();

    // Calculate length by summing distances between consecutive points
    let length = 0;
    for (let i = 0; i < latlngs.length - 1; i++) {
      length += latlngs[i].distanceTo(latlngs[i + 1]);
    }

    // Return the raw value in meters for precise calculations
    return length.toString();
  } catch (error) {
    console.error("Error calculating polyline length:", error);
    return "0";
  }
};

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
    index_code: "",
  });

  // State for storing all drawn items with their data
  const [drawnItemsData, setDrawnItemsData] = useState([]);

  // State to track unsaved changes
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  /**
   * Fetch polygons from GeoServer via backend proxy
   *
   * @returns {Object} GeoJSON data
   */
  const fetchPolygonsFromGeoServer = async () => {
    // Use the backend proxy endpoint to avoid CORS issues
    const proxyUrl = `${
      import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
    }/api/geoserver-wfs/`;

    try {
      setStatusMessage("Loading data from GeoServer...");

      // Create WFS GetFeature request XML that includes both polygons and circles
      const wfsRequest = `
        <wfs:GetFeature service="WFS" version="1.1.0" 
          xmlns:wfs="http://www.opengis.net/wfs" 
          xmlns:gml="http://www.opengis.net/gml" 
          xmlns:ogc="http://www.opengis.net/ogc">
          <wfs:Query typeName="your_layer" srsName="EPSG:32651">
            <ogc:Filter>
              <ogc:Or>
                <!-- Get polygons -->
                <ogc:PropertyIsEqualTo>
                  <ogc:PropertyName>geometry_type</ogc:PropertyName>
                  <ogc:Literal>Polygon</ogc:Literal>
                </ogc:PropertyIsEqualTo>
                <!-- Get circles -->
                <ogc:PropertyIsEqualTo>
                  <ogc:PropertyName>geometry_type</ogc:PropertyName>
                  <ogc:Literal>Circle</ogc:Literal>
                </ogc:PropertyIsEqualTo>
              </ogc:Or>
            </ogc:Filter>
          </wfs:Query>
        </wfs:GetFeature>
        `;

      // Send the WFS request to the backend proxy
      const response = await fetch(proxyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/xml",
        },
        body: wfsRequest,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Error response:", errorText);
        throw new Error(
          `Failed to fetch geometries from GeoServer: ${response.statusText}`
        );
      }

      const data = await response.json();
      console.log("Fetched GeoJSON data:", data);
      setStatusMessage("Data loaded successfully");

      // Process the GeoJSON data
      processGeoServerData(data);

      // Clear status message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);

      return data;
    } catch (error) {
      console.error("Error fetching geometries:", error);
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
        year: now.getFullYear(),
      };

      console.log("Saving polygon data:", polygonData);

      // Send data to backend
      setStatusMessage("Saving polygon to database...");
      const response = await fetch(
        `${
          import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
        }/api/save-polygon/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(polygonData),
        }
      );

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
   * Format coordinates to a readable string
   *
   * @param {Array} latlngs - Array of LatLng objects
   * @returns {String} Formatted coordinates
   */
  const formatCoordinates = (latlngs) => {
    try {
      // For polygons, we'll just show the first 3 points and indicate if there are more
      const coordsToShow = latlngs.slice(0, 3);
      let coordString = coordsToShow
        .map((coord) => `[${coord.lat.toFixed(6)}, ${coord.lng.toFixed(6)}]`)
        .join(", ");

      if (latlngs.length > 3) {
        coordString += `, ... (${latlngs.length} points total)`;
      }

      return coordString;
    } catch (error) {
      console.error("Error formatting coordinates:", error);
      return "N/A";
    }
  };

  /**
   * Load GeoJSON data onto the map
   *
   * @param {Object} geojson - GeoJSON data to load
   */
  const loadGeoJSONOnMap = (geojson) => {
    if (!geojson || !map) {
      console.error("Invalid GeoJSON data or map not initialized");
      setStatusMessage("Error: Invalid GeoJSON data");
      return;
    }

    if (!geojson.features) {
      console.error("GeoJSON data missing features array", geojson);
      setStatusMessage("Error: Invalid GeoJSON format (missing features)");
      return;
    }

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
          weight: 3,
        },
        onEachFeature: (feature, layer) => {
          // Add popups with properties
          if (feature.properties) {
            // Log the feature properties to see what's available
            console.log("Feature properties:", feature.properties);

            // Get area and perimeter for formatting - check for common field names in shapefiles
            const area =
              feature.properties.Area ||
              feature.properties.area ||
              feature.properties.SHAPE_AREA ||
              feature.properties.Shape_Area ||
              feature.properties.shape_area ||
              feature.properties.AREA ||
              "";

            const perimeter =
              feature.properties.Perimeter ||
              feature.properties.perimeter ||
              feature.properties.SHAPE_LEN ||
              feature.properties.SHAPE_LENGTH ||
              feature.properties.Shape_Leng ||
              feature.properties.shape_length ||
              feature.properties.LENGTH ||
              "";

            // We'll bind the popup after the layer is added to the map to avoid the getCenter error
            // Store the feature properties to use later
            layer._popupProperties = {
              area,
              perimeter,
              feature,
            };
          }
        },
      });

      // Check if the GeoJSON layer has any layers
      if (geoJsonLayer.getLayers().length === 0) {
        console.warn("GeoJSON data contains no valid geometries");
        setStatusMessage(
          "Warning: No valid geometries found in the uploaded file"
        );
        return;
      }

      // Add each feature to the GeoServer layer group
      geoJsonLayer.eachLayer((layer) => {
        // Add area and coordinates for polygons
        if (layer instanceof L.Polygon && layer.feature) {
          // Calculate area if not already present
          if (
            !layer.feature.properties.area &&
            !layer.feature.properties.Area &&
            !layer.feature.properties.SHAPE_AREA &&
            !layer.feature.properties.Shape_Area &&
            !layer.feature.properties.shape_area &&
            !layer.feature.properties.AREA
          ) {
            const area = calculateArea(layer);
            layer.feature.properties.Area = area;
          }

          // Get coordinates if not already present
          if (!layer.feature.properties.coordinates) {
            const latlngs = layer.getLatLngs()[0];
            layer.feature.properties.coordinates = formatCoordinates(latlngs);
          }

          // Calculate perimeter if not already present
          if (
            !layer.feature.properties.perimeter &&
            !layer.feature.properties.Perimeter &&
            !layer.feature.properties.SHAPE_LEN &&
            !layer.feature.properties.SHAPE_LENGTH &&
            !layer.feature.properties.Shape_Leng &&
            !layer.feature.properties.shape_length &&
            !layer.feature.properties.LENGTH
          ) {
            const perimeter = calculatePerimeter(layer);
            layer.feature.properties.Perimeter = perimeter;
          }
        }

        // Add the layer to the GeoServer layers group
        geoServerLayersRef.current.addLayer(layer);

        // Now that the layer is added to the map, we can safely get its center and bind the popup
        if (layer._popupProperties) {
          const { area, perimeter, feature } = layer._popupProperties;

          // Get center coordinates for the polygon - now safe because layer is added to map
          const center = layer.getCenter
            ? layer.getCenter()
            : layer.getLatLngs && layer.getLatLngs()[0]
            ? L.polygon(layer.getLatLngs()[0]).getBounds().getCenter()
            : { lat: 0, lng: 0 };

          // Create popup content with the exact format requested
          const popupContent = `<div class="popup-content p-3">
            <p><strong>Shape Leng:</strong> ${
              perimeter ? parseFloat(perimeter).toFixed(8) : "N/A"
            }</p>
            <p><strong>Shape Area:</strong> ${
              area ? parseFloat(area).toFixed(7) : "N/A"
            }</p>
            <p><strong>Sitio:</strong> ${
              feature.properties.Sitio ||
              feature.properties.sitio ||
              feature.properties.SITIO ||
              "N/A"
            }</p>
            <p><strong>Barangay:</strong> ${
              feature.properties.Barangay ||
              feature.properties.barangay ||
              feature.properties.BARANGAY ||
              "N/A"
            }</p>
            <p><strong>Municipali:</strong> ${
              feature.properties.Municipali ||
              feature.properties.municipal ||
              feature.properties.MUNICIPALI ||
              feature.properties.MUNICIPALITY ||
              "N/A"
            }</p>
            <p><strong>AssessedBy:</strong> ${
              feature.properties.AssessedBy ||
              feature.properties.assessed_by ||
              feature.properties.ASSESSEDBY ||
              "N/A"
            }</p>
            <p><strong>Index Code:</strong> ${
              feature.properties.Index_Code ||
              feature.properties.index_code ||
              feature.properties.INDEX_CODE ||
              "N/A"
            }</p>
            <p><strong>Proponent:</strong> ${
              feature.properties.Proponent ||
              feature.properties.proponent ||
              feature.properties.PROPONENT ||
              "N/A"
            }</p>
            <p><strong>Prov:</strong> ${
              feature.properties.Prov ||
              feature.properties.province ||
              feature.properties.PROV ||
              feature.properties.PROVINCE ||
              "N/A"
            }</p>
            <p><strong>Type:</strong> ${
              feature.properties.Type ||
              feature.properties.type ||
              feature.properties.TYPE ||
              "N/A"
            }</p>
            <p><strong>Lat:</strong> ${center.lat.toFixed(11)}</p>
            <p><strong>Long:</strong> ${center.lng.toFixed(9)}</p>
            <p style="margin-top: 10px; text-align: center;"><a href="#" id="add-info-link" style="color: #213555; text-decoration: underline; cursor: pointer; font-weight: bold;">Add Information</a></p>
          </div>`;

          layer.bindPopup(popupContent);

          // Clean up the temporary property
          delete layer._popupProperties;
        }
      });

      // Fit the map to the GeoJSON bounds if there are features
      if (geojson.features.length > 0) {
        try {
          map.fitBounds(geoServerLayersRef.current.getBounds());
        } catch (e) {
          console.warn("Could not fit bounds to features:", e);
          // If fitting bounds fails, try to center on the first feature
          if (geoJsonLayer.getLayers()[0]) {
            const firstLayer = geoJsonLayer.getLayers()[0];
            if (firstLayer.getLatLng) {
              map.setView(firstLayer.getLatLng(), 12);
            } else if (firstLayer.getCenter) {
              map.setView(firstLayer.getCenter(), 12);
            }
          }
        }
      }

      console.log(`Loaded ${geojson.features.length} features onto the map`);
      setStatusMessage(
        `Successfully loaded ${geojson.features.length} features from uploaded file`
      );

      // Clear status message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
    } catch (error) {
      console.error("Error loading GeoJSON on map:", error);
      setStatusMessage(`Error loading data: ${error.message}`);

      // Clear status message after 10 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 10000);
    }
  };

  /**
   * Save drawings to localStorage
   * Saves all drawn items with their styles and properties
   */
  const saveDrawingsToLocalStorage = () => {
    if (!drawnItemsRef.current) return;

    const layers = [];

    drawnItemsRef.current.eachLayer((layer) => {
      try {
        // Skip layers without feature data
        if (!layer.feature) return;

        // Get the GeoJSON representation
        const geoJson = layer.toGeoJSON();

        // Make sure properties are preserved
        if (layer.feature.properties) {
          geoJson.properties = layer.feature.properties;

          // Save style information if available
          if (layer.options) {
            geoJson.properties.style = {
              color: layer.options.color || "#3388ff",
              weight: layer.options.weight || 3,
              opacity: layer.options.opacity || 1,
              fillOpacity: layer.options.fillOpacity || 0.2,
              fillColor:
                layer.options.fillColor || layer.options.color || "#3388ff",
            };
          }
        }

        // Make sure we have an ID
        if (!geoJson.properties.id) {
          geoJson.properties.id = uuidv4();
        }

        // Save popup content if available
        if (layer.getPopup()) {
          const popupContent = layer.getPopup().getContent();
          geoJson.properties.popupContent = popupContent;
        }

        layers.push(geoJson);
      } catch (error) {
        console.error("Error saving layer to localStorage:", error);
      }
    });

    // Save to localStorage
    localStorage.setItem("drawnItems", JSON.stringify(layers));
    console.log(`Saved ${layers.length} drawn items to localStorage`);

    // Dispatch an event to notify other components that localStorage has been updated
    // This is needed because the storage event only fires for other tabs
    const event = new CustomEvent("localStorageUpdated", {
      detail: { key: "drawnItems" },
    });
    document.dispatchEvent(event);

    // Set hasUnsavedChanges to false since we just saved
    setHasUnsavedChanges(false);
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

  // Listen for GIS file upload events
  useEffect(() => {
    const handleGeoFileUploaded = async (event) => {
      const data = event.detail;

      try {
        setIsLoading(true);
        setStatusMessage("Loading uploaded GIS data...");

        if (data && data.geojson) {
          // If the backend returns GeoJSON directly
          loadGeoJSONOnMap(data.geojson);
        } else if (data && data.url) {
          // If the backend returns a URL to the GeoJSON
          const response = await fetch(data.url);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch GeoJSON from URL: ${response.statusText}`
            );
          }
          const geojson = await response.json();
          loadGeoJSONOnMap(geojson);
        } else {
          // If we need to fetch from GeoServer
          const geojson = await fetchPolygonsFromGeoServer();
          loadGeoJSONOnMap(geojson);
        }

        setStatusMessage("GIS data loaded successfully");
      } catch (error) {
        console.error("Error loading GIS data:", error);
        setStatusMessage(`Error: ${error.message}`);

        // Clear error message after 5 seconds
        setTimeout(() => {
          setStatusMessage("");
        }, 5000);

        throw error;
      } finally {
        setIsLoading(false);
        // Clear message after 5 seconds
        setTimeout(() => setStatusMessage(""), 5000);
      }
    };

    document.addEventListener("geoFileUploaded", handleGeoFileUploaded);
    return () => {
      document.removeEventListener("geoFileUploaded", handleGeoFileUploaded);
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
          showLength: true,
          showRadius: true,
          showArea: true,
        });
        break;
      case "line":
        drawingTool = new L.Draw.Polyline(map, {
          shapeOptions: {
            color: "#E52020",
            weight: 5,
          },
          showLength: true,
          showRadius: true,
          showArea: true,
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
            color: "#E52020",
            fillColor: "#FB4141",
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
            color: "#E52020",
            fillColor: "#FB4141",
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

    // Create a feature group to store drawn items
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

    // Set the global reference for other components to access
    window.drawnItemsLayerGroup = drawnItems;

    // Create a feature group for GeoServer layers
    const geoServerLayers = new L.FeatureGroup();
    map.addLayer(geoServerLayers);
    geoServerLayersRef.current = geoServerLayers;

    console.log("Setting up draw:created event listener");
    map.on(L.Draw.Event.CREATED, handleDrawCreated);

    // Restore drawn items from localStorage
    const savedItems = localStorage.getItem("drawnItems");
    if (savedItems) {
      try {
        const items = JSON.parse(savedItems);
        console.log(`Restoring ${items.length} drawn items from localStorage`);

        items.forEach((item) => {
          let actualLayer;

          // Handle different geometry types appropriately
          if (
            item.geometry.type === "Point" &&
            item.properties &&
            item.properties.radius
          ) {
            // This is a circle - create it directly instead of using GeoJSON
            const center = L.latLng(
              item.geometry.coordinates[1],
              item.geometry.coordinates[0]
            );
            const radius = parseFloat(
              item.properties.radius.replace(/[^\d.]/g, "")
            );

            // Create the circle with the saved style
            const style = item.properties.style || {
              color: "#E52020",
              fillColor: "#FB4141",
              fillOpacity: 0.5,
            };

            actualLayer = new L.Circle(center, {
              radius: radius,
              ...style,
            });

            // Set feature properties
            actualLayer.feature = {
              type: "Feature",
              properties: item.properties || {},
            };

            // Make sure we have the radius property
            if (!actualLayer.feature.properties.radius) {
              actualLayer.feature.properties.radius = radius.toFixed(2) + " m";
            }

            // Calculate circle metrics
            let circleMetrics;

            // Calculate circle circumference (Shape Length) if not present
            if (!actualLayer.feature.properties.Perimeter) {
              circleMetrics = calculateCircleMetrics(actualLayer);
              actualLayer.feature.properties.Perimeter =
                circleMetrics.perimeter;
            }

            // Calculate circle area (Shape Area) if not present
            if (!actualLayer.feature.properties.Area) {
              if (!circleMetrics) {
                circleMetrics = calculateCircleMetrics(actualLayer);
              }
              actualLayer.feature.properties.Area = circleMetrics.area;
            }
          } else if (item.geometry.type === "LineString") {
            // This is a polyline - create it directly
            const latlngs = item.geometry.coordinates.map((coord) =>
              L.latLng(coord[1], coord[0])
            );

            // Create the polyline with the saved style
            const style = item.properties.style || {
              color: "#E52020",
              weight: 5,
            };

            actualLayer = new L.Polyline(latlngs, style);

            // Set feature properties
            actualLayer.feature = {
              type: "Feature",
              properties: item.properties || {},
            };

            // Calculate length if not present
            if (!actualLayer.feature.properties.length) {
              let length = 0;
              for (let i = 0; i < latlngs.length - 1; i++) {
                length += map.distance(latlngs[i], latlngs[i + 1]);
              }

              const formattedLength =
                length >= 1000
                  ? (length / 1000).toFixed(2) + " km"
                  : length.toFixed(2) + " m";

              actualLayer.feature.properties.length = formattedLength;
            }
          } else {
            // For other geometry types, use GeoJSON parser
            const layer = L.geoJSON(item);

            // Extract the actual layer from the GeoJSON layer group
            layer.eachLayer((l) => {
              actualLayer = l;
            });

            // Apply stored style if available
            if (item.properties && item.properties.style) {
              actualLayer.setStyle(item.properties.style);
            }

            // Make sure the feature property is set
            actualLayer.feature = {
              type: "Feature",
              properties: item.properties || {},
            };

            // Add area and coordinates for polygons and rectangles if not already present
            if (
              (item.geometry.type === "Polygon" ||
                actualLayer instanceof L.Polygon) &&
              !actualLayer.feature.properties.Area
            ) {
              // Calculate area
              const area = calculateArea(actualLayer);
              actualLayer.feature.properties.Area = area;

              // Get coordinates if not already present
              if (!actualLayer.feature.properties.coordinates) {
                const latlngs = actualLayer.getLatLngs()[0];
                actualLayer.feature.properties.coordinates =
                  formatCoordinates(latlngs);
              }

              // Calculate perimeter if not already present
              if (!actualLayer.feature.properties.Perimeter) {
                const perimeter = calculatePerimeter(actualLayer);
                actualLayer.feature.properties.Perimeter = perimeter;
              }
            }

            // Handle polylines (but not polygons)
            if (
              (item.geometry.type === "LineString" ||
                (actualLayer instanceof L.Polyline &&
                  !(actualLayer instanceof L.Polygon))) &&
              !actualLayer.feature.properties.length
            ) {
              // Calculate length
              const length = calculatePolylineLength(actualLayer);
              actualLayer.feature.properties.length = length;

              // Get coordinates if not already present
              if (!actualLayer.feature.properties.coordinates) {
                const latlngs = actualLayer.getLatLngs();
                actualLayer.feature.properties.coordinates =
                  formatCoordinates(latlngs);
              }
            }
          }

          if (actualLayer) {
            // Get center coordinates for the shape
            let center;
            if (
              actualLayer instanceof L.Circle ||
              actualLayer instanceof L.Marker
            ) {
              center = actualLayer.getLatLng();
            } else if (actualLayer instanceof L.Polyline) {
              // For polylines, use the middle point or calculate center of bounds
              const bounds = actualLayer.getBounds();
              center = bounds.getCenter();
            } else if (actualLayer instanceof L.Polygon) {
              // For polygons, calculate center
              center = L.polygon(actualLayer.getLatLngs()[0])
                .getBounds()
                .getCenter();
            } else {
              center = { lat: 0, lng: 0 };
            }

            // Get area and perimeter for formatting
            const area = actualLayer.feature.properties.Area || "";
            const perimeter = actualLayer.feature.properties.Perimeter || "";

            // Create popup content with the exact format requested
            const popupContent = createPopupContent(actualLayer);

            // Bind popup
            actualLayer.bindPopup(popupContent);

            // Add event listener to the "Add Information" link after popup is opened
            actualLayer.on("popupopen", () => {
              setTimeout(() => {
                const addInfoLink = document.getElementById("add-info-link");
                if (addInfoLink) {
                  addInfoLink.addEventListener("click", (e) => {
                    e.preventDefault();
                    console.log("Add information link clicked");
                    // Show the form
                    setCurrentPolygon(actualLayer);
                    setShowPolygonForm(true);
                    // Close the popup
                    actualLayer.closePopup();
                  });
                }
              }, 100);
            });

            // Add the layer to the drawn items layer
            drawnItemsRef.current.addLayer(actualLayer);
          }
        });
      } catch (error) {
        console.error("Error restoring drawn items from localStorage:", error);
      }
    }

    // Listen for drawing deleted events from LayersControl
    const handleDrawingDeleted = (event) => {
      const { id } = event.detail;
      console.log(`Drawing deleted event received for id: ${id}`);

      if (drawnItemsRef.current) {
        // Find and remove the layer with the matching id
        drawnItemsRef.current.eachLayer((layer) => {
          if (
            layer.feature &&
            layer.feature.properties &&
            layer.feature.properties.id === id
          ) {
            drawnItemsRef.current.removeLayer(layer);
            // Update localStorage after removal
            saveDrawingsToLocalStorage();
          }
        });
      }
    };

    document.addEventListener("drawingDeletedEvent", handleDrawingDeleted);

    // Clean up on unmount
    return () => {
      // Remove event listener
      map.off(L.Draw.Event.CREATED, handleDrawCreated);
      document.removeEventListener("drawingDeletedEvent", handleDrawingDeleted);

      if (drawingLayerRef.current) {
        drawingLayerRef.current.disable();
      }
    };
  }, [map]);

  useEffect(() => {
    // Function to handle beforeunload event
    const handleBeforeUnload = (e) => {
      // Check if there are unsaved changes
      if (hasUnsavedChanges) {
        // Standard way of showing a confirmation dialog before page unload
        const message =
          "You have unsaved drawings on the map. Are you sure you want to leave? Your changes may be lost.";
        e.returnValue = message; // Standard for most browsers
        return message; // For some older browsers
      }
    };

    // Add event listener for beforeunload
    window.addEventListener("beforeunload", handleBeforeUnload);

    // Clean up the event listener on component unmount
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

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
  const handleDrawCreated = (e) => {
    const layer = e.layer;
    const type = e.layerType;
    console.log(`Draw created: ${type}`, layer);

    // Generate a unique ID for this drawn item
    const uniqueId = uuidv4();

    // Initialize feature property if not exists
    if (!layer.feature) {
      layer.feature = {};
    }

    // Set up GeoJSON feature properties
    layer.feature = {
      type: "Feature",
      properties: {
        id: uniqueId,
        type: type.charAt(0).toUpperCase() + type.slice(1),
        createdAt: new Date().toISOString(),
      },
    };

    // For polygons, calculate area and perimeter
    if (type === "polygon" || type === "rectangle") {
      // Calculate area
      const area = calculateArea(layer);
      layer.feature.properties.Area = area;

      // Get coordinates
      const latlngs = layer.getLatLngs()[0];
      layer.feature.properties.coordinates = formatCoordinates(latlngs);

      // Calculate perimeter
      const perimeter = calculatePerimeter(layer);
      layer.feature.properties.Perimeter = perimeter;
    }

    // Add coordinates for polylines
    if (type === "polyline") {
      const latlngs = layer.getLatLngs();
      layer.feature.properties.coordinates = formatCoordinates(latlngs);

      // Calculate length
      const length = calculatePolylineLength(layer);
      layer.feature.properties.length = length;
    }

    // Add coordinates for markers and circles
    if (type === "marker") {
      const latlng = layer.getLatLng();
      layer.feature.properties.coordinates = `[${latlng.lat.toFixed(
        6
      )}, ${latlng.lng.toFixed(6)}]`;
      
      // Ensure marker is properly added to the map
      if (!map.hasLayer(layer)) {
        map.addLayer(layer);
      }
      
      // Add to drawnItemsData for tracking
      setDrawnItemsData((prev) => [
        ...prev,
        {
          id: uniqueId,
          type: type,
          layer: layer,
          saved: false,
        },
      ]);
      
      // Get location name asynchronously and update the popup when available
      (async () => {
        try {
          // Create and bind the initial popup with "Fetching location..." message
          const initialContent = createPopupContent(layer);
          layer.bindPopup(initialContent);
          
          // Fetch the location name
          const locationName = await getLocationName(latlng.lat, latlng.lng);
          if (locationName) {
            // Store the location name in the feature properties
            layer.feature.properties.locationName = locationName;
            
            // Update the popup content
            const updatedContent = createPopupContent(layer);
            layer.setPopupContent(updatedContent);
            
            console.log("Updated marker popup with location:", locationName);
          }
        } catch (error) {
          console.error("Error getting location name:", error);
          // Set a fallback location name
          layer.feature.properties.locationName = "Location unavailable";
          const updatedContent = createPopupContent(layer);
          layer.setPopupContent(updatedContent);
        }
      })();
    }

    if (type === "circle") {
      const center = layer.getLatLng();
      const radius = layer.getRadius();
      layer.feature.properties.coordinates = `Center: [${center.lat.toFixed(
        6
      )}, ${center.lng.toFixed(6)}]`;
      layer.feature.properties.radius = radius.toFixed(2) + " m";

      // Calculate circle metrics using the dedicated function
      const circleMetrics = calculateCircleMetrics(layer);
      
      // Set the properties directly from the calculated metrics
      layer.feature.properties.Perimeter = circleMetrics.perimeter;
      layer.feature.properties.Area = circleMetrics.area;
      
      // Store the radius explicitly to ensure it's preserved
      layer.feature.properties._isCircle = true;
      layer.feature.properties._radius = radius;
      
      // Add to drawnItemsData for tracking
      setDrawnItemsData((prev) => [
        ...prev,
        {
          id: uniqueId,
          type: type,
          layer: layer,
          saved: false,
        },
      ]);
    }
    
    // Set unsaved changes flag to true
    setHasUnsavedChanges(true);

    // Create popup with feature information format - except for markers which handle their own popups
    if (type !== "marker") {
      // Get center coordinates for the polygon
      const center =
        type === "polygon" || type === "rectangle"
          ? L.polygon(layer.getLatLngs()[0]).getBounds().getCenter()
          : layer.getLatLng
          ? layer.getLatLng()
          : { lat: 0, lng: 0 };

      // Get area and perimeter for formatting
      const area = layer.feature.properties.Area || "";
      const perimeter = layer.feature.properties.Perimeter || "";

      // Create popup content with the exact format requested
      const popupContent = createPopupContent(layer);

      // Bind popup
      layer.bindPopup(popupContent);

      // Add event listener to the "Add Information" link after popup is opened
      layer.on("popupopen", () => {
        setTimeout(() => {
          const addInfoLink = document.getElementById("add-info-link");
          if (addInfoLink) {
            addInfoLink.addEventListener("click", (e) => {
              e.preventDefault();
              console.log("Add information link clicked");
              // Show the form
              setCurrentPolygon(layer);
              setShowPolygonForm(true);
              // Close the popup
              layer.closePopup();
            });
          }
        }, 100);
      });
    }
    
    // Apply styling based on shape type
    let styleOptions = {};
    if (type === "polyline") {
      styleOptions = {
        color: "#E52020",
        weight: 5,
      };
    } else if (type === "polygon" || type === "rectangle") {
      styleOptions = {
        color: "#E52020",
        fillColor: "#FB4141",
        fillOpacity: 0.5,
        weight: 3,
      };
      layer.on("mouseout", () => {
        layer.setStyle({
          fillOpacity: 0.5,
        });
      });
    } else if (type === "circle") {
      styleOptions = {
        color: "#E52020",
        fillColor: "#FB4141",
        fillOpacity: 0.5,
      };
    }

    // Apply the style (only for layers that support setStyle)
    if (type !== "marker" && typeof layer.setStyle === 'function') {
      layer.setStyle(styleOptions);
    }

    // Store style information in feature properties for persistence
    layer.feature.properties.style = styleOptions;

    // Add the layer to the drawn items layer
    drawnItemsRef.current.addLayer(layer);
    
    // For circles and markers, ensure they're properly added to the map and feature group
    if (type === "circle" || type === "marker") {
      // Make sure the layer is visible and properly added to the map
      if (!map.hasLayer(layer)) {
        map.addLayer(layer);
      }
      
      // Ensure the layer is in the drawn items layer group
      if (!drawnItemsRef.current.hasLayer(layer)) {
        drawnItemsRef.current.addLayer(layer);
      }
      
      // For debugging
      console.log(`Added ${type} to map and layer group. Layer is visible:`, map.hasLayer(layer));
      console.log(`${type} is in drawn items:`, drawnItemsRef.current.hasLayer(layer));
    }

    // Save to localStorage to persist drawn items
    saveDrawingsToLocalStorage();

    // Reset drawing mode after drawing is complete
    setDrawingMode(null);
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
            index_code: "",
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
            index_code: formData.index_code,
          };

          console.log("Saving polygon data:", polygonData);

          // Send data to backend
          setStatusMessage("Saving polygon to database...");
          const response = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
            }/api/save-polygon/`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify(polygonData),
            }
          );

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
            <p><strong>Shape Leng:</strong> ${
              item.data.perimeter
                ? parseFloat(item.data.perimeter).toFixed(8)
                : "N/A"
            }</p>
            <p><strong>Shape Area:</strong> ${
              item.data.area ? parseFloat(item.data.area).toFixed(7) : "N/A"
            }</p>
            <p><strong>Barangay:</strong> ${formData.barangay}</p>
            <p><strong>Municipali:</strong> ${formData.municipal}</p>
            <p><strong>AssessedBy:</strong> ${formData.assessed_by || "N/A"}</p>
            <p><strong>Index Code:</strong> ${formData.index_code || "N/A"}</p>
            <p><strong>Proponent:</strong> ${formData.proponent || "N/A"}</p>
            <p><strong>Prov:</strong> ${formData.province}</p>
            <p><strong>Type:</strong> ${formData.type}</p>
            <p><strong>Month:</strong> ${
              [
                "JAN",
                "FEB",
                "MAR",
                "APR",
                "MAY",
                "JUN",
                "JUL",
                "AUG",
                "SEP",
                "OCT",
                "NOV",
                "DEC",
              ][now.getMonth()]
            }</p>
            <p><strong>Year:</strong> ${now.getFullYear()}</p>
            <p><strong>Lat:</strong> ${
              item.layer.getCenter
                ? item.layer.getCenter().lat.toFixed(11)
                : "N/A"
            }</p>
            <p><strong>Long:</strong> ${
              item.layer.getCenter
                ? item.layer.getCenter().lng.toFixed(9)
                : "N/A"
            }</p>
            <p><strong>Area:</strong> ${item.data.area}</p>
            <p><strong>Perimeter:</strong> ${item.data.perimeter}</p>
            <p><strong>AssessedBy:</strong> ${formData.assessed_by || "N/A"}</p>
            <p><strong>Index Code:</strong> ${formData.index_code || "N/A"}</p>
            <p><strong>Proponent:</strong> ${formData.proponent || "N/A"}</p>
            <p><strong>Sitio:</strong> ${formData.sitio || "N/A"}</p>
          </div>`);

          successCount++;
        } catch (error) {
          console.error("Error saving polygon:", error);
          errorCount++;

          // Update popup with error message
          item.layer.bindPopup(`<div>
            <h4>Error Saving Polygon</h4>
            <p>${error.message || "Unknown error"}</p>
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

  /**
   * Process GeoJSON data from GeoServer
   *
   * @param {Object} geojsonData - GeoJSON data from GeoServer
   * @returns {Object} Processed GeoJSON data
   */
  const processGeoServerData = (geojsonData) => {
    try {
      if (!geojsonData || !geojsonData.features) {
        console.error("Invalid GeoJSON data:", geojsonData);
        return geojsonData;
      }

      // Process each feature
      geojsonData.features.forEach((feature) => {
        try {
          // Check if this is a circle (Point with radius property)
          if (
            feature.geometry.type === "Point" &&
            feature.properties &&
            feature.properties.geometry_type === "Circle" &&
            feature.properties.radius
          ) {
            // Mark as circle for later processing
            feature.properties._isCircle = true;

            // Ensure radius is a number
            if (typeof feature.properties.radius === "string") {
              feature.properties.radius = parseFloat(feature.properties.radius);
            }

            // Calculate metrics with high precision if not present
            if (
              !feature.properties.Shape_Area &&
              !feature.properties.SHAPE_AREA
            ) {
              const radius = feature.properties.radius;
              const area = Math.PI * radius * radius;
              feature.properties.Shape_Area = area.toString();
            }

            if (
              !feature.properties.Shape_Leng &&
              !feature.properties.SHAPE_LENG
            ) {
              const radius = feature.properties.radius;
              const perimeter = 2 * Math.PI * radius;
              feature.properties.Shape_Leng = perimeter.toString();
            }
          }
        } catch (error) {
          console.error("Error processing feature:", error, feature);
        }
      });

      return geojsonData;
    } catch (error) {
      console.error("Error processing GeoJSON data:", error);
      return geojsonData;
    }
  };

  /**
   * Load GeoJSON data from GeoServer and add to map
   */
  const loadGeoServerData = async () => {
    try {
      setIsLoading(true);
      setStatusMessage("Loading data from GeoServer...");

      // Fetch polygons from GeoServer
      const geoJsonData = await fetchPolygonsFromGeoServer();

      // Process the GeoJSON data to ensure proper formatting
      const processedData = processGeoServerData(geoJsonData);

      // Clear existing GeoServer layers
      if (geoServerLayersRef.current) {
        map.removeLayer(geoServerLayersRef.current);
      }

      // Add the processed GeoJSON data to the map
      const geoJsonLayer = addGeoJSONToMap(processedData);

      // Store the layer for later reference
      geoServerLayersRef.current = geoJsonLayer;

      // Fit map to bounds if there are features
      if (processedData.features && processedData.features.length > 0) {
        map.fitBounds(geoJsonLayer.getBounds());
      }

      setStatusMessage("Data loaded successfully");

      // Clear status message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
    } catch (error) {
      console.error("Error loading GeoServer data:", error);
      setStatusMessage(`Error: ${error.message}`);

      // Clear error message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
    } finally {
      setIsLoading(false);
      // Clear message after 5 seconds
      setTimeout(() => setStatusMessage(""), 5000);
    }
  };

  /**
   * Create popup content for a layer
   *
   * @param {L.Layer} layer - Leaflet layer
   * @returns {string} HTML popup content
   */
  const createPopupContent = (layer) => {
    // Get feature properties
    const properties = layer.feature?.properties || {};

    // Check if this is a polyline (but not a polygon)
    if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
      // Get the center of the polyline for lat/long display
      const bounds = layer.getBounds();
      const center = bounds.getCenter();

      // Get the length/distance
      let distance =
        properties.length ||
        properties.Shape_Leng ||
        properties.SHAPE_LENG ||
        "N/A";

      // Convert to km if it's a number
      if (distance !== "N/A") {
        const distanceValue = parseFloat(distance);
        distance = (distanceValue / 1000).toFixed(3) + " km";
      }

      // Create polyline-specific popup content
      return `<div class="popup-content p-3">
        <p><strong>Distance:</strong> ${distance}</p>
        <p><strong>Lat:</strong> ${center.lat.toFixed(6)}</p>
        <p><strong>Long:</strong> ${center.lng.toFixed(6)}</p>
        <p><strong>Sitio:</strong> ${
          properties.sitio || "N/A"
        }</p>
        <p><strong>Barangay:</strong> ${
          properties.barangay || "N/A"
        }</p>
        <p><strong>Municipali:</strong> ${
          properties.municipal || "N/A"
        }</p>
        <p><strong>AssessedBy:</strong> ${
          properties.assessed_by || "N/A"
        }</p>
        <p><strong>Index Code:</strong> ${
          properties.index_code || "N/A"
        }</p>
        <p><strong>Proponent:</strong> ${
          properties.proponent || "N/A"
        }</p>
        <p><strong>Prov:</strong> ${
          properties.province || "N/A"
        }</p>
        <p><strong>Type:</strong> ${
          properties.type || "N/A"
        }</p>
        <p style="margin-top: 10px; text-align: center;"><a href="#" id="add-info-link" style="color: #213555; text-decoration: underline; cursor: pointer; font-weight: bold;">Add Information</a></p>
      </div>`;
    }

    // For markers, only show coordinates and location name
    if (layer instanceof L.Marker) {
      const latlng = layer.getLatLng();
      const locationName = properties.locationName || "Fetching location...";
      return `
        <div class="popup-content">
          <h3>Marker</h3>
          <p><strong>Location:</strong> ${locationName}</p>
          <p><strong>Latitude:</strong> ${latlng.lat.toFixed(6)}</p>
          <p><strong>Longitude:</strong> ${latlng.lng.toFixed(6)}</p>
        </div>
      `;
    }

    // For other shapes (polygons, circles, etc.)
    // Get area and perimeter with proper precision
    let area =
      properties.Shape_Area ||
      properties.SHAPE_AREA ||
      properties.shape_area ||
      properties.Area ||
      "N/A";
    let perimeter =
      properties.Shape_Leng ||
      properties.SHAPE_LENG ||
      properties.shape_leng ||
      properties.Perimeter ||
      "N/A";

    // Format area and perimeter with proper precision
    if (area !== "N/A") {
      area = parseFloat(area).toFixed(7);
    }

    if (perimeter !== "N/A") {
      perimeter = parseFloat(perimeter).toFixed(8);
    }

    // Get center coordinates
    const bounds = layer.getBounds ? layer.getBounds() : null;
    const center = bounds
      ? bounds.getCenter()
      : layer.getLatLng
      ? layer.getLatLng()
      : null;

    // Create popup content for other shapes
    return `<div class="popup-content p-3">
      <p><strong>Shape Leng:</strong> ${perimeter}</p>
      <p><strong>Shape Area:</strong> ${area}</p>
      <p><strong>Sitio:</strong> ${
        properties.sitio || "N/A"
      }</p>
      <p><strong>Barangay:</strong> ${
        properties.barangay || "N/A"
      }</p>
      <p><strong>Municipali:</strong> ${
        properties.municipal || "N/A"
      }</p>
      <p><strong>AssessedBy:</strong> ${
        properties.assessed_by || "N/A"
      }</p>
      <p><strong>Index Code:</strong> ${
        properties.index_code || "N/A"
      }</p>
      <p><strong>Proponent:</strong> ${
        properties.proponent || "N/A"
      }</p>
      <p><strong>Prov:</strong> ${
        properties.province || "N/A"
      }</p>
      <p><strong>Type:</strong> ${
        properties.type || "N/A"
      }</p>
      ${
        center
          ? `<p><strong>Lat:</strong> ${center.lat.toFixed(6)}</p>
      <p><strong>Long:</strong> ${center.lng.toFixed(6)}</p>`
          : ""
      }
      <p style="margin-top: 10px; text-align: center;"><a href="#" id="add-info-link" style="color: #213555; text-decoration: underline; cursor: pointer; font-weight: bold;">Add Information</a></p>
    </div>`;
  };

  /**
   * Add GeoJSON data to the map
   *
   * @param {Object} geojsonData - GeoJSON data to add
   * @returns {L.GeoJSON} GeoJSON layer
   */
  const addGeoJSONToMap = (geojsonData) => {
    // Create a new GeoJSON layer
    const geoJsonLayer = L.geoJSON(geojsonData, {
      style: (feature) => {
        // Apply style from feature properties or use default
        return (
          feature.properties.style || {
            color: "#E52020",
            fillColor: "#FB4141",
            fillOpacity: 0.5,
            weight: 5,
          }
        );
      },
      pointToLayer: (feature, latlng) => {
        // Check if this is a circle
        if (
          feature.properties &&
          feature.properties._isCircle &&
          (feature.properties._radius || feature.properties.radius)
        ) {
          // Create a circle
          const radius = feature.properties._radius || 
                        (feature.properties.radius ? parseFloat(feature.properties.radius.replace(/[^\d.]/g, "")) : 100);
          
          const circle = L.circle(latlng, {
            radius: radius,
            color: "#E52020",
            fillColor: "#FB4141",
            fillOpacity: 0.5,
          });

          // Add feature properties to the circle
          circle.feature = {
            type: "Feature",
            properties: feature.properties,
          };

          return circle;
        }

        // For regular markers
        const marker = L.marker(latlng);
        
        // Add feature properties to the marker
        marker.feature = {
          type: "Feature",
          properties: feature.properties,
        };
        
        return marker;
      },
      onEachFeature: (feature, layer) => {
        // Create popup content
        const popupContent = createPopupContent(layer);

        // Bind popup to layer
        layer.bindPopup(popupContent);

        // Add to drawnItems if needed
        // drawnItems.addLayer(layer);
      },
    });

    // Add to map
    geoJsonLayer.addTo(map);

    return geoJsonLayer;
  };

  /**
   * Handle polygon form input changes
   *
   * @param {Object} e - Event object
   */
  const handlePolygonFormChange = (e) => {
    const { name, value } = e.target;
    setPolygonFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  /**
   * Handle polygon form submission
   *
   * @param {Object} e - Form event
   */
  const handlePolygonFormSubmit = async (e) => {
    e.preventDefault();

    if (!currentPolygon) {
      console.error("No polygon selected");
      return;
    }

    try {
      // Update the polygon's feature properties
      currentPolygon.feature.properties = {
        ...currentPolygon.feature.properties,
        sitio: polygonFormData.sitio || "N/A",
        barangay: polygonFormData.barangay || "N/A",
        municipal: polygonFormData.municipal || "N/A",
        province: polygonFormData.province || "N/A",
        proponent: polygonFormData.proponent || "N/A",
        type: polygonFormData.type || currentPolygon.feature.properties.type,
        assessed_by: polygonFormData.assessed_by || "N/A",
        index_code: polygonFormData.index_code || "N/A",
      };

      // Get center coordinates based on the shape type
      let center;
      if (
        currentPolygon instanceof L.Circle ||
        currentPolygon instanceof L.Marker
      ) {
        center = currentPolygon.getLatLng();
      } else if (currentPolygon instanceof L.Polyline) {
        // For polylines, use the center of bounds
        const bounds = currentPolygon.getBounds();
        center = bounds.getCenter();
      } else if (currentPolygon instanceof L.Polygon) {
        // For polygons, calculate center
        center = L.polygon(currentPolygon.getLatLngs()[0])
          .getBounds()
          .getCenter();
      } else {
        // Fallback center
        center = { lat: 0, lng: 0 };
      }

      // Store lat/long in feature properties if center is valid
      if (center && typeof center.lat === "function") {
        currentPolygon.feature.properties.Lat = center.lat().toFixed(11);
        currentPolygon.feature.properties.Long = center.lng().toFixed(9);
      } else if (center) {
        currentPolygon.feature.properties.Lat = center.lat.toFixed(11);
        currentPolygon.feature.properties.Long = center.lng.toFixed(9);
      }

      // Get area and perimeter for formatting
      let area = "N/A";
      let perimeter = "N/A";
      let length = "N/A";
      let circleMetrics;

      // Handle different shape types
      if (
        currentPolygon instanceof L.Polyline &&
        !(currentPolygon instanceof L.Polygon)
      ) {
        // This is a polyline - calculate length
        if (currentPolygon.feature.properties.length) {
          length = currentPolygon.feature.properties.length;
        } else {
          length = calculatePolylineLength(currentPolygon);
          currentPolygon.feature.properties.length = length;
        }
      } else {
        // Handle area for polygons and circles
        if (currentPolygon.feature.properties.Area) {
          area = currentPolygon.feature.properties.Area;
        } else if (currentPolygon instanceof L.Polygon) {
          area = calculateArea(currentPolygon);
          currentPolygon.feature.properties.Area = area;
        } else if (currentPolygon instanceof L.Circle) {
          circleMetrics = calculateCircleMetrics(currentPolygon);
          area = circleMetrics.area;
          currentPolygon.feature.properties.Area = area;
        }

        // Handle perimeter for polygons and circles
        if (currentPolygon.feature.properties.Perimeter) {
          perimeter = currentPolygon.feature.properties.Perimeter;
        } else if (currentPolygon instanceof L.Polygon) {
          perimeter = calculatePerimeter(currentPolygon);
          currentPolygon.feature.properties.Perimeter = perimeter;
        } else if (currentPolygon instanceof L.Circle) {
          if (!circleMetrics) {
            circleMetrics = calculateCircleMetrics(currentPolygon);
          }
          perimeter = circleMetrics.perimeter;
          currentPolygon.feature.properties.Perimeter = perimeter;
        }
      }

      // Create popup content with the exact format requested
      const popupContent = createPopupContent(currentPolygon);

      // Update the popup content
      currentPolygon.setPopupContent(popupContent);

      // Save to localStorage to persist changes
      saveDrawingsToLocalStorage();

      // Set unsaved changes flag to true since we're modifying a polygon
      setHasUnsavedChanges(true);

      // Close the form
      setShowPolygonForm(false);

      // Show success message
      setStatusMessage(
        "Information added successfully. Click on the shape to view details."
      );
      setTimeout(() => setStatusMessage(""), 5000);
    } catch (error) {
      console.error("Error updating polygon:", error);
      setStatusMessage(`Error: ${error.message}`);
      setTimeout(() => setStatusMessage(""), 5000);
    }
  };

  /**
   * Handle loading data from GeoServer
   */
  const handleLoadFromGeoServer = async () => {
    setIsLoading(true);
    setStatusMessage("Loading data from GeoServer...");

    try {
      await loadGeoServerData();
      setStatusMessage("GeoServer data loaded successfully");
    } catch (error) {
      console.error("Error loading from GeoServer:", error);
      setStatusMessage(`Error: ${error.message}`);

      // Clear error message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
    } finally {
      setIsLoading(false);
      // Clear message after 5 seconds
      setTimeout(() => setStatusMessage(""), 5000);
    }
  };

  /**
   * Handle importing GeoJSON from file
   *
   * @param {Event} e - File input change event
   */
  const handleImportGeoJSON = async (e) => {
    // Implementation for importing GeoJSON
    console.log("Import GeoJSON");
  };

  return (
    <div className="drawing-tools-container p-1 mx-3">
      {statusMessage && (
        <div className="fixed top-10 left-1/2 transform -translate-x-1/2 z-50">
          <p className="bg-[#213555] text-white text-[15px] font-bold p-5 rounded-[10px] shadow-lg">
            {statusMessage}
          </p>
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
              // Clear all layers from the FeatureGroup
              drawnItemsRef.current.clearLayers();

              // Clear localStorage to ensure persistence is removed
              localStorage.removeItem("drawnItems");

              // Dispatch an event to notify other components (like LayersControl)
              const event = new CustomEvent("drawingsClearedEvent");
              document.dispatchEvent(event);

              // Force a re-render of the map to ensure all layers are removed
              if (map) {
                // Remove and re-add the feature group to force a refresh
                map.removeLayer(drawnItemsRef.current);
                map.addLayer(drawnItemsRef.current);

                // Invalidate the map size to force a redraw
                map.invalidateSize();
              }

              // Show success message
              setStatusMessage("All drawings have been cleared");
              setTimeout(() => setStatusMessage(""), 3000);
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
          className={`p-2 rounded-lg ${
            isLoading ? "bg-blue-300" : "bg-blue-500 hover:bg-blue-600"
          } text-white`}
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
      </div>
      {showPolygonForm && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 pointer-events-auto"
          onKeyDown={(e) => e.key === "Escape" && setShowPolygonForm(false)}
          tabIndex={0}
        >
          {/* Prevent Clicks Outside */}
          <div
            className="bg-white p-6 rounded-xl shadow-2xl max-w-lg w-full pointer-events-auto transform transition-all scale-95"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-2xl font-bold text-center mb-4 text-gray-800">
              Polygon Details
            </h3>
            <form onSubmit={handlePolygonFormSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: "Sitio", name: "sitio" },
                  { label: "Barangay", name: "barangay", required: true },
                  { label: "Municipal", name: "municipal", required: true },
                  { label: "Province", name: "province", required: true },
                  { label: "Proponent", name: "proponent" },
                  { label: "Assessed By", name: "assessed_by" },
                  { label: "Index Code", name: "index_code" },
                ].map(({ label, name, required }) => (
                  <div key={name}>
                    <label className="block text-sm font-semibold text-gray-700">
                      {label}:
                      <input
                        type="text"
                        name={name}
                        value={polygonFormData[name]}
                        onChange={handlePolygonFormChange}
                        required={required}
                        className="mt-1 block w-full rounded-lg border border-gray-300 shadow-sm px-3 py-2 focus:border-blue-500 focus:ring focus:ring-blue-200"
                      />
                    </label>
                  </div>
                ))}

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700">
                    Type:
                    <select
                      name="type"
                      value={polygonFormData.type}
                      onChange={handlePolygonFormChange}
                      className="mt-1 block w-full rounded-lg border border-gray-300 shadow-sm px-3 py-2 focus:border-blue-500 focus:ring focus:ring-blue-200"
                    >
                      <option value="User Submitted">User Submitted</option>
                      <option value="CRT">CRT</option>
                      <option value="GIR">GIR</option>
                      <option value="SLF">SLF</option>
                    </select>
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
                  className="p-2 rounded-lg bg-blue-500 hover:bg-blue-600"
                >
                  <IoClose />
                </button>
                <button
                  type="submit"
                  className="p-2 rounded-lg bg-blue-500 hover:bg-blue-600"
                >
                  <IoSaveOutline />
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
