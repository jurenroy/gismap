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
import api from "../api";
import {
  IoLocationSharp,
  IoSquareOutline,
  IoEllipseOutline,
  IoSaveOutline,
  IoCloudDownloadOutline,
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

  const [sessionId, setSessionId] = useState(() => {
    // Check if session_id exists in localStorage; if not, generate a new one
    const storedSession = localStorage.getItem("session_id");
    return storedSession ? storedSession : uuidv4();
  });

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

  // State to store serialized drawn items
  const [savedDrawings, setSavedDrawings] = useState([]);

  /**
   * Fetch polygons from GeoServer via backend proxy
   *
   * @returns {Object} GeoJSON data
   */
  const fetchPolygonsFromGeoServer = async () => {
    try {
      console.log("Fetching polygons from GeoServer...");

      // Build WFS request XML
      const wfsRequest = `
      <wfs:GetFeature service="WFS" version="1.1.0"
          xmlns:wfs="http://www.opengis.net/wfs" 
          xmlns:gml="http://www.opengis.net/gml" 
          xmlns:ogc="http://www.opengis.net/ogc"
          xmlns:denr_mgb_gis="http://denr_mgb_gis">
          <wfs:Query typeName="denr_mgb_gis:mgb_gis_polygons" srsName="EPSG:32651">
            <ogc:Filter>
              <ogc:Or>
                <!-- Get polygons -->
                <ogc:PropertyIsEqualTo>
                  <ogc:PropertyName>type</ogc:PropertyName>
                  <ogc:Literal>polygon</ogc:Literal>
                </ogc:PropertyIsEqualTo>
              </ogc:Or>
            </ogc:Filter>
          </wfs:Query>
      </wfs:GetFeature>
      `;

      // Send WFS request to GeoServer with no-cors mode to handle CORS issues
      const response = await fetch("http://localhost:9090/geoserver/wfs", {
        method: "POST",
        headers: {
          "Content-Type": "text/xml",
        },
        body: wfsRequest,
        mode: "no-cors", // Add this to handle CORS issues
      });

      // When using no-cors mode, the response will be opaque
      // This means we can't access the response content directly
      // So we need to handle this case differently
      if (response.type === "opaque") {
        console.log("Received opaque response due to no-cors mode");

        // Since we can't access the content of an opaque response,
        // we'll need to use an alternative approach
        // Let's try to fetch polygons from our database instead
        return await fetchPolygonsFromDatabase();
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Error fetching polygons:", errorText);
        throw new Error(
          `Failed to fetch polygons: ${response.status} ${response.statusText}`
        );
      }

      const data = await response.text();
      console.log("WFS response received:", data.substring(0, 200) + "...");

      // Parse XML response
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(data, "text/xml");

      // Extract polygon features
      const features = xmlDoc.getElementsByTagNameNS("*", "featureMember");
      console.log(`Found ${features.length} polygon features`);

      const polygons = [];

      for (let i = 0; i < features.length; i++) {
        const feature = features[i];

        // Extract polygon coordinates
        const polygonElem = feature.getElementsByTagNameNS("*", "posList")[0];
        if (!polygonElem) {
          console.warn("No posList found for feature", i);
          continue;
        }

        const coordsText = polygonElem.textContent.trim();
        const coordPairs = coordsText.split(" ");

        // Convert to Leaflet latlng format
        const latlngs = [];
        for (let j = 0; j < coordPairs.length; j += 2) {
          if (j + 1 < coordPairs.length) {
            // Note: WFS returns coordinates as [x, y] (or [longitude, latitude])
            // but Leaflet expects [latitude, longitude]
            const lng = parseFloat(coordPairs[j]);
            const lat = parseFloat(coordPairs[j + 1]);
            latlngs.push([lat, lng]);
          }
        }

        // Extract properties
        const id = feature.getElementsByTagNameNS("*", "id")[0]?.textContent;
        const name =
          feature.getElementsByTagNameNS("*", "name")[0]?.textContent ||
          "Unnamed Polygon";
        const description =
          feature.getElementsByTagNameNS("*", "description")[0]?.textContent ||
          "";

        polygons.push({
          id: id || `polygon-${i}`,
          name,
          description,
          latlngs,
        });
      }

      console.log("Processed polygons:", polygons);
      return polygons;
    } catch (error) {
      console.error("Error fetching polygons from GeoServer:", error);
      return [];
    }
  };

  /**
   * Fetch polygons from the database
   *
   * @returns {Object} GeoJSON data
   */
  const fetchPolygonsFromDatabase = async () => {
    try {
      console.log("Fetching shapefile submissions from database...");

      // Fetch all shapefile submissions from the database
      const response = await api.get("/api/get-shapefile-submissions/");

      console.log("Database response:", response.data);

      if (!response.data) {
        throw new Error("No data received from database");
      }

      // The API returns a GeoJSON FeatureCollection
      if (
        response.data.type === "FeatureCollection" &&
        Array.isArray(response.data.features)
      ) {
        console.log(
          `Fetched ${response.data.features.length} features from shapefile submissions`
        );
        return response.data;
      }

      // If for some reason it's not in the expected format, log an error
      console.error("Unexpected response format:", response.data);
      return {
        type: "FeatureCollection",
        features: [],
      };
    } catch (error) {
      console.error("Error fetching shapefile submissions:", error);
      // Return empty feature collection if there's an error
      return {
        type: "FeatureCollection",
        features: [],
      };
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
        throw new Error(
          `Failed to save polygon: ${response.status} ${response.statusText}`
        );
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
   *
   * THIS IS FOR THE SHP FILE UPLOAD FORMAT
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
          // Log the feature properties to debug
          console.log("Feature properties:", feature.properties);

          // Check for common shape length field names
          const perimeter =
            feature.properties.shape_leng ||
            feature.properties.shape_length ||
            feature.properties.SHAPE_LENG ||
            feature.properties.SHAPE_LENGTH ||
            feature.properties.Shape_Leng ||
            feature.properties.Shape_Length ||
            feature.properties.LENGTH ||
            "";

          // Check for common area field names
          const area =
            feature.properties.shape_area ||
            feature.properties.SHAPE_AREA ||
            feature.properties.Shape_Area ||
            feature.properties.Area ||
            feature.properties.area ||
            feature.properties.AREA ||
            "";

          // Store feature properties for the popup
          layer._popupProperties = {
            area,
            perimeter,
            feature,
          };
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
            !layer.feature.properties.shape_area
          ) {
            const area = calculateArea(layer);
            layer.feature.properties.shape_area = area;
          }

          // Get coordinates if not already present
          if (!layer.feature.properties.coordinates) {
            const latlngs = layer.getLatLngs()[0];
            layer.feature.properties.coordinates = formatCoordinates(latlngs);
          }

          // Calculate perimeter if not already present
          if (
            !layer.feature.properties.perimeter &&
            !layer.feature.properties.shape_leng
          ) {
            const perimeter = calculatePerimeter(layer);
            layer.feature.properties.shape_leng = perimeter;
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

          // Create popup content with the correct shape length
          const popupContent = `<div class="popup-content m-2">
            <p class="mb-2"><strong class="text-[#213555]">Shape Length:</strong>  
            <span class="font-medium text-black">
              ${perimeter ? parseFloat(perimeter).toFixed(8) : "N/A"}
            </span>
            </p>
            <p class="mb-2"><strong class="text-[#213555]">Shape Area:</strong> <span class="font-medium text-black"> ${
              area ? parseFloat(area).toFixed(7) : "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Sitio:</strong> <span class="font-medium text-black"> ${
              feature.properties.Sitio ||
              feature.properties.sitio ||
              feature.properties.SITIO ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Barangay:</strong> <span class="font-medium text-black"> ${
              feature.properties.Barangay ||
              feature.properties.barangay ||
              feature.properties.BARANGAY ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Municipality:</strong> <span class="font-medium text-black"> ${
              feature.properties.Municipali ||
              feature.properties.municipal ||
              feature.properties.MUNICIPALI ||
              feature.properties.MUNICIPALITY ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Assessed by:</strong> <span class="font-medium text-black"> ${
              feature.properties.AssessedBy ||
              feature.properties.assessed_by ||
              feature.properties.assessed_b ||
              feature.properties.ASSESSEDBY ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Index Code:</strong> <span class="font-medium text-black"> ${
              feature.properties.Index_Code ||
              feature.properties.index_code ||
              feature.properties.INDEX_CODE ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Proponent:</strong> <span class="font-medium text-black"> ${
              feature.properties.Proponent ||
              feature.properties.proponent ||
              feature.properties.PROPONENT ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Prov:</strong> <span class="font-medium text-black"> ${
              feature.properties.Prov ||
              feature.properties.province ||
              feature.properties.PROV ||
              feature.properties.PROVINCE ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Type:</strong> <span class="font-medium text-black"> ${
              feature.properties.Type ||
              feature.properties.type ||
              feature.properties.TYPE ||
              "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black"> ${center.lat.toFixed(
              6
            )}</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black"> ${center.lng.toFixed(
              6
            )}</span></p>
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
    } catch (error) {
      console.error("Error loading GeoJSON on map:", error);
      setStatusMessage(`Error loading data: ${error.message}`);
    }
  };

  /**
   * Save drawings to state
   * Saves all drawn items with their styles and properties
   */
  const saveDrawingsToState = () => {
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
        } else {
          // Create a new popup with the standard format
          const popupContent = createPopupContent(layer);
          geoJson.properties.popupContent = popupContent;
        }

        layers.push(geoJson);
      } catch (error) {
        console.error("Error saving layer to state:", error);
      }
    });

    // Save to state
    setSavedDrawings(layers);
    console.log(`Saved ${layers.length} drawn items to state`);

    // Set hasUnsavedChanges to false since we just saved
    setHasUnsavedChanges(false);
  };

  /**
   * Restore drawn items from state
   *
   * Deserializes drawn items from state and adds them to the map
   */
  const restoreDrawnItems = () => {
    // Check if we have any saved drawings in state
    if (savedDrawings && savedDrawings.length > 0) {
      try {
        console.log(`Restoring ${savedDrawings.length} drawn items from state`);

        savedDrawings.forEach((item) => {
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
            const radius = parseFloat(item.properties.radius);
            actualLayer = L.circle(center, { radius });
          } else if (
            item.geometry.type === "Point" &&
            item.properties &&
            item.properties._isCircle
          ) {
            // Alternative circle format with explicit _isCircle flag
            const center = L.latLng(
              item.geometry.coordinates[1],
              item.geometry.coordinates[0]
            );
            const radius = parseFloat(item.properties._radius || 100);
            actualLayer = L.circle(center, { radius });
          } else {
            // For other geometries, use GeoJSON
            actualLayer = L.geoJSON(item);

            // For GeoJSON layers, we need to get the actual layer from the feature group
            if (
              actualLayer &&
              actualLayer.getLayers &&
              actualLayer.getLayers().length > 0
            ) {
              actualLayer = actualLayer.getLayers()[0];
            }
          }

          // Skip if layer creation failed
          if (!actualLayer) {
            console.warn("Failed to create layer from saved item:", item);
            return;
          }

          // Restore feature properties
          actualLayer.feature = {
            type: "Feature",
            properties: item.properties,
          };

          // Restore style if available
          if (item.properties && item.properties.style) {
            actualLayer.setStyle(item.properties.style);
          }

          // Restore popup if available
          if (item.properties && item.properties.popupContent) {
            actualLayer.bindPopup(item.properties.popupContent);
          } else {
            // Create a new popup with the standard format
            const popupContent = createPopupContent(actualLayer);
            actualLayer.bindPopup(popupContent);
          }

          // Add the layer to the drawn items layer group
          drawnItemsRef.current.addLayer(actualLayer);

          // Update drawnItemsData state to include this item
          setDrawnItemsData((prev) => [
            ...prev,
            {
              id: item.properties.id,
              type: item.properties.type,
              layer: actualLayer,
              saved: true,
            },
          ]);
        });
      } catch (error) {
        console.error("Error restoring drawn items from state:", error);
      }
    } else {
      console.log("No saved drawings found in state");
    }
  };

  /**
   * Clear specific drawing types
   *
   * Removes layers of the specified type from the map and updates state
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
              `Failed to fetch GeoJSON from URL: ${response.status} ${response.statusText}`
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

        // Clear status message after 5 seconds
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
          repeatMode: false, // Ensure circle doesn't repeat after drawing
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

    // Add event listener for draw:drawstop to ensure drawing mode is reset
    map.on(L.Draw.Event.DRAWSTOP, () => {
      console.log("Draw stopped - resetting drawing mode");
      // This ensures that when drawing stops (whether completed or canceled),
      // the drawing mode is reset to null
      setDrawingMode(null);
    });

    // Add event listener for when drawing starts
    map.on(L.Draw.Event.DRAWSTART, () => {
      console.log("Draw started");
    });

    // Add event listener for when a circle is created specifically
    map.on("draw:created", (e) => {
      if (e.layerType === "circle") {
        console.log("Circle created - ensuring drawing mode is reset");
        // Force disable any active drawing tools
        if (drawingLayerRef.current) {
          drawingLayerRef.current.disable();
          drawingLayerRef.current = null;
        }
        // Reset drawing mode
        setDrawingMode(null);
      }
    });

    // Restore drawn items from state
    restoreDrawnItems();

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
            // Update state after removal
            setSavedDrawings((prev) =>
              prev.filter((item) => item.properties.id !== id)
            );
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
      // Check if there are any drawn items on the map
      let hasDrawings = false;

      if (drawnItemsRef.current) {
        drawnItemsRef.current.eachLayer(() => {
          hasDrawings = true;
        });
      }

      if (hasUnsavedChanges || hasDrawings) {
        // Standard way of showing a confirmation dialog
        const message =
          "You have unsaved changes or drawings on the map. If you leave, your changes will be lost.";
        e.returnValue = message; // Standard for most browsers
        return message; // For some older browsers
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    // Clean up the event listener when component unmounts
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

      // Set unsaved changes flag to true
      setHasUnsavedChanges(true);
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

      // Store the actual coordinates for GeoJSON conversion
      layer.feature.properties.lat = latlng.lat;
      layer.feature.properties.long = latlng.lng;

      // Ensure marker is properly added to the map
      if (!map.hasLayer(layer)) {
        map.addLayer(layer);
      }

      // Explicitly add the marker to the drawnItems layer group
      if (drawnItemsRef.current && !drawnItemsRef.current.hasLayer(layer)) {
        drawnItemsRef.current.addLayer(layer);
        console.log("Marker explicitly added to drawnItems layer group");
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

      // Store data for saving to backend
      const data = {
        area: circleMetrics.area,
        perimeter: circleMetrics.perimeter,
        radius: radius,
        center: center,
      };

      // Add to drawnItemsData for tracking
      setDrawnItemsData((prev) => [
        ...prev,
        {
          id: uniqueId,
          type: "circle", // Explicitly set as "circle" to ensure correct handling
          layer: layer,
          saved: false,
          data: data,
        },
      ]);

      // Set unsaved changes flag to true
      setHasUnsavedChanges(true);

      // Explicitly disable any active drawing tools
      if (drawingLayerRef.current) {
        drawingLayerRef.current.disable();
        drawingLayerRef.current = null;
      }

      // Force reset drawing mode to null
      setDrawingMode(null);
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
          const addInfoLink = document.getElementById("add-info-button");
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
    if (type !== "marker" && typeof layer.setStyle === "function") {
      layer.setStyle(styleOptions);
    }

    // Store style information in feature properties for persistence
    if (layer.feature && layer.feature.properties) {
      layer.feature.properties.style = styleOptions;
    }

    // Ensure the layer is added to drawnItemsRef.current for all shape types
    if (drawnItemsRef.current && !drawnItemsRef.current.hasLayer(layer)) {
      drawnItemsRef.current.addLayer(layer);
      console.log(`Added ${type} to drawn items layer group`);
    }

    // Save to state to persist drawn items
    saveDrawingsToState();

    // Reset drawing mode after drawing is complete
    setDrawingMode(null);

    // If this is a circle, make sure to disable any active drawing tools
    if (type === "circle") {
      if (drawingLayerRef.current) {
        drawingLayerRef.current.disable();
        drawingLayerRef.current = null;
      }
    }
  };

  // Function to create popup content with unit selector
  const createDistancePopup = (totalDistance) => {
    let content =
      '<div style="text-align: left; min-width: 200px; color: #213555;">';
    content +=
      '<strong style="display: block; margin-bottom: 8px; text-align: center;">Segment Distances</strong>';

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
          <button class="delete-button bg-red-500 text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-red-500 transition" id="deleteShape">
            Delete
          </button>
        </div>
      </div>
    `;
    return content;
  };

  const handleToolClick = (mode) => {
    // If the same tool is clicked again, disable it
    if (drawingMode === mode) {
      setDrawingMode(null);
      return;
    }

    // Enable the selected tool
    setDrawingMode(mode);
  };

  /**
   * Process GeoServer data to ensure proper formatting
   *
   * @param {Object} data - The GeoJSON data
   * @returns {Object} Processed GeoJSON data
   */
  const processGeoServerData = (data) => {
    // Ensure the data has the correct structure
    if (
      !data.type ||
      data.type !== "FeatureCollection" ||
      !Array.isArray(data.features)
    ) {
      console.warn("Invalid GeoJSON data format:", data);
      return {
        type: "FeatureCollection",
        features: [],
      };
    }

    return data;
  };

  /**
   * Handle loading data from shapefile submissions
   */
  const handleLoadShapefileSubmissions = async () => {
    setIsLoading(true);
    setStatusMessage("Loading data from shapefile submissions...");

    try {
      // Fetch polygons from database
      const geoJsonData = await fetchPolygonsFromDatabase();

      // Clear existing GeoServer layers
      if (geoServerLayersRef.current) {
        map.removeLayer(geoServerLayersRef.current);
      }

      // Add the GeoJSON data to the map if there are features
      if (geoJsonData.features && geoJsonData.features.length > 0) {
        const geoJsonLayer = addGeoJSONToMap(geoJsonData);

        // Store the layer for later reference
        geoServerLayersRef.current = geoJsonLayer;

        // Fit map to bounds
        map.fitBounds(geoJsonLayer.getBounds());
        setStatusMessage(
          `Loaded ${geoJsonData.features.length} features from shapefile submissions`
        );
      } else {
        setStatusMessage(
          "No features found. Try submitting shapefiles first using the 'Submit Shapefile' button."
        );
      }
    } catch (error) {
      console.error("Error loading data:", error);
      setStatusMessage(`Error: ${error.message}`);

      // Clear error message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
    } finally {
      setIsLoading(false);
      // Clear message after 8 seconds (longer for the "no features" message)
      setTimeout(() => setStatusMessage(""), 8000);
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
      // Skip if already saved
      if (item.saved) continue;

      try {
        if (item.type === "polygon" || item.type === "rectangle") {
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

          // Extract geometry type from WKT
          const geometryType = wkt.split("(")[0].trim(); // Extracts 'POLYGON', 'LINESTRING', etc.

          // Get current date for month and year
          const now = new Date();

          // Use form data if available, otherwise use defaults
          const formData = item.data?.formData || {
            sitio: "Unknown",
            barangay: "Unknown",
            municipal: "Unknown",
            province: "Unknown",
            proponent: "Unknown",
            type: "CRT", // Default type (Can be CRT, SLF, GIR)
            assessed_by: "",
            index_code: "",
          };

          // Validate user input type (Ensures only 'CRT', 'SLF', 'GIR' are used)
          const allowedTypes = ["CRT", "SLF", "GIR"];
          if (!allowedTypes.includes(formData.type)) {
            throw new Error(
              `Invalid type: ${
                formData.type
              }. Allowed types are: ${allowedTypes.join(", ")}`
            );
          }

          // Prepare data for backend
          const polygonData = {
            geom: wkt,
            geometry_type: geometryType, // Store the extracted geometry type
            sitio: formData.sitio,
            barangay: formData.barangay,
            municipal: formData.municipal,
            province: formData.province,
            proponent: formData.proponent,
            type: formData.type, // User-defined type (CRT, SLF, GIR)
            shape_area: item.data?.area || 0,
            shape_length: item.data?.perimeter || 0,
            month: now.getMonth() + 1, // JavaScript months are 0-indexed
            year: now.getFullYear(),
            assessed_by: formData.assessed_by,
            index_code: formData.index_code,
          };

          console.log("Saving polygon data:", polygonData);

          // Send data to backend
          setStatusMessage("Saving polygon to database...");
          try {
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

            // Store the response text before checking if it's ok
            let responseText;
            try {
              responseText = await response.text();
              console.log("Polygon save response:", responseText);
            } catch (error) {
              console.error("Error reading response:", error);
              responseText = "Could not read response";
            }

            if (!response.ok) {
              console.error("Error saving polygon:", responseText);
              throw new Error(
                `Failed to save polygon: ${response.status} ${response.statusText}`
              );
            }

            // Parse the response if it's valid JSON
            let result;
            try {
              result = JSON.parse(responseText);
            } catch (error) {
              console.error("Error parsing response as JSON:", error);
              result = { message: "Polygon saved but couldn't parse response" };
            }

            console.log("Polygon saved successfully:", result);
            setStatusMessage("Polygon saved successfully");

            // Clear status message after 5 seconds
            setTimeout(() => {
              setStatusMessage("");
            }, 5000);

            // Mark as saved
            item.saved = true;

            // Update popup with success message
            item.layer.bindPopup(`<div>
              <h4>Saved Successfully</h4>
              <p>Shape Leng: ${item.data?.perimeter || "N/A"}</p>
              <p>Shape Area: ${item.data?.area || "N/A"}</p>
              <p>Barangay: ${formData.barangay}</p>
              <p>Municipal: ${formData.municipal}</p>
              <p>Assessed by: ${formData.assessed_by || "N/A"}</p>
              <p>Index Code: ${formData.index_code || "N/A"}</p>
              <p>Proponent: ${formData.proponent || "N/A"}</p>
              <p>Province: ${formData.province}</p>
              <p>Type: ${formData.type}</p>
              <p>Geometry Type: ${geometryType}</p>
              <p>Month: ${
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
              <p>Year: ${now.getFullYear()}</p>
              <p>Lat: ${
                item.layer.getCenter
                  ? item.layer.getCenter().lat.toFixed(11)
                  : "N/A"
              }</p>
              <p>Long: ${
                item.layer.getCenter
                  ? item.layer.getCenter().lng.toFixed(9)
                  : "N/A"
              }</p>
              <p>Area: ${item.data?.area || "N/A"}</p>
              <p>Perimeter: ${item.data?.perimeter || "N/A"}</p>
              <p>Sitio: ${formData.sitio || "N/A"}</p>
            </div>`);

            successCount++;
          } catch (error) {
            console.error(`Error saving ${item.type}:`, error);
            errorCount++;

            // Update popup with error message
            item.layer.bindPopup(`<div>
              <h4>Error Saving ${
                item.type.charAt(0).toUpperCase() + item.type.slice(1)
              }</h4>
              <p>${error.message || "Unknown error"}</p>
            </div>`);
          }
        } else if (item.type === "circle") {
          // Handle circle saving
          const center = item.layer.getLatLng();
          const radius = item.layer.getRadius();

          // Convert circle to polygon WKT
          // Create a polygon that approximates the circle
          const points = 32; // Number of points to use for the circle approximation
          let wkt = "POLYGON((";

          for (let i = 0; i <= points; i++) {
            const angle = (i / points) * 2 * Math.PI;
            const lng =
              center.lng +
              ((radius * Math.cos(angle)) / 111320) *
                Math.cos((center.lat * Math.PI) / 180);
            const lat = center.lat + (radius * Math.sin(angle)) / 110574;
            wkt += `${lng} ${lat}`;
            if (i < points) {
              wkt += ",";
            }
          }

          wkt += "))";

          // Get circle metrics
          const circleMetrics = calculateCircleMetrics(item.layer);

          // Get current date for month and year
          const now = new Date();

          // Use form data if available, otherwise use defaults
          const formData = item.data?.formData || {
            sitio: "Unknown",
            barangay: "Unknown",
            municipal: "Unknown",
            province: "Unknown",
            proponent: "Unknown",
            type: "CRT", // Default type
            assessed_by: "",
            index_code: "",
          };

          // Prepare data for backend
          const circleData = {
            geom: wkt,
            geometry_type: "Circle", // Explicitly set as Circle
            latitude: center.lat,
            longitude: center.lng,
            sitio: formData.sitio,
            barangay: formData.barangay,
            municipal: formData.municipal,
            province: formData.province,
            proponent: formData.proponent,
            type: formData.type,
            shape_area: circleMetrics.area,
            shape_length: circleMetrics.perimeter,
            month: now.getMonth() + 1,
            year: now.getFullYear(),
            assessed_by: formData.assessed_by,
            index_code: formData.index_code,
            name: `Circle_${center.lat.toFixed(6)}_${center.lng.toFixed(6)}`,
          };

          console.log("Saving circle data:", circleData);
          console.log("Circle geometry_type:", circleData.geometry_type);

          // Send data to backend
          setStatusMessage("Saving circle to database...");
          try {
            const response = await fetch(
              `${
                import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
              }/api/save-polygon/`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(circleData),
              }
            );

            // Store the response text before checking if it's ok
            let responseText;
            try {
              responseText = await response.text();
              console.log("Circle save response:", responseText);
            } catch (error) {
              console.error("Error reading response:", error);
              responseText = "Could not read response";
            }

            if (!response.ok) {
              console.error("Error saving circle:", responseText);
              throw new Error(
                `Failed to save circle: ${response.status} ${response.statusText}`
              );
            }

            // Parse the response if it's valid JSON
            let result;
            try {
              result = JSON.parse(responseText);
            } catch (error) {
              console.error("Error parsing response as JSON:", error);
              result = { message: "Circle saved but couldn't parse response" };
            }

            console.log("Circle saved successfully:", result);
            setStatusMessage("Circle saved successfully");

            // Clear status message after 5 seconds
            setTimeout(() => {
              setStatusMessage("");
            }, 5000);

            // Mark as saved
            item.saved = true;

            // Update popup with success message
            item.layer.bindPopup(`<div>
              <h4>Circle Saved Successfully</h4>
              <p>Radius: ${radius.toFixed(2)} m</p>
              <p>Shape Leng: ${circleMetrics.perimeter}</p>
              <p>Shape Area: ${circleMetrics.area}</p>
              <p>Barangay: ${formData.barangay}</p>
              <p>Municipal: ${formData.municipal}</p>
              <p>Assessed by: ${formData.assessed_by || "N/A"}</p>
              <p>Index Code: ${formData.index_code || "N/A"}</p>
              <p>Proponent: ${formData.proponent || "N/A"}</p>
              <p>Province: ${formData.province}</p>
              <p>Type: ${formData.type}</p>
              <p>Geometry Type: Circle</p>
              <p>Month: ${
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
              <p>Year: ${now.getFullYear()}</p>
              <p>Center Lat: ${center.lat.toFixed(6)}</p>
              <p>Center Long: ${center.lng.toFixed(6)}</p>
            </div>`);

            successCount++;
          } catch (error) {
            console.error(`Error saving ${item.type}:`, error);
            errorCount++;

            // Update popup with error message
            item.layer.bindPopup(`<div>
              <h4>Error Saving ${
                item.type.charAt(0).toUpperCase() + item.type.slice(1)
              }</h4>
              <p>${error.message || "Unknown error"}</p>
            </div>`);
          }
        } else if (item.type === "marker") {
          // Handle marker saving
          const latlng = item.layer.getLatLng();

          // Get current date for month and year
          const now = new Date();

          // Get location name if available
          const locationName =
            item.layer.feature?.properties?.locationName || "Unknown Location";

          // Prepare data for backend
          const markerData = {
            geometry_type: "Marker", // Explicitly set as Marker
            latitude: latlng.lat,
            longitude: latlng.lng,
            name: `Marker_${latlng.lat.toFixed(6)}_${latlng.lng.toFixed(6)}`,
            month: now.getMonth() + 1,
            year: now.getFullYear(),
            type: "User Marker",
          };

          console.log("Saving marker data:", markerData);
          console.log("Marker geometry_type:", markerData.geometry_type);

          // Send data to backend
          setStatusMessage("Saving marker to database...");
          try {
            const response = await fetch(
              `${
                import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
              }/api/save-polygon/`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(markerData),
              }
            );

            // Store the response text before checking if it's ok
            let responseText;
            try {
              responseText = await response.text();
              console.log("Marker save response:", responseText);
            } catch (error) {
              console.error("Error reading response:", error);
              responseText = "Could not read response";
            }

            if (!response.ok) {
              console.error("Error saving marker:", responseText);
              throw new Error(
                `Failed to save marker: ${response.status} ${response.statusText}`
              );
            }

            // Parse the response if it's valid JSON
            let result;
            try {
              result = JSON.parse(responseText);
            } catch (error) {
              console.error("Error parsing response as JSON:", error);
              result = { message: "Marker saved but couldn't parse response" };
            }

            console.log("Marker saved successfully:", result);
            setStatusMessage("Marker saved successfully");

            // Clear status message after 5 seconds
            setTimeout(() => {
              setStatusMessage("");
            }, 5000);

            // Mark as saved
            item.saved = true;

            // Update popup with success message
            item.layer.bindPopup(`<div>
              <h4>Marker Saved Successfully</h4>
              <p>Location: ${locationName}</p>
              <p>Lat: ${latlng.lat.toFixed(6)}</p>
              <p>Long: ${latlng.lng.toFixed(6)}</p>
              <p>Saved to database with ID: ${result.id}</p>
            </div>`);

            successCount++;
          } catch (error) {
            console.error(`Error saving ${item.type}:`, error);
            errorCount++;

            // Update popup with error message
            item.layer.bindPopup(`<div>
              <h4>Error Saving ${
                item.type.charAt(0).toUpperCase() + item.type.slice(1)
              }</h4>
              <p>${error.message || "Unknown error"}</p>
            </div>`);
          }
        } else if (item.type === "polyline") {
          // Handle polyline saving - similar to polygon but with different WKT format
          const latlngs = item.layer.getLatLngs();

          // Convert to WKT format
          let wkt = "LINESTRING(";
          latlngs.forEach((latlng, index) => {
            wkt += `${latlng.lng} ${latlng.lat}`;
            if (index < latlngs.length - 1) {
              wkt += ",";
            }
          });
          wkt += ")";

          // Calculate length
          const length = calculatePolylineLength(item.layer);

          // Get current date for month and year
          const now = new Date();

          // Use form data if available, otherwise use defaults
          const formData = item.data?.formData || {
            sitio: "Unknown",
            barangay: "Unknown",
            municipal: "Unknown",
            province: "Unknown",
            proponent: "Unknown",
            type: "CRT", // Default type
            assessed_by: "",
            index_code: "",
          };

          // Prepare data for backend
          const lineData = {
            geom: wkt,
            geometry_type: "LineString",
            sitio: formData.sitio,
            barangay: formData.barangay,
            municipal: formData.municipal,
            province: formData.province,
            proponent: formData.proponent,
            type: formData.type,
            shape_length: length,
            month: now.getMonth() + 1,
            year: now.getFullYear(),
            assessed_by: formData.assessed_by,
            index_code: formData.index_code,
          };

          console.log("Saving polyline data:", lineData);
          console.log("Polyline geometry_type:", lineData.geometry_type);

          // Send data to backend
          setStatusMessage("Saving polyline to database...");
          try {
            const response = await fetch(
              `${
                import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
              }/api/save-polygon/`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(lineData),
              }
            );

            // Store the response text before checking if it's ok
            let responseText;
            try {
              responseText = await response.text();
              console.log("Polyline save response:", responseText);
            } catch (error) {
              console.error("Error reading response:", error);
              responseText = "Could not read response";
            }

            if (!response.ok) {
              console.error("Error saving polyline:", responseText);
              throw new Error(
                `Failed to save polyline: ${response.status} ${response.statusText}`
              );
            }

            // Parse the response if it's valid JSON
            let result;
            try {
              result = JSON.parse(responseText);
            } catch (error) {
              console.error("Error parsing response as JSON:", error);
              result = {
                message: "Polyline saved but couldn't parse response",
              };
            }

            console.log("Polyline saved successfully:", result);
            setStatusMessage("Polyline saved successfully");

            // Clear status message after 5 seconds
            setTimeout(() => {
              setStatusMessage("");
            }, 5000);

            // Mark as saved
            item.saved = true;

            // Update popup with success message
            item.layer.bindPopup(`<div>
              <h4>Polyline Saved Successfully</h4>
              <p>Length: ${length}</p>
              <p>Barangay: ${formData.barangay}</p>
              <p>Municipal: ${formData.municipal}</p>
              <p>Province: ${formData.province}</p>
              <p>Saved to database with ID: ${result.id}</p>
            </div>`);

            successCount++;
          } catch (error) {
            console.error(`Error saving ${item.type}:`, error);
            errorCount++;

            // Update popup with error message
            item.layer.bindPopup(`<div>
              <h4>Error Saving ${
                item.type.charAt(0).toUpperCase() + item.type.slice(1)
              }</h4>
              <p>${error.message || "Unknown error"}</p>
            </div>`);
          }
        }
      } catch (error) {
        console.error(`Error saving ${item.type}:`, error);
        errorCount++;

        // Update popup with error message
        item.layer.bindPopup(`<div>
          <h4>Error Saving ${
            item.type.charAt(0).toUpperCase() + item.type.slice(1)
          }</h4>
          <p>${error.message || "Unknown error"}</p>
        </div>`);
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
   * Create popup content for a layer
   *
   * @param {L.Layer} layer - Leaflet layer
   * @returns {string} HTML popup content
   */

  /**
   * Create popup content for a layer
   *
   * @param {L.Layer} layer - Leaflet layer
   * @returns {string} HTML popup content
   * mao ni ang sa drawings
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
        properties.shape_leng ||
        properties.Perimeter ||
        "N/A";

      // Convert to km if it's a number
      if (distance !== "N/A") {
        const distanceValue = parseFloat(distance);
        distance = (distanceValue / 1000).toFixed(3) + " km";
      }

      // Create polyline-specific popup content
      return `<div class="popup-content m-4">
        <h2 class="mt-3 mb-3 text-center text-2xl font-bold text-[#213555]">Distance: <span class="font-medium text-black">${distance}</span></h2>
        <div class="flex justify-center">
            <h3 class="text-m mr-4"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${center.lat.toFixed(
              6
            )}</span></h3>
            <h3 class="text-m"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${center.lng.toFixed(
              6
            )}</span></h3>
        </div>
        <hr class="my-2 border-t border-[#213555]"> <!-- Horizontal line added here -->
        <div class="text-justify text-center">
            <p class="mb-2"><strong class="text-[#213555]">Sitio:</strong> <span class="font-medium text-black"> ${
              properties.sitio || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Barangay:</strong> <span class="font-medium text-black"> ${
              properties.barangay || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Municipality:</strong> <span class="font-medium text-black"> ${
              properties.municipal || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Assessed By:</strong> <span class="font-medium text-black"> ${
              properties.assessed_by || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Index Code:</strong> <span class="font-medium text-black"> ${
              properties.index_code || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Proponent:</strong> <span class="font-medium text-black"> ${
              properties.proponent || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Province:</strong> <span class="font-medium text-black"> ${
              properties.province || "N/A"
            }</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Type:</strong> <span class="font-medium text-black">${
              properties.type || "N/A"
            }</span></p>
        </div>
        <div class="text-center">
            <button id="add-info-button" class="bg-[#213555] text-white font-bold py-2 px-4 rounded hover:bg-[#1a2a44]">Add Information</button>
        </div>
      </div>`;
    }

    // For markers, only show coordinates and location name
    if (layer instanceof L.Marker) {
      const latlng = layer.getLatLng();
      const locationName = properties.locationName || "Fetching location...";
      return `<div class="popup-content m-2">
        <h2 class="mb-5 text-center text-lg font-bold text-[#213555]">${locationName}</h2>
        <div class="flex justify-center mb-5">
            <h3 class="text-m mr-4"><strong class="text-[#213555]">Latitude:</strong> <span class="font-medium text-black">${latlng.lat.toFixed(
              6
            )}</span></h3>
            <h3 class="text-m"><strong class="text-[#213555]">Longitude:</strong> <span class="font-medium text-black">${latlng.lng.toFixed(
              6
            )}</span></h3>
        </div>
      </div>`;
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

    // Format area and perimeter
    if (area !== "N/A") {
      area = parseFloat(area).toFixed(7);
    }

    if (perimeter !== "N/A") {
      perimeter = parseFloat(perimeter).toFixed(8);
    }

    // Get center coordinates - handle circles differently
    let center;

    if (layer instanceof L.Circle) {
      // For circles, use getLatLng directly
      center = layer.getLatLng();
    } else if (layer.getBounds) {
      // For polygons and rectangles
      center = layer.getBounds().getCenter();
    } else if (layer.getLatLng) {
      // Fallback for any layer with getLatLng method
      center = layer.getLatLng();
    } else {
      // Default if no method is available
      center = { lat: 0, lng: 0 };
    }

    // Create popup content for other shapes
    return `<div class="popup-content m-2">
        <p class="mb-2"><strong class="text-[#213555]">Shape Length:</strong> <span class="font-medium text-black">${perimeter}</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Shape Area:</strong> <span class="font-medium text-black">${area}</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Sitio:</strong> <span class="font-medium text-black">${
          properties.sitio || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Barangay:</strong> <span class="font-medium text-black">${
          properties.barangay || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Municipality:</strong> <span class="font-medium text-black">${
          properties.municipal || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Assessed By:</strong> <span class="font-medium text-black">${
          properties.assessed_by || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Index Code:</strong> <span class="font-medium text-black">${
          properties.index_code || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Proponent:</strong> <span class="font-medium text-black">${
          properties.proponent || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Province:</strong> <span class="font-medium text-black">${
          properties.province || "N/A"
        }</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Type:</strong> <span class="font-medium text-black">${
          properties.type || "N/A"
        }</span></p>
        ${
          center
            ? `<p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${center.lat.toFixed(
                6
              )}</span></p>
        <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${center.lng.toFixed(
          6
        )}</span></p>
            `
            : ""
        }
        <p class="mt-4 text-center">
            <button id="add-info-button" class="bg-[#213555] text-white font-bold py-2 px-4 rounded hover:hover:bg-[#1a2a44]">Add Information</button>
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
          const radius =
            feature.properties._radius ||
            (feature.properties.radius
              ? parseFloat(feature.properties.radius.replace(/[^\d.]/g, ""))
              : 100);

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
        // For circles, use getLatLng directly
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

      // Get area and perimeter for formatting - check for common field names in shapefiles
      let area =
        currentPolygon.feature.properties.Shape_Area ||
        currentPolygon.feature.properties.SHAPE_AREA ||
        currentPolygon.feature.properties.shape_area ||
        currentPolygon.feature.properties.Area ||
        "N/A";
      let perimeter =
        currentPolygon.feature.properties.Shape_Leng ||
        currentPolygon.feature.properties.SHAPE_LENG ||
        currentPolygon.feature.properties.shape_leng ||
        currentPolygon.feature.properties.Perimeter ||
        "N/A";

      // Format area and perimeter
      if (area !== "N/A") {
        area = parseFloat(area).toFixed(7);
      }

      if (perimeter !== "N/A") {
        perimeter = parseFloat(perimeter).toFixed(8);
      }

      // Create popup content with the exact format requested
      const popupContent = createPopupContent(currentPolygon);

      // Update the popup content
      currentPolygon.setPopupContent(popupContent);

      // Save to state to persist changes
      saveDrawingsToState();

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
              // Clear saved drawings state
              setSavedDrawings([]);
              // Reset drawn items data
              setDrawnItemsData([]);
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

        {/* Load Shapefile Submissions Button */}
        <button
          onClick={handleLoadShapefileSubmissions}
          className={`p-2 rounded-lg ${
            isLoading ? "bg-blue-300" : "bg-blue-500 hover:bg-blue-600"
          } text-white`}
          disabled={isLoading}
          title="Load Features from Shapefile Submissions"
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
                  { label: "Assessed by", name: "assessed_by" },
                  { label: "Index Code", name: "index_code" },
                ].map(({ label, name, required }) => (
                  <div key={name}>
                    {name === "province" ? (
                      <label className="block text-sm font-semibold text-gray-700">
                        {label}:
                        <select
                          name={name}
                          value={polygonFormData[name]}
                          onChange={handlePolygonFormChange}
                          required={required}
                          className="mt-1 block w-full rounded-lg border border-gray-300 shadow-sm px-3 py-2 focus:border-blue-500 focus:ring focus:ring-blue-200"
                        >
                          <option value="">Select Province</option>
                          <option value="Abra">Abra</option>
                          <option value="Agusan del Norte">
                            Agusan del Norte
                          </option>
                          <option value="Agusan del Sur">Agusan del Sur</option>
                          <option value="Aklan">Aklan</option>
                          <option value="Albay">Albay</option>
                          <option value="Antique">Antique</option>
                          <option value="Apayao">Apayao</option>
                          <option value="Aurora">Aurora</option>
                          <option value="Basilan">Basilan</option>
                          <option value="Bataan">Bataan</option>
                          <option value="Batanes">Batanes</option>
                          <option value="Batangas">Batangas</option>
                          <option value="Benguet">Benguet</option>
                          <option value="Biliran">Biliran</option>
                          <option value="Bohol">Bohol</option>
                          <option value="Bukidnon">Bukidnon</option>
                          <option value="Bulacan">Bulacan</option>
                          <option value="Cagayan">Cagayan</option>
                          <option value="Camarines Norte">
                            Camarines Norte
                          </option>
                          <option value="Camarines Sur">Camarines Sur</option>
                          <option value="Camiguin">Camiguin</option>
                          <option value="Capiz">Capiz</option>
                          <option value="Catanduanes">Catanduanes</option>
                          <option value="Cavite">Cavite</option>
                          <option value="Cebu">Cebu</option>
                          <option value="Compostela Valley">
                            Compostela Valley
                          </option>
                          <option value="Cotabato">Cotabato</option>
                          <option value="Davao de Oro">Davao de Oro</option>
                          <option value="Davao del Norte">
                            Davao del Norte
                          </option>
                          <option value="Davao del Sur">Davao del Sur</option>
                          <option value="Davao Oriental">Davao Oriental</option>
                          <option value="Dinagat Islands">
                            Dinagat Islands
                          </option>
                          <option value="Eastern Samar">Eastern Samar</option>
                          <option value="Guimaras">Guimaras</option>
                          <option value="Ifugao">Ifugao</option>
                          <option value="Ilocos Norte">Ilocos Norte</option>
                          <option value="Ilocos Sur">Ilocos Sur</option>
                          <option value="Iloilo">Iloilo</option>
                          <option value="Isabela">Isabela</option>
                          <option value="Kalinga">Kalinga</option>
                          <option value="La Union">La Union</option>
                          <option value="Laguna">Laguna</option>
                          <option value="Lanao del Norte">
                            Lanao del Norte
                          </option>
                          <option value="Lanao del Sur">Lanao del Sur</option>
                          <option value="Leyte">Leyte</option>
                          <option value="Maguindanao">Maguindanao</option>
                          <option value="Marinduque">Marinduque</option>
                          <option value="Masbate">Masbate</option>
                          <option value="Misamis Occidental">
                            Misamis Occidental
                          </option>
                          <option value="Misamis Oriental">
                            Misamis Oriental
                          </option>
                          <option value="Mountain Province">
                            Mountain Province
                          </option>
                          <option value="Negros Occidental">
                            Negros Occidental
                          </option>
                          <option value="Negros Oriental">
                            Negros Oriental
                          </option>
                          <option value="Northern Samar">Northern Samar</option>
                          <option value="Nueva Ecija">Nueva Ecija</option>
                          <option value="Nueva Vizcaya">Nueva Vizcaya</option>
                          <option value="Occidental Mindoro">
                            Occidental Mindoro
                          </option>
                          <option value="Oriental Mindoro">
                            Oriental Mindoro
                          </option>
                          <option value="Palawan">Palawan</option>
                          <option value="Pampanga">Pampanga</option>
                          <option value="Pangasinan">Pangasinan</option>
                          <option value="Quezon">Quezon</option>
                          <option value="Quirino">Quirino</option>
                          <option value="Rizal">Rizal</option>
                          <option value="Romblon">Romblon</option>
                          <option value="Samar">Samar</option>
                          <option value="Sarangani">Sarangani</option>
                          <option value="Siquijor">Siquijor</option>
                          <option value="Sorsogon">Sorsogon</option>
                          <option value="South Cotabato">South Cotabato</option>
                          <option value="Southern Leyte">Southern Leyte</option>
                          <option value="Sultan Kudarat">Sultan Kudarat</option>
                          <option value="Sulu">Sulu</option>
                          <option value="Surigao del Norte">
                            Surigao del Norte
                          </option>
                          <option value="Surigao del Sur">
                            Surigao del Sur
                          </option>
                          <option value="Tarlac">Tarlac</option>
                          <option value="Tawi-Tawi">Tawi-Tawi</option>
                          <option value="Zambales">Zambales</option>
                          <option value="Zamboanga del Norte">
                            Zamboanga del Norte
                          </option>
                          <option value="Zamboanga del Sur">
                            Zamboanga del Sur
                          </option>
                          <option value="Zamboanga Sibugay">
                            Zamboanga Sibugay
                          </option>
                        </select>
                      </label>
                    ) : (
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
                    )}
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
                      <option value="User Submitted">Select Type</option>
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
