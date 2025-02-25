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
  IoTrashOutline,
  IoSaveOutline,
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
  const drawingLayerRef = useRef(null);

  // State to store location information
  const [locationInfo, setLocationInfo] = useState({});

  // State to control the visibility of the dropdown
  const [showDropdown, setShowDropdown] = useState(false);

  /**
   * Function to get location name from coordinates
   *
   * Uses reverse geocoding to fetch location name
   *
   * @param {number} lat Latitude
   * @param {number} lng Longitude
   * @returns {string} Location name or error message
   */
  const getLocationName = async (lat, lng) => {
    // Fetch location name using reverse geocoding
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        {
          headers: {
            "Accept-Language": "en-US,en;q=0.9",
            "User-Agent": "GIS-Application",
          },
        }
      );
      const data = await response.json();
      // Return location name or error message if not found
      return data.display_name || "Location name not found";
    } catch (error) {
      // Log error if fetching location name fails
      console.error("Error fetching location name:", error);
      // Return error message if location name not found
      return "Location name not found";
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
    const items = [];
    featureGroup.eachLayer((layer) => {
      let item = null;
      if (layer instanceof L.Marker) {
        const latlng = layer.getLatLng();
        item = {
          type: "point",
          lat: latlng.lat,
          lng: latlng.lng,
          locationName: layer.locationName,
        };
      } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
        item = {
          type: "line",
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            weight: layer.options.weight,
          },
        };
      } else if (
        layer instanceof L.Polygon &&
        !(layer instanceof L.Rectangle)
      ) {
        item = {
          type: "polygon",
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity,
          },
        };
      } else if (layer instanceof L.Rectangle) {
        const bounds = layer.getBounds();
        item = {
          type: "rectangle",
          bounds: {
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest(),
          },
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity,
          },
        };
      } else if (layer instanceof L.Circle) {
        item = {
          type: "circle",
          center: layer.getLatLng(),
          radius: layer.getRadius(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity,
          },
        };
      }
      if (item) {
        items.push(item);
      }
    });
    localStorage.setItem("drawnItems", JSON.stringify(items));
  };

  /**
   * Restore drawn items from localStorage
   *
   * Deserializes drawn items from localStorage and adds them to the map
   */
  const restoreDrawnItems = () => {
    const savedItems = localStorage.getItem("drawnItems");
    if (!savedItems || !drawnItemsRef.current) return;

    try {
      const items = JSON.parse(savedItems);
      items.forEach((item) => {
        let layer;
        switch (item.type) {
          case "point":
            layer = L.marker([item.lat, item.lng]);
            if (item.locationName) {
              layer.locationName = item.locationName;
              layer.on("click", function (e) {
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(
                    createPointPopup(item.locationName, item.lat, item.lng)
                  );

                layer.bindPopup(popup);
                layer.openPopup();

                setupPopupButtons(layer);
              });
            }
            break;
          case "line":
            layer = L.polyline(item.latlngs, {
              color: item.options?.color || "#FF9100",
              weight: item.options?.weight || 5,
            });

            // Add distance calculation for lines
            const latlngs = layer.getLatLngs();
            let totalDistance = 0;
            const segmentDistances = [];

            for (let i = 0; i < latlngs.length - 1; i++) {
              const distance = map.distance(latlngs[i], latlngs[i + 1]);
              segmentDistances.push(distance);
              totalDistance += distance;
            }

            layer.on("click", function (e) {
              let selectedUnit = "km";

              const updatePopup = () => {
                const content = createDistancePopup(
                  segmentDistances,
                  totalDistance,
                  selectedUnit
                );
                layer.setPopupContent(content);
                setupPopupButtons(layer);

                const selector = document.getElementById("unitSelector");
                if (selector) {
                  // Remove existing listeners to prevent duplicates
                  const newSelector = selector.cloneNode(true);
                  selector.parentNode.replaceChild(newSelector, selector);
                  newSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              };

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(
                  createDistancePopup(segmentDistances, totalDistance, selectedUnit)
                );

              layer.bindPopup(popup);
              layer.openPopup();
              setupPopupButtons(layer);

              // Set up initial event listener after popup is opened
              layer.on('popupopen', function() {
                const selector = document.getElementById("unitSelector");
                if (selector) {
                  // Remove existing listeners to prevent duplicates
                  const newSelector = selector.cloneNode(true);
                  selector.parentNode.replaceChild(newSelector, selector);
                  newSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              });
            });
            break;
          case "polygon":
            layer = L.polygon(item.latlngs, {
              color: item.options?.color || "#E52020",
              fillColor: item.options?.fillColor || "#FB4141",
              fillOpacity: item.options?.fillOpacity || 0.5,
            });

            // Add area calculation
            const area = L.GeometryUtil.geodesicArea(item.latlngs[0]);

            layer.on("click", function (e) {
              let selectedUnit = "sqm";

              const updatePopup = () => {
                const content = createAreaPopup(area, selectedUnit);
                layer.setPopupContent(content);
                setupPopupButtons(layer);

                const selector = document.getElementById("areaUnitSelector");
                if (selector) {
                  // Remove existing listeners to prevent duplicates
                  const newSelector = selector.cloneNode(true);
                  selector.parentNode.replaceChild(newSelector, selector);
                  newSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              };

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(createAreaPopup(area, selectedUnit));

              layer.bindPopup(popup);
              layer.openPopup();
              setupPopupButtons(layer);

              // Set up initial event listener after popup is opened
              layer.on('popupopen', function() {
                const selector = document.getElementById("areaUnitSelector");
                if (selector) {
                  // Remove existing listeners to prevent duplicates
                  const newSelector = selector.cloneNode(true);
                  selector.parentNode.replaceChild(newSelector, selector);
                  newSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              });
            });
            break;
          case "rectangle":
            const bounds = L.latLngBounds(
              L.latLng(item.bounds.north, item.bounds.west),
              L.latLng(item.bounds.south, item.bounds.east)
            );
            layer = L.rectangle(bounds, {
              color: item.options?.color || "#06D001",
              fillColor: item.options?.fillColor || "#06D001",
              fillOpacity: item.options?.fillOpacity || 0.5,
            });

            // Add area calculation
            const rectangleArea = L.GeometryUtil.geodesicArea([
              [bounds.getNorth(), bounds.getEast()],
              [bounds.getNorth(), bounds.getWest()],
              [bounds.getSouth(), bounds.getWest()],
              [bounds.getSouth(), bounds.getEast()],
              [bounds.getNorth(), bounds.getEast()], // Close the polygon by repeating first point
            ].map((coords) => ({ lat: coords[0], lng: coords[1] })));

            layer.on("click", function (e) {
              let selectedUnit = "sqm";

              const updatePopup = () => {
                const content = createAreaPopup(rectangleArea, selectedUnit);
                layer.setPopupContent(content);
                setupPopupButtons(layer);

                const selector = document.getElementById("areaUnitSelector");
                if (selector) {
                  // Remove existing listeners to prevent duplicates
                  const newSelector = selector.cloneNode(true);
                  selector.parentNode.replaceChild(newSelector, selector);
                  newSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              };

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(createAreaPopup(rectangleArea, selectedUnit));

              layer.bindPopup(popup);
              layer.openPopup();
              setupPopupButtons(layer);

              // Set up initial event listener after popup is opened
              layer.on('popupopen', function() {
                const selector = document.getElementById("areaUnitSelector");
                if (selector) {
                  // Remove existing listeners to prevent duplicates
                  const newSelector = selector.cloneNode(true);
                  selector.parentNode.replaceChild(newSelector, selector);
                  newSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              });
            });
            break;
          case "circle":
            layer = L.circle(item.center, {
              radius: item.radius,
              color: item.options?.color || "#FFEB00",
              fillColor: item.options?.fillColor || "#FFEB00",
              fillOpacity: item.options?.fillOpacity || 0.5,
            });

            // Calculate area for circles (πr²)
            const circleArea = Math.PI * item.radius * item.radius;

            layer.on("click", function (e) {
              let selectedUnit = "sqm";
              let selectedRadiusUnit = "m";

              const updatePopup = () => {
                const content = createCirclePopup(
                  item.radius,
                  circleArea,
                  selectedUnit,
                  selectedRadiusUnit
                );
                layer.setPopupContent(content);
                setupPopupButtons(layer);

                const areaSelector = document.getElementById("areaUnitSelector");
                if (areaSelector) {
                  // Remove existing listeners to prevent duplicates
                  const newAreaSelector = areaSelector.cloneNode(true);
                  areaSelector.parentNode.replaceChild(newAreaSelector, areaSelector);
                  newAreaSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }

                const radiusSelector = document.getElementById("radiusUnitSelector");
                if (radiusSelector) {
                  // Remove existing listeners to prevent duplicates
                  const newRadiusSelector = radiusSelector.cloneNode(true);
                  radiusSelector.parentNode.replaceChild(newRadiusSelector, radiusSelector);
                  newRadiusSelector.addEventListener("change", (event) => {
                    selectedRadiusUnit = event.target.value;
                    updatePopup();
                  });
                }
              };

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(
                  createCirclePopup(
                    item.radius,
                    circleArea,
                    selectedUnit,
                    selectedRadiusUnit
                  )
                );

              layer.bindPopup(popup);
              layer.openPopup();
              setupPopupButtons(layer);

              // Set up initial event listener after popup is opened
              layer.on('popupopen', function() {
                const areaSelector = document.getElementById("areaUnitSelector");
                if (areaSelector) {
                  // Remove existing listeners to prevent duplicates
                  const newAreaSelector = areaSelector.cloneNode(true);
                  areaSelector.parentNode.replaceChild(newAreaSelector, areaSelector);
                  newAreaSelector.addEventListener("change", (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }

                const radiusSelector = document.getElementById("radiusUnitSelector");
                if (radiusSelector) {
                  // Remove existing listeners to prevent duplicates
                  const newRadiusSelector = radiusSelector.cloneNode(true);
                  radiusSelector.parentNode.replaceChild(newRadiusSelector, radiusSelector);
                  newRadiusSelector.addEventListener("change", (event) => {
                    selectedRadiusUnit = event.target.value;
                    updatePopup();
                  });
                }
              });
            });
            break;
        }

        if (layer) {
          drawnItemsRef.current.addLayer(layer);
        }
      });
    } catch (error) {
      console.error("Error restoring drawn items:", error);
    }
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
      localStorage.removeItem("drawnItems");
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

    // Update localStorage with remaining items
    const remainingItems = [];
    drawnItemsRef.current.eachLayer((layer) => {
      let item = null;
      if (layer instanceof L.Marker) {
        const latlng = layer.getLatLng();
        item = {
          type: "point",
          lat: latlng.lat,
          lng: latlng.lng,
          locationName: layer.locationName,
        };
      } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
        item = {
          type: "line",
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            weight: layer.options.weight,
          },
        };
      } else if (
        layer instanceof L.Polygon &&
        !(layer instanceof L.Rectangle)
      ) {
        item = {
          type: "polygon",
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity,
          },
        };
      } else if (layer instanceof L.Rectangle) {
        const bounds = layer.getBounds();
        item = {
          type: "rectangle",
          bounds: {
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest(),
          },
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity,
          },
        };
      } else if (layer instanceof L.Circle) {
        item = {
          type: "circle",
          center: layer.getLatLng(),
          radius: layer.getRadius(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity,
          },
        };
      }
      if (item) {
        remainingItems.push(item);
      }
    });
    localStorage.setItem("drawnItems", JSON.stringify(remainingItems));
    setShowDropdown(false);
    setDrawingMode(null);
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
        localStorage.removeItem("drawnItems");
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

      // Update localStorage with remaining items
      const remainingItems = [];
      drawnItemsRef.current.eachLayer((layer) => {
        let item = null;
        if (layer instanceof L.Marker) {
          const latlng = layer.getLatLng();
          item = {
            type: "point",
            lat: latlng.lat,
            lng: latlng.lng,
            locationName: layer.locationName,
          };
        } else if (
          layer instanceof L.Polyline &&
          !(layer instanceof L.Polygon)
        ) {
          item = {
            type: "line",
            latlngs: layer.getLatLngs(),
            options: {
              color: layer.options.color,
              weight: layer.options.weight,
            },
          };
        } else if (
          layer instanceof L.Polygon &&
          !(layer instanceof L.Rectangle)
        ) {
          item = {
            type: "polygon",
            latlngs: layer.getLatLngs(),
            options: {
              color: layer.options.color,
              fillColor: layer.options.fillColor,
              fillOpacity: layer.options.fillOpacity,
            },
          };
        } else if (layer instanceof L.Rectangle) {
          const bounds = layer.getBounds();
          item = {
            type: "rectangle",
            bounds: {
              north: bounds.getNorth(),
              south: bounds.getSouth(),
              east: bounds.getEast(),
              west: bounds.getWest(),
            },
            options: {
              color: layer.options.color,
              fillColor: layer.options.fillColor,
              fillOpacity: layer.options.fillOpacity,
            },
          };
        } else if (layer instanceof L.Circle) {
          item = {
            type: "circle",
            center: layer.getLatLng(),
            radius: layer.getRadius(),
            options: {
              color: layer.options.color,
              fillColor: layer.options.fillColor,
              fillOpacity: layer.options.fillOpacity,
            },
          };
        }
        if (item) {
          remainingItems.push(item);
        }
      });

      if (remainingItems.length > 0) {
        localStorage.setItem("drawnItems", JSON.stringify(remainingItems));
      } else {
        localStorage.removeItem("drawnItems");
      }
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

  // Initialize feature group for storing drawn items
  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

    // Add event listener for created items
    const handleDrawCreated = async (event) => {
      const layer = event.layer;

      if (event.layerType === "marker") {
        const latlng = layer.getLatLng();
        const locationName = await getLocationName(latlng.lat, latlng.lng);
        layer.locationName = locationName;

        layer.on("click", function (e) {
          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(
              createPointPopup(locationName, latlng.lat, latlng.lng)
            );

          layer.bindPopup(popup);
          layer.openPopup();

          setupPopupButtons(layer);
        });
      } else if (event.layerType === "polyline") {
        const latlngs = layer.getLatLngs();
        let totalDistance = 0;
        const segmentDistances = [];

        for (let i = 0; i < latlngs.length - 1; i++) {
          const distance = map.distance(latlngs[i], latlngs[i + 1]);
          segmentDistances.push(distance);
          totalDistance += distance;
        }

        layer.on("click", function (e) {
          let selectedUnit = "km";

          const updatePopup = () => {
            const content = createDistancePopup(
              segmentDistances,
              totalDistance,
              selectedUnit
            );
            layer.setPopupContent(content);
            setupPopupButtons(layer);

            const selector = document.getElementById("unitSelector");
            if (selector) {
              // Remove existing listeners to prevent duplicates
              const newSelector = selector.cloneNode(true);
              selector.parentNode.replaceChild(newSelector, selector);
              newSelector.addEventListener("change", (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }
          };

          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(
              createDistancePopup(segmentDistances, totalDistance, selectedUnit)
            );

          layer.bindPopup(popup);
          layer.openPopup();
          setupPopupButtons(layer);

          // Set up initial event listener after popup is opened
          layer.on('popupopen', function() {
            const selector = document.getElementById("unitSelector");
            if (selector) {
              // Remove existing listeners to prevent duplicates
              const newSelector = selector.cloneNode(true);
              selector.parentNode.replaceChild(newSelector, selector);
              newSelector.addEventListener("change", (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }
          });
        });
      } else if (
        event.layerType === "polygon" ||
        event.layerType === "rectangle"
      ) {
        // Calculate area for polygons and rectangles
        const area = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]);

        layer.on("click", function (e) {
          let selectedUnit = "sqm";

          const updatePopup = () => {
            const content = createAreaPopup(area, selectedUnit);
            layer.setPopupContent(content);
            setupPopupButtons(layer);

            const selector = document.getElementById("areaUnitSelector");
            if (selector) {
              // Remove existing listeners to prevent duplicates
              const newSelector = selector.cloneNode(true);
              selector.parentNode.replaceChild(newSelector, selector);
              newSelector.addEventListener("change", (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }
          };

          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(createAreaPopup(area, selectedUnit));

          layer.bindPopup(popup);
          layer.openPopup();
          setupPopupButtons(layer);

          // Set up initial event listener after popup is opened
          layer.on('popupopen', function() {
            const selector = document.getElementById("areaUnitSelector");
            if (selector) {
              // Remove existing listeners to prevent duplicates
              const newSelector = selector.cloneNode(true);
              selector.parentNode.replaceChild(newSelector, selector);
              newSelector.addEventListener("change", (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }
          });
        });
      } else if (event.layerType === "circle") {
        // Calculate area for circles (πr²)
        const radius = layer.getRadius(); // radius in meters
        const area = Math.PI * radius * radius;

        layer.on("click", function (e) {
          let selectedUnit = "sqm";
          let selectedRadiusUnit = "m";

          const updatePopup = () => {
            const content = createCirclePopup(
              radius,
              area,
              selectedUnit,
              selectedRadiusUnit
            );
            layer.setPopupContent(content);
            setupPopupButtons(layer);

            const areaSelector = document.getElementById("areaUnitSelector");
            if (areaSelector) {
              // Remove existing listeners to prevent duplicates
              const newAreaSelector = areaSelector.cloneNode(true);
              areaSelector.parentNode.replaceChild(newAreaSelector, areaSelector);
              newAreaSelector.addEventListener("change", (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }

            const radiusSelector = document.getElementById("radiusUnitSelector");
            if (radiusSelector) {
              // Remove existing listeners to prevent duplicates
              const newRadiusSelector = radiusSelector.cloneNode(true);
              radiusSelector.parentNode.replaceChild(newRadiusSelector, radiusSelector);
              newRadiusSelector.addEventListener("change", (event) => {
                selectedRadiusUnit = event.target.value;
                updatePopup();
              });
            }
          };

          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(
              createCirclePopup(radius, area, selectedUnit, selectedRadiusUnit)
            );

          layer.bindPopup(popup);
          layer.openPopup();
          setupPopupButtons(layer);

          // Set up initial event listener after popup is opened
          layer.on('popupopen', function() {
            const areaSelector = document.getElementById("areaUnitSelector");
            if (areaSelector) {
              // Remove existing listeners to prevent duplicates
              const newAreaSelector = areaSelector.cloneNode(true);
              areaSelector.parentNode.replaceChild(newAreaSelector, areaSelector);
              newAreaSelector.addEventListener("change", (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }

            const radiusSelector = document.getElementById("radiusUnitSelector");
            if (radiusSelector) {
              // Remove existing listeners to prevent duplicates
              const newRadiusSelector = radiusSelector.cloneNode(true);
              radiusSelector.parentNode.replaceChild(newRadiusSelector, radiusSelector);
              newRadiusSelector.addEventListener("change", (event) => {
                selectedRadiusUnit = event.target.value;
                updatePopup();
              });
            }
          });
        });
      }

      drawnItemsRef.current.addLayer(layer);
      saveDrawnItems(drawnItemsRef.current);
      setDrawingMode(null);
    };

    map.on(L.Draw.Event.CREATED, handleDrawCreated);

    // Restore previously drawn items
    const savedItems = localStorage.getItem("drawnItems");
    if (savedItems) {
      try {
        const items = JSON.parse(savedItems);
        items.forEach((item) => {
          let layer;
          switch (item.type) {
            case "line":
              layer = L.polyline(item.latlngs, {
                color: item.options?.color || "#FF9100",
                weight: item.options?.weight || 5,
              });

              // Add distance calculation for lines
              const latlngs = layer.getLatLngs();
              let totalDistance = 0;
              const segmentDistances = [];

              for (let i = 0; i < latlngs.length - 1; i++) {
                const distance = map.distance(latlngs[i], latlngs[i + 1]);
                segmentDistances.push(distance);
                totalDistance += distance;
              }

              layer.on("click", function (e) {
                let selectedUnit = "km";
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(
                    createDistancePopup(
                      segmentDistances,
                      totalDistance,
                      selectedUnit
                    )
                  );

                layer.bindPopup(popup);
                layer.openPopup();

                setupPopupButtons(layer);
              });
              break;
            case "point":
              layer = L.marker([item.lat, item.lng]);
              if (item.locationName) {
                layer.locationName = item.locationName;
                layer.on("click", function (e) {
                  const popup = L.popup()
                    .setLatLng(e.latlng)
                    .setContent(
                      createPointPopup(item.locationName, item.lat, item.lng)
                    );

                  layer.bindPopup(popup);
                  layer.openPopup();

                  setupPopupButtons(layer);
                });
              }
              break;
            case "polygon":
              layer = L.polygon(item.latlngs, {
                color: item.options?.color || "#E52020",
                fillColor: item.options?.fillColor || "#FB4141",
                fillOpacity: item.options?.fillOpacity || 0.5,
              });

              // Add area calculation
              const area = L.GeometryUtil.geodesicArea(item.latlngs[0]);

              layer.on("click", function (e) {
                let selectedUnit = "sqm";
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(createAreaPopup(area, selectedUnit));

                layer.bindPopup(popup);
                layer.openPopup();

                setupPopupButtons(layer);
              });
              break;
            case "rectangle":
              const bounds = L.latLngBounds(
                L.latLng(item.bounds.north, item.bounds.west),
                L.latLng(item.bounds.south, item.bounds.east)
              );
              layer = L.rectangle(bounds, {
                color: item.options?.color || "#06D001",
                fillColor: item.options?.fillColor || "#06D001",
                fillOpacity: item.options?.fillOpacity || 0.5,
              });

              // Add area calculation
              const rectangleArea = L.GeometryUtil.geodesicArea([
                [bounds.getNorth(), bounds.getEast()],
                [bounds.getNorth(), bounds.getWest()],
                [bounds.getSouth(), bounds.getWest()],
                [bounds.getSouth(), bounds.getEast()],
                [bounds.getNorth(), bounds.getEast()], // Close the polygon by repeating first point
              ].map((coords) => ({ lat: coords[0], lng: coords[1] })));

              layer.on("click", function (e) {
                let selectedUnit = "sqm";
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(createAreaPopup(rectangleArea, selectedUnit));

                layer.bindPopup(popup);
                layer.openPopup();

                setupPopupButtons(layer);
              });
              break;
            case "circle":
              layer = L.circle(item.center, {
                radius: item.radius,
                color: item.options?.color || "#FFEB00",
                fillColor: item.options?.fillColor || "#FFEB00",
                fillOpacity: item.options?.fillOpacity || 0.5,
              });

              // Calculate area for circles (πr²)
              const circleArea = Math.PI * item.radius * item.radius;
              const radius = item.radius;

              layer.on("click", function (e) {
                let selectedUnit = "sqm";
                let selectedRadiusUnit = "m";

                const updatePopup = () => {
                  const content = createCirclePopup(
                    radius,
                    circleArea,
                    selectedUnit,
                    selectedRadiusUnit
                  );
                  layer.setPopupContent(content);

                  setTimeout(() => {
                    // Area unit selector
                    const areaSelector = document.getElementById("areaUnitSelector");
                    if (areaSelector) {
                      areaSelector.addEventListener("change", (event) => {
                        selectedUnit = event.target.value;
                        updatePopup();
                      });
                    }

                    // Radius unit selector
                    const radiusSelector = document.getElementById("radiusUnitSelector");
                    if (radiusSelector) {
                      radiusSelector.addEventListener("change", (event) => {
                        selectedRadiusUnit = event.target.value;
                        updatePopup();
                      });
                    }
                  }, 0);
                };

                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(
                    createCirclePopup(
                      radius,
                      circleArea,
                      selectedUnit,
                      selectedRadiusUnit
                    )
                  );

                layer.bindPopup(popup);
                layer.openPopup();

                setTimeout(() => {
                  // Area unit selector
                  const areaSelector = document.getElementById("areaUnitSelector");
                  if (areaSelector) {
                    areaSelector.addEventListener("change", (event) => {
                      selectedUnit = event.target.value;
                      updatePopup();
                    });
                  }

                  // Radius unit selector
                  const radiusSelector = document.getElementById("radiusUnitSelector");
                  if (radiusSelector) {
                    radiusSelector.addEventListener("change", (event) => {
                      selectedRadiusUnit = event.target.value;
                      updatePopup();
                    });
                  }
                }, 0);
              });
              break;
          }

          if (layer) {
            drawnItemsRef.current.addLayer(layer);
          }
        });
      } catch (error) {
        console.error("Error restoring drawn items:", error);
      }
    }

    return () => {
      map.off(L.Draw.Event.CREATED, handleDrawCreated);
      if (drawnItemsRef.current) {
        map.removeLayer(drawnItemsRef.current);
      }
    };
  }, [map]);

  // Helper function to create delete button HTML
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

  // Helper function to setup delete button event listener
  const setupDeleteButton = (layer) => {
    setTimeout(() => {
      const deleteBtn = document.getElementById("deleteShape");
      if (deleteBtn) {
        deleteBtn.addEventListener("click", () => {
          drawnItemsRef.current.removeLayer(layer);
          saveDrawnItems(drawnItemsRef.current);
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
            <button class="delete-button bg-red-500 text-white px-4 py-2 rounded-md hover:bg-[#ffffff] hover:text-[#213555] hover:border-[1px] border-red-500 transition">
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
        oldDeleteButton.parentNode.replaceChild(newDeleteButton, oldDeleteButton);
      }

      // Get fresh references to the buttons
      const saveButton = container.querySelector(".save-button");
      const deleteButton = container.querySelector(".delete-button");

      if (saveButton) {
        saveButton.addEventListener("click", () => {
          // Save the current layer to localStorage
          const featureGroup = drawnItemsRef.current;
          if (featureGroup) {
            saveDrawnItems(featureGroup);
          }
          layer.closePopup();
        });
      }

      if (deleteButton) {
        deleteButton.addEventListener("click", () => {
          const featureGroup = drawnItemsRef.current;
          if (featureGroup) {
            featureGroup.removeLayer(layer);
            saveDrawnItems(featureGroup);
          }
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
          } else if (layer instanceof L.Polygon || layer instanceof L.Rectangle) {
            area = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]);
          }
          
          if (area) {
            const content = layer instanceof L.Circle 
              ? createCirclePopup(layer.getRadius(), area, selectedUnit, radiusSelector?.value || "m")
              : createAreaPopup(area, selectedUnit);
            
            layer.setPopupContent(content);
            setupPopupButtons(layer);
          }
        });
      }

      if (radiusSelector) {
        const newRadiusSelector = radiusSelector.cloneNode(true);
        radiusSelector.parentNode.replaceChild(newRadiusSelector, radiusSelector);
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
        distanceSelector.parentNode.replaceChild(newDistanceSelector, distanceSelector);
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

  return (
    <div className="drawing-tools-container p-1 mx-3">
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
              saveDrawnItems(drawnItemsRef.current);
            }
          }}
          className="p-2 rounded-lg bg-green-500 hover:bg-green-600 text-white text-sm"
          title="Save All Drawings"
        >
          <IoSaveOutline />
        </button>
        <button
          onClick={() => {
            if (drawnItemsRef.current) {
              drawnItemsRef.current.clearLayers();
              saveDrawnItems(drawnItemsRef.current);
            }
          }}
          className="p-2 rounded-lg bg-red-500 hover:bg-red-600 text-white"
          title="Delete All Drawings"
        >
          <IoTrashOutline />
        </button>
      </div>
    </div>
  );
};

export default DrawingTools;
