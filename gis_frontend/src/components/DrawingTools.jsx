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
import * as turf from '@turf/turf'; // Import Turf.js for shape metrics calculations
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
 * Calculates area, perimeter, and centroid for a polygon
 * @param {Array} coordinates - Array of [lng, lat] coordinates
 * @returns {Object} Object with area, length, and centroid
 */
const calculateShapeMetrics = (coordinates) => {
  if (!coordinates || coordinates.length < 3) {
    console.warn("Invalid coordinates for shape metrics calculation");
    return { area: 0, length: 0, centroid: [0, 0] };
  }
  
  try {
    // Create a GeoJSON polygon
    const geojson = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [coordinates]
      }
    };
    
    // Calculate area in square meters
    const area = turf.area(geojson);
    
    // Calculate perimeter (length) in meters
    const length = turf.length(geojson, { units: 'meters' }) * 1000;
    
    // Calculate centroid
    const centroid = turf.centroid(geojson);
    const centroidCoords = centroid.geometry.coordinates;
    
    return {
      area,
      length,
      centroid: centroidCoords
    };
  } catch (error) {
    console.error("Error calculating shape metrics:", error);
    return { area: 0, length: 0, centroid: [0, 0] };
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

  const [transactionId, setTransactionId] = useState(() => {
    // Check if transaction_id exists in localStorage; if not, generate a new one
    const storedTransaction = localStorage.getItem("transaction_id");
    return storedTransaction ? storedTransaction : uuidv4();
  });

  // State for polygon form popup
  const [showPolygonForm, setShowPolygonForm] = useState(false);
  const [currentPolygon, setCurrentPolygon] = useState(null);
  const [polygonFormData, setPolygonFormData] = useState({
    shape_area: 0,
    shape_length: 0,
    latitude: 0,
    longitude: 0,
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
        }/api/'request-forms/`,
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
    const polygons = []; // Array to store polygon data for localStorage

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

        // For polygon-like shapes, extract data for localStorage
        if (layer.getLatLngs && (layer.feature.properties.type === "Polygon" || 
                                layer.feature.properties.type === "Rectangle")) {
          try {
            // Get coordinates
            const latLngs = layer.getLatLngs()[0];
            
            // Convert to array of [lng, lat] for GeoJSON
            const geoJsonCoords = latLngs.map(coord => [coord.lng, coord.lat]);
            
            // Calculate metrics
            const area = layer.feature.properties.Area ? 
              parseFloat(layer.feature.properties.Area.replace(/[^0-9.]/g, '')) : 0;
            const perimeter = layer.feature.properties.Perimeter ? 
              parseFloat(layer.feature.properties.Perimeter.replace(/[^0-9.]/g, '')) : 0;
            
            // Get center coordinates
            const center = L.polygon(latLngs).getBounds().getCenter();
            
            // Create WKT representation
            let geometryWKT;
            if (latLngs.length > 0) {
              const firstPoint = latLngs[0];
              const lastPoint = latLngs[latLngs.length - 1];
              
              if (firstPoint.lat !== lastPoint.lat || firstPoint.lng !== lastPoint.lng) {
                // If the first and last points are not the same, add the first point to close the polygon
                geometryWKT = `POLYGON((${latLngs.map(coord => `${coord.lng} ${coord.lat}`).join(", ")}, ${firstPoint.lng} ${firstPoint.lat}))`;
                console.log("Closed polygon by adding first point to the end");
              } else {
                geometryWKT = `POLYGON((${latLngs.map(coord => `${coord.lng} ${coord.lat}`).join(", ")}))`;
              }
            } else {
              geometryWKT = `POLYGON((${latLngs.map(coord => `${coord.lng} ${coord.lat}`).join(", ")}))`;
            }
            
            // Create polygon object
            const polygon = {
              geometry: geometryWKT,
              shape_area: area,
              shape_length: perimeter,
              latitude: center.lat,
              longitude: center.lng,
              formatted_area: layer.feature.properties.Area,
              formatted_length: layer.feature.properties.Perimeter,
              id: layer.feature.properties.id
            };
            
            // Add to polygons array
            polygons.push(polygon);
            console.log(`Added polygon with area ${polygon.formatted_area} and perimeter ${polygon.formatted_length}`);
          } catch (e) {
            console.error("Error processing polygon for localStorage:", e);
          }
        }
      } catch (error) {
        console.error("Error saving layer to state:", error);
      }
    });

    // Save to state
    setSavedDrawings(layers);
    console.log(`Saved ${layers.length} drawn items to state`);
    
    // Save polygons to localStorage if we have any
    if (polygons.length > 0) {
      localStorage.setItem("drawn_polygons", JSON.stringify(polygons));
      console.log(`Saved ${polygons.length} polygons to localStorage`);
      
      // For backward compatibility, also save the first polygon's data
      const firstPolygon = polygons[0];
      localStorage.setItem("polygon_geometry", firstPolygon.geometry);
      localStorage.setItem("shape_area", firstPolygon.shape_area.toString());
      localStorage.setItem("shape_length", firstPolygon.shape_length.toString());
      localStorage.setItem("latitude", firstPolygon.latitude.toString());
      localStorage.setItem("longitude", firstPolygon.longitude.toString());
      localStorage.setItem("formatted_area", firstPolygon.formatted_area);
      localStorage.setItem("formatted_length", firstPolygon.formatted_length);
      localStorage.setItem("polygon_ready", "true");
      
      // Dispatch a custom event to notify other components
      const event = new CustomEvent('polygonsUpdated', { 
        detail: { count: polygons.length } 
      });
      document.dispatchEvent(event);
      console.log("Dispatched polygonsUpdated event with count:", polygons.length);
    }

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

      // Check if the polygon submission was completed
      const isSubmissionCompleted = localStorage.getItem("polygon_submission_completed") === "true";
      
      // Only show warning if there are unsaved changes and submission is not completed
      if ((hasUnsavedChanges || hasDrawings) && !isSubmissionCompleted) {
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

      // Set the geometry type in localStorage
      localStorage.setItem("geometry_type", "Polygon");
      localStorage.setItem("polygonCompleted", "true");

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
      
      // Set the geometry type in localStorage
      localStorage.setItem("geometry_type", "LineString");
      localStorage.setItem("polygonCompleted", "true");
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
      
      // Set the geometry type in localStorage
      localStorage.setItem("geometry_type", "Point");
      localStorage.setItem("polygonCompleted", "true");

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
      
      // Set the geometry type in localStorage
      localStorage.setItem("geometry_type", "Circle");
      localStorage.setItem("polygonCompleted", "true");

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
       
       // Store in localStorage for submission
       localStorage.setItem("shape_length", distanceValue.toString());
     }
 
     // Store center coordinates
     localStorage.setItem("latitude", center.lat.toFixed(6));
     localStorage.setItem("longitude", center.lng.toFixed(6));
     
     // Store the actual coordinates for the polyline
     if (layer.getLatLngs) {
       const latlngs = layer.getLatLngs();
       const coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
       localStorage.setItem("coordinates", JSON.stringify(coordinates));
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
     </div>`;
   }
 
   // For markers, only show coordinates and location name
   if (layer instanceof L.Marker) {
     const latlng = layer.getLatLng();
     const locationName = properties.locationName || "Fetching location...";
     
     // Store marker data in localStorage
     localStorage.setItem("latitude", latlng.lat.toFixed(6));
     localStorage.setItem("longitude", latlng.lng.toFixed(6));
     localStorage.setItem("locationName", locationName);
     
     // Set a flag to indicate this is a marker
     localStorage.setItem("geometry_type", "Point");
     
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
     // Store in localStorage for submission
     localStorage.setItem("shape_area", parseFloat(area).toString());
   }
 
   if (perimeter !== "N/A") {
     perimeter = parseFloat(perimeter).toFixed(8);
     // Store in localStorage for submission
     localStorage.setItem("shape_length", parseFloat(perimeter).toString());
   }
 
   // Get center coordinates - handle circles differently
   let center;
 
   if (layer instanceof L.Circle) {
     // For circles, use getLatLng directly
     center = layer.getLatLng();
     
     // Store circle-specific data
     localStorage.setItem("geometry_type", "Circle");
     localStorage.setItem("radius", layer.getRadius().toString());
     
     // Store the actual coordinates for the circle
     const radius = layer.getRadius();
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
     
   } else if (layer instanceof L.Polygon || layer instanceof L.Rectangle) {
     // For polygons and rectangles
     center = layer.getBounds().getCenter();
     
     // Store polygon-specific data
     localStorage.setItem("geometry_type", "Polygon");
     
     // Store the actual coordinates for the polygon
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
     }
   } else if (layer.getLatLng) {
     // Fallback for any layer with getLatLng method
     center = layer.getLatLng();
   } else {
     // Default if no method is available
     center = { lat: 0, lng: 0 };
   }
   
   // Store center coordinates
   if (center) {
     localStorage.setItem("latitude", center.lat.toFixed(6));
     localStorage.setItem("longitude", center.lng.toFixed(6));
   }
 
   // Set flag to indicate we have a valid shape
   localStorage.setItem("polygonCompleted", "true");
 
   // Create popup content for other shapes
   return `<div class="popup-content m-2">
       <p class="mb-2"><strong class="text-[#213555]">Shape Length:</strong> <span class="font-medium text-black">${perimeter}</span></p>
       <p class="mb-2"><strong class="text-[#213555]">Shape Area:</strong> <span class="font-medium text-black">${area}</span></p>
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
              
              // Clear localStorage items related to polygon submission
              localStorage.removeItem("coordinates");
              localStorage.removeItem("latitude");
              localStorage.removeItem("longitude");
              localStorage.removeItem("shape_area");
              localStorage.removeItem("shape_length");
              localStorage.removeItem("geometry_type");
              localStorage.removeItem("polygonCompleted");
              localStorage.removeItem("geo_file_uploaded");
              localStorage.removeItem("uploaded_file_type");
              localStorage.removeItem("drawn_polygons");
              localStorage.removeItem("popup_polygon_completed");
              
              // Dispatch an event to notify other components (like LayersControl)
              const event = new CustomEvent("drawingsClearedEvent");
              document.dispatchEvent(event);
              
              // Dispatch an event to notify PolygonSubmitButton component
              const polygonClearedEvent = new CustomEvent("polygonClearedEvent");
              document.dispatchEvent(polygonClearedEvent);
              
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

      </div>
    </div>
  );
};

export default DrawingTools;
