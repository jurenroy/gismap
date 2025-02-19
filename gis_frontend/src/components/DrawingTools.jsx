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

import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import { useDrawing } from '../context/DrawingContext';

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
            'Accept-Language': 'en-US,en;q=0.9',
            'User-Agent': 'GIS-Application'
          }
        }
      );
      const data = await response.json();
      // Return location name or error message if not found
      return data.display_name || 'Location name not found';
    } catch (error) {
      // Log error if fetching location name fails
      console.error('Error fetching location name:', error);
      // Return error message if location name not found
      return 'Location name not found';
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
          type: 'point',
          lat: latlng.lat,
          lng: latlng.lng,
          locationName: layer.locationName
        };
      } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
        item = {
          type: 'line',
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            weight: layer.options.weight
          }
        };
      } else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
        item = {
          type: 'polygon',
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity
          }
        };
      } else if (layer instanceof L.Rectangle) {
        item = {
          type: 'rectangle',
          bounds: layer.getBounds(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity
          }
        };
      } else if (layer instanceof L.Circle) {
        item = {
          type: 'circle',
          center: layer.getLatLng(),
          radius: layer.getRadius(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity
          }
        };
      }
      if (item) {
        items.push(item);
      }
    });
    localStorage.setItem('drawnItems', JSON.stringify(items));
  };

  /**
   * Restore drawn items from localStorage
   * 
   * Deserializes drawn items from localStorage and adds them to the map
   */
  const restoreDrawnItems = () => {
    const savedItems = localStorage.getItem('drawnItems');
    if (!savedItems || !drawnItemsRef.current) return;

    try {
      const items = JSON.parse(savedItems);
      items.forEach(async (item) => {
        let layer;
        switch (item.type) {
          case 'point':
            layer = L.marker([item.lat, item.lng]);
            if (item.locationName) {
              layer.locationName = item.locationName;
              const popup = L.popup({
                closeButton: false,
                offset: L.point(0, -20)
              });

              layer.on('mouseover', function(e) {
                const content = `
                  <div style="text-align: center; min-width: 200px; color: #213555;">
                    <strong style="font-size: 14px;">${item.locationName}</strong><br>
                    <div style="font-size: 13px; margin-top: 4px;">
                      Lat: ${item.lat.toFixed(6)}<br>
                      Lng: ${item.lng.toFixed(6)}
                    </div>
                  </div>
                `;
                popup.setContent(content);
                popup.setLatLng(e.latlng);
                popup.openOn(map);
              });

              layer.on('mouseout', function() {
                map.closePopup(popup);
              });
            }
            break;
          case 'line':
            layer = L.polyline(item.latlngs, {
              ...item.options,
              color: item.options?.color || '#FF9100',
              weight: item.options?.weight || 5
            });
            
            // Calculate distances for each segment
            let totalDistance = 0;
            const segmentDistances = [];
            for (let i = 0; i < item.latlngs.length - 1; i++) {
              const distance = map.distance(item.latlngs[i], item.latlngs[i + 1]);
              segmentDistances.push(distance);
              totalDistance += distance;
            }

            // Add click event to show popup with distances
            layer.on('click', function(e) {
              let selectedUnit = 'km';
              
              const updatePopup = () => {
                const content = createDistancePopup(segmentDistances, totalDistance, selectedUnit);
                layer.setPopupContent(content);
                
                // Add event listener to unit selector after popup is updated
                setTimeout(() => {
                  const selector = document.getElementById('unitSelector');
                  if (selector) {
                    selector.addEventListener('change', (event) => {
                      selectedUnit = event.target.value;
                      updatePopup();
                    });
                  }
                }, 0);
              };

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(createDistancePopup(segmentDistances, totalDistance, selectedUnit));
              
              layer.bindPopup(popup);
              layer.openPopup();
              
              // Add event listener to unit selector after popup is opened
              setTimeout(() => {
                const selector = document.getElementById('unitSelector');
                if (selector) {
                  selector.addEventListener('change', (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }
              }, 0);
            });
            break;
          case 'polygon':
            layer = L.polygon(item.latlngs, {
              ...item.options,
              color: item.options?.color || '#E52020',
              fillColor: item.options?.fillColor || '#FB4141',
              fillOpacity: item.options?.fillOpacity || 0.5
            });
            
            // Add area calculation
            const area = L.GeometryUtil.geodesicArea(
              item.latlngs[0]
            );

            layer.on('click', function(e) {
              let selectedUnit = 'sqm';
              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(createAreaPopup(area, selectedUnit));
              
              layer.bindPopup(popup);
              layer.openPopup();
            });
            break;
          case 'rectangle':
            layer = L.rectangle(item.bounds, {
              ...item.options,
              color: item.options?.color || '#06D001',
              fillColor: item.options?.fillColor || '#06D001',
              fillOpacity: item.options?.fillOpacity || 0.5
            });

            // Add area calculation
            const rectangleArea = L.GeometryUtil.geodesicArea([
              item.bounds._northEast,
              [item.bounds._northEast.lat, item.bounds._southWest.lng],
              item.bounds._southWest,
              [item.bounds._southWest.lat, item.bounds._northEast.lng]
            ]);

            layer.on('click', function(e) {
              let selectedUnit = 'sqm';
              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(createAreaPopup(rectangleArea, selectedUnit));
              
              layer.bindPopup(popup);
              layer.openPopup();
            });
            break;
          case 'circle':
            layer = L.circle(item.center, {
              radius: item.radius,
              color: item.options?.color || '#FFEB00',
              fillColor: item.options?.fillColor || '#FFEB00',
              fillOpacity: item.options?.fillOpacity || 0.5
            });

            // Calculate area for circles (πr²)
            const circleArea = Math.PI * item.radius * item.radius;

            layer.on('click', function(e) {
              let selectedUnit = 'sqm';
              let selectedRadiusUnit = 'm';
              
              const updatePopup = () => {
                const content = createCirclePopup(item.radius, circleArea, selectedUnit, selectedRadiusUnit);
                layer.setPopupContent(content);
                
                setTimeout(() => {
                  // Area unit selector
                  const areaSelector = document.getElementById('areaUnitSelector');
                  if (areaSelector) {
                    areaSelector.addEventListener('change', (event) => {
                      selectedUnit = event.target.value;
                      updatePopup();
                    });
                  }

                  // Radius unit selector
                  const radiusSelector = document.getElementById('radiusUnitSelector');
                  if (radiusSelector) {
                    radiusSelector.addEventListener('change', (event) => {
                      selectedRadiusUnit = event.target.value;
                      updatePopup();
                    });
                  }
                }, 0);
              };

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(createCirclePopup(item.radius, circleArea, selectedUnit, selectedRadiusUnit));
              
              layer.bindPopup(popup);
              layer.openPopup();
              
              setTimeout(() => {
                // Area unit selector
                const areaSelector = document.getElementById('areaUnitSelector');
                if (areaSelector) {
                  areaSelector.addEventListener('change', (event) => {
                    selectedUnit = event.target.value;
                    updatePopup();
                  });
                }

                // Radius unit selector
                const radiusSelector = document.getElementById('radiusUnitSelector');
                if (radiusSelector) {
                  radiusSelector.addEventListener('change', (event) => {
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
      console.error('Error restoring drawn items:', error);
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

    if (type === 'all') {
      drawnItemsRef.current.clearLayers();
      localStorage.removeItem('drawnItems');
      return;
    }

    const layersToRemove = [];
    drawnItemsRef.current.eachLayer((layer) => {
      let layerType = '';
      if (layer instanceof L.Marker) layerType = 'point';
      else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) layerType = 'line';
      else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) layerType = 'polygon';
      else if (layer instanceof L.Rectangle) layerType = 'rectangle';
      else if (layer instanceof L.Circle) layerType = 'circle';

      if (layerType === type) {
        layersToRemove.push(layer);
      }
    });

    layersToRemove.forEach(layer => {
      drawnItemsRef.current.removeLayer(layer);
    });

    // Update localStorage with remaining items
    const remainingItems = [];
    drawnItemsRef.current.eachLayer((layer) => {
      let item = null;
      if (layer instanceof L.Marker) {
        const latlng = layer.getLatLng();
        item = {
          type: 'point',
          lat: latlng.lat,
          lng: latlng.lng,
          locationName: layer.locationName
        };
      } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
        item = {
          type: 'line',
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            weight: layer.options.weight
          }
        };
      } else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
        item = {
          type: 'polygon',
          latlngs: layer.getLatLngs(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity
          }
        };
      } else if (layer instanceof L.Rectangle) {
        item = {
          type: 'rectangle',
          bounds: layer.getBounds(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity
          }
        };
      } else if (layer instanceof L.Circle) {
        item = {
          type: 'circle',
          center: layer.getLatLng(),
          radius: layer.getRadius(),
          options: {
            color: layer.options.color,
            fillColor: layer.options.fillColor,
            fillOpacity: layer.options.fillOpacity
          }
        };
      }
      if (item) {
        remainingItems.push(item);
      }
    });
    localStorage.setItem('drawnItems', JSON.stringify(remainingItems));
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
      if (showDropdown && !event.target.closest('.clear-dropdown')) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDropdown]);

  // Listen for clear drawing type events
  useEffect(() => {
    const handleClearDrawingType = (event) => {
      const type = event.detail;
      if (!drawnItemsRef.current) return;

      if (type === 'all') {
        drawnItemsRef.current.clearLayers();
        localStorage.removeItem('drawnItems');
        return;
      }

      const layersToRemove = [];
      drawnItemsRef.current.eachLayer((layer) => {
        let layerType = '';
        if (layer instanceof L.Marker) layerType = 'point';
        else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) layerType = 'line';
        else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) layerType = 'polygon';
        else if (layer instanceof L.Rectangle) layerType = 'rectangle';
        else if (layer instanceof L.Circle) layerType = 'circle';

        if (layerType === type) {
          layersToRemove.push(layer);
        }
      });

      layersToRemove.forEach(layer => {
        drawnItemsRef.current.removeLayer(layer);
      });

      // Update localStorage with remaining items
      const remainingItems = [];
      drawnItemsRef.current.eachLayer((layer) => {
        let item = null;
        if (layer instanceof L.Marker) {
          const latlng = layer.getLatLng();
          item = {
            type: 'point',
            lat: latlng.lat,
            lng: latlng.lng,
            locationName: layer.locationName
          };
        } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
          item = {
            type: 'line',
            latlngs: layer.getLatLngs(),
            options: {
              color: layer.options.color,
              weight: layer.options.weight
            }
          };
        } else if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
          item = {
            type: 'polygon',
            latlngs: layer.getLatLngs(),
            options: {
              color: layer.options.color,
              fillColor: layer.options.fillColor,
              fillOpacity: layer.options.fillOpacity
            }
          };
        } else if (layer instanceof L.Rectangle) {
          item = {
            type: 'rectangle',
            bounds: layer.getBounds(),
            options: {
              color: layer.options.color,
              fillColor: layer.options.fillColor,
              fillOpacity: layer.options.fillOpacity
            }
          };
        } else if (layer instanceof L.Circle) {
          item = {
            type: 'circle',
            center: layer.getLatLng(),
            radius: layer.getRadius(),
            options: {
              color: layer.options.color,
              fillColor: layer.options.fillColor,
              fillOpacity: layer.options.fillOpacity
            }
          };
        }
        if (item) {
          remainingItems.push(item);
        }
      });
      
      if (remainingItems.length > 0) {
        localStorage.setItem('drawnItems', JSON.stringify(remainingItems));
      } else {
        localStorage.removeItem('drawnItems');
      }
    };

    document.addEventListener('clearDrawingType', handleClearDrawingType);
    return () => {
      document.removeEventListener('clearDrawingType', handleClearDrawingType);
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
    if (drawingMode === 'clear') {
      setDrawingMode(null);
      return;
    }

    if (!drawingMode) return;

    // Initialize appropriate drawing tool based on mode
    let drawingTool;
    switch (drawingMode) {
      case 'point':
        drawingTool = new L.Draw.Marker(map, {
          showLength: false,
          showRadius: false,
          showArea: false
        });
        break;
      case 'line':
        drawingTool = new L.Draw.Polyline(map, {
          shapeOptions: {
            color: '#FF9100',
            weight: 5
          },
          showLength: false,
          showRadius: false,
          showArea: false
        });
        break;
      case 'polygon':
        drawingTool = new L.Draw.Polygon(map, {
          shapeOptions: {
            color: '#E52020',
            fillColor: '#FB4141',
            fillOpacity: 0.5
          },
          showLength: false,
          showRadius: false,
          showArea: false,
          allowIntersection: false
        });
        break;
      case 'rectangle':
        drawingTool = new L.Draw.Rectangle(map, {
          shapeOptions: {
            color: '#06D001',
            fillColor: '#06D001',
            fillOpacity: 0.5
          },
          showLength: false,
          showRadius: false,
          showArea: false
        });
        break;
      case 'circle':
        drawingTool = new L.Draw.Circle(map, {
          shapeOptions: {
            color: '#FFEB00',
            fillColor: '#FFEB00',
            fillOpacity: 0.5
          },
          showLength: false,
          showRadius: false,
          showArea: false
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
      
      if (event.layerType === 'marker') {
        const latlng = layer.getLatLng();
        const locationName = await getLocationName(latlng.lat, latlng.lng);
        layer.locationName = locationName;

        const popup = L.popup({
          closeButton: false,
          offset: L.point(0, -20)
        });

        layer.on('mouseover', function(e) {
          const content = `
            <div style="text-align: center; min-width: 200px; color: #213555;">
              <strong style="font-size: 14px;">${locationName}</strong><br>
              <div style="font-size: 13px; margin-top: 4px;">
                Lat: ${latlng.lat.toFixed(6)}<br>
                Lng: ${latlng.lng.toFixed(6)}
              </div>
            </div>
          `;
          popup.setContent(content);
          popup.setLatLng(e.latlng);
          popup.openOn(map);
        });

        layer.on('mouseout', function() {
          map.closePopup(popup);
        });
      } else if (event.layerType === 'polyline') {
        const latlngs = layer.getLatLngs();
        let totalDistance = 0;
        const segmentDistances = [];
        
        for (let i = 0; i < latlngs.length - 1; i++) {
          const distance = map.distance(latlngs[i], latlngs[i + 1]);
          segmentDistances.push(distance);
          totalDistance += distance;
        }

        layer.on('click', function(e) {
          let selectedUnit = 'km';
          
          const updatePopup = () => {
            const content = createDistancePopup(segmentDistances, totalDistance, selectedUnit);
            layer.setPopupContent(content);
            
            setTimeout(() => {
              const selector = document.getElementById('unitSelector');
              if (selector) {
                selector.addEventListener('change', (event) => {
                  selectedUnit = event.target.value;
                  updatePopup();
                });
              }
            }, 0);
          };

          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(createDistancePopup(segmentDistances, totalDistance, selectedUnit));
          
          layer.bindPopup(popup);
          layer.openPopup();
          
          setTimeout(() => {
            const selector = document.getElementById('unitSelector');
            if (selector) {
              selector.addEventListener('change', (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }
          }, 0);
        });
      } else if (event.layerType === 'polygon' || event.layerType === 'rectangle') {
        // Calculate area for polygons and rectangles
        const area = L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]);
        
        layer.on('click', function(e) {
          let selectedUnit = 'sqm';
          
          const updatePopup = () => {
            const content = createAreaPopup(area, selectedUnit);
            layer.setPopupContent(content);
            
            setTimeout(() => {
              const selector = document.getElementById('areaUnitSelector');
              if (selector) {
                selector.addEventListener('change', (event) => {
                  selectedUnit = event.target.value;
                  updatePopup();
                });
              }
            }, 0);
          };

          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(createAreaPopup(area, selectedUnit));
          
          layer.bindPopup(popup);
          layer.openPopup();
          
          setTimeout(() => {
            const selector = document.getElementById('areaUnitSelector');
            if (selector) {
              selector.addEventListener('change', (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }
          }, 0);
        });
      } else if (event.layerType === 'circle') {
        // Calculate area for circles (πr²)
        const radius = layer.getRadius(); // radius in meters
        const area = Math.PI * radius * radius;
        
        layer.on('click', function(e) {
          let selectedUnit = 'sqm';
          let selectedRadiusUnit = 'm';
          
          const updatePopup = () => {
            const content = createCirclePopup(radius, area, selectedUnit, selectedRadiusUnit);
            layer.setPopupContent(content);
            
            setTimeout(() => {
              // Area unit selector
              const areaSelector = document.getElementById('areaUnitSelector');
              if (areaSelector) {
                areaSelector.addEventListener('change', (event) => {
                  selectedUnit = event.target.value;
                  updatePopup();
                });
              }

              // Radius unit selector
              const radiusSelector = document.getElementById('radiusUnitSelector');
              if (radiusSelector) {
                radiusSelector.addEventListener('change', (event) => {
                  selectedRadiusUnit = event.target.value;
                  updatePopup();
                });
              }
            }, 0);
          };

          const popup = L.popup()
            .setLatLng(e.latlng)
            .setContent(createCirclePopup(radius, area, selectedUnit, selectedRadiusUnit));
          
          layer.bindPopup(popup);
          layer.openPopup();
          
          setTimeout(() => {
            // Area unit selector
            const areaSelector = document.getElementById('areaUnitSelector');
            if (areaSelector) {
              areaSelector.addEventListener('change', (event) => {
                selectedUnit = event.target.value;
                updatePopup();
              });
            }

            // Radius unit selector
            const radiusSelector = document.getElementById('radiusUnitSelector');
            if (radiusSelector) {
              radiusSelector.addEventListener('change', (event) => {
                selectedRadiusUnit = event.target.value;
                updatePopup();
              });
            }
          }, 0);
        });
      }

      drawnItemsRef.current.addLayer(layer);
      saveDrawnItems(drawnItemsRef.current);
      setDrawingMode(null);
    };

    map.on(L.Draw.Event.CREATED, handleDrawCreated);

    // Restore previously drawn items
    const savedItems = localStorage.getItem('drawnItems');
    if (savedItems) {
      try {
        const items = JSON.parse(savedItems);
        items.forEach(item => {
          let layer = null;
          switch (item.type) {
            case 'line':
              layer = L.polyline(item.latlngs, {
                color: item.options?.color || '#FF9100',
                weight: item.options?.weight || 5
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

              layer.on('click', function(e) {
                let selectedUnit = 'km';
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(createDistancePopup(segmentDistances, totalDistance, selectedUnit));
                
                layer.bindPopup(popup);
                layer.openPopup();
              });
              break;
            case 'point':
              layer = L.marker([item.lat, item.lng]);
              if (item.locationName) {
                layer.locationName = item.locationName;
                const popup = L.popup({
                  closeButton: false,
                  offset: L.point(0, -20)
                });

                layer.on('mouseover', function(e) {
                  const content = `
                    <div style="text-align: center; min-width: 200px; color: #213555;">
                      <strong style="font-size: 14px;">${item.locationName}</strong><br>
                      <div style="font-size: 13px; margin-top: 4px;">
                        Lat: ${item.lat.toFixed(6)}<br>
                        Lng: ${item.lng.toFixed(6)}
                      </div>
                    </div>
                  `;
                  popup.setContent(content);
                  popup.setLatLng(e.latlng);
                  popup.openOn(map);
                });

                layer.on('mouseout', function() {
                  map.closePopup(popup);
                });
              }
              break;
            case 'polygon':
              layer = L.polygon(item.latlngs, {
                color: item.options?.color || '#E52020',
                fillColor: item.options?.fillColor || '#FB4141',
                fillOpacity: item.options?.fillOpacity || 0.5
              });
              
              // Add area calculation
              const area = L.GeometryUtil.geodesicArea(
                item.latlngs[0]
              );

              layer.on('click', function(e) {
                let selectedUnit = 'sqm';
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(createAreaPopup(area, selectedUnit));
                
                layer.bindPopup(popup);
                layer.openPopup();
              });
              break;
            case 'rectangle':
              layer = L.rectangle(item.bounds, {
                color: item.options?.color || '#06D001',
                fillColor: item.options?.fillColor || '#06D001',
                fillOpacity: item.options?.fillOpacity || 0.5
              });

              // Add area calculation
              const rectangleArea = L.GeometryUtil.geodesicArea([
                item.bounds._northEast,
                [item.bounds._northEast.lat, item.bounds._southWest.lng],
                item.bounds._southWest,
                [item.bounds._southWest.lat, item.bounds._northEast.lng]
              ]);

              layer.on('click', function(e) {
                let selectedUnit = 'sqm';
                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(createAreaPopup(rectangleArea, selectedUnit));
                
                layer.bindPopup(popup);
                layer.openPopup();
              });
              break;
            case 'circle':
              layer = L.circle(item.center, {
                radius: item.radius,
                color: item.options?.color || '#FFEB00',
                fillColor: item.options?.fillColor || '#FFEB00',
                fillOpacity: item.options?.fillOpacity || 0.5
              });

              // Calculate area for circles (πr²)
              const circleArea = Math.PI * item.radius * item.radius;
              const radius = item.radius;

              layer.on('click', function(e) {
                let selectedUnit = 'sqm';
                let selectedRadiusUnit = 'm';
                
                const updatePopup = () => {
                  const content = createCirclePopup(radius, circleArea, selectedUnit, selectedRadiusUnit);
                  layer.setPopupContent(content);
                  
                  setTimeout(() => {
                    // Area unit selector
                    const areaSelector = document.getElementById('areaUnitSelector');
                    if (areaSelector) {
                      areaSelector.addEventListener('change', (event) => {
                        selectedUnit = event.target.value;
                        updatePopup();
                      });
                    }

                    // Radius unit selector
                    const radiusSelector = document.getElementById('radiusUnitSelector');
                    if (radiusSelector) {
                      radiusSelector.addEventListener('change', (event) => {
                        selectedRadiusUnit = event.target.value;
                        updatePopup();
                      });
                    }
                  }, 0);
                };

                const popup = L.popup()
                  .setLatLng(e.latlng)
                  .setContent(createCirclePopup(radius, circleArea, selectedUnit, selectedRadiusUnit));
                
                layer.bindPopup(popup);
                layer.openPopup();
                
                setTimeout(() => {
                  // Area unit selector
                  const areaSelector = document.getElementById('areaUnitSelector');
                  if (areaSelector) {
                    areaSelector.addEventListener('change', (event) => {
                      selectedUnit = event.target.value;
                      updatePopup();
                    });
                  }

                  // Radius unit selector
                  const radiusSelector = document.getElementById('radiusUnitSelector');
                  if (radiusSelector) {
                    radiusSelector.addEventListener('change', (event) => {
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
        console.error('Error restoring drawn items:', error);
      }
    }

    return () => {
      map.off(L.Draw.Event.CREATED, handleDrawCreated);
      if (drawnItemsRef.current) {
        map.removeLayer(drawnItemsRef.current);
      }
    };
  }, [map]);

  // Function to convert distance to selected unit
  const convertDistance = (meters, unit) => {
    switch (unit) {
      case 'km':
        return (meters / 1000).toFixed(2) + ' km';
      case 'm':
        return Math.round(meters) + ' m';
      case 'mi':
        return (meters / 1609.344).toFixed(2) + ' mi';
      default:
        return (meters / 1000).toFixed(2) + ' km';
    }
  };

  // Function to create popup content with unit selector
  const createDistancePopup = (segmentDistances, totalDistance, selectedUnit) => {
    let content = '<div style="text-align: left; min-width: 200px; color: #213555;">';
    content += '<strong style="display: block; margin-bottom: 8px; text-align: center;">Segment Distances</strong>';
    
    // Add unit selector
    content += `
      <div style="text-align: center; margin-bottom: 8px;">
        <select id="unitSelector" style="padding: 2px; border: 1px solid #ccc; border-radius: 4px;">
          <option value="km" ${selectedUnit === 'km' ? 'selected' : ''}>Kilometers</option>
          <option value="m" ${selectedUnit === 'm' ? 'selected' : ''}>Meters</option>
          <option value="mi" ${selectedUnit === 'mi' ? 'selected' : ''}>Miles</option>
        </select>
      </div>
    `;
    
    // Add each segment's distance
    segmentDistances.forEach((distance, index) => {
      content += `
        <div style="margin: 4px 0;">
          <strong>Segment ${index + 1}:</strong> ${convertDistance(distance, selectedUnit)}
        </div>
      `;
    });

    // Add total distance at the bottom
    content += `
      <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; text-align: center;">
        <strong>Total Distance:</strong> ${convertDistance(totalDistance, selectedUnit)}
      </div>
    </div>`;

    return content;
  };

  // Function to create area popup content
  const createAreaPopup = (area, selectedUnit = 'sqm') => {
    const sqMeters = area;
    const sqKilometers = sqMeters / 1000000;
    const hectares = sqMeters / 10000;

    return `
      <div style="min-width: 200px; padding: 10px; color: #213555;">
        <div style="font-weight: bold; margin-bottom: 8px; text-align: center;">Area Measurement</div>
        <div style="margin-bottom: 10px;">
          <select id="areaUnitSelector" class="unit-selector" style="width: 100%; padding: 4px; margin-bottom: 8px; border: 1px solid #ccc; border-radius: 4px;">
            <option value="sqm" ${selectedUnit === 'sqm' ? 'selected' : ''}>Square Meters</option>
            <option value="ha" ${selectedUnit === 'ha' ? 'selected' : ''}>Hectares</option>
            <option value="sqkm" ${selectedUnit === 'sqkm' ? 'selected' : ''}>Square Kilometers</option>
          </select>
        </div>
        <div class="measurement-value" style="text-align: center; font-size: 14px;">
          ${selectedUnit === 'sqm' ? sqMeters.toFixed(2) + ' m²' : 
            selectedUnit === 'ha' ? hectares.toFixed(2) + ' ha' : 
            sqKilometers.toFixed(4) + ' km²'}
        </div>
      </div>
    `;
  };

  // Function to create circle popup content with both radius and area
  const createCirclePopup = (radius, area, selectedUnit = 'sqm', selectedRadiusUnit = 'm') => {
    const sqMeters = area;
    const sqKilometers = sqMeters / 1000000;
    const hectares = sqMeters / 10000;

    // Radius conversions
    const meters = radius;
    const kilometers = meters / 1000;

    return `
      <div style="min-width: 240px; padding: 10px; color: #213555;">
        <div style="font-weight: bold; margin-bottom: 8px; text-align: center;">Circle Measurements</div>
        
        <!-- Radius Section -->
        <div style="margin-bottom: 16px;">
          <div style="font-weight: 600; margin-bottom: 4px;">Radius:</div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <select id="radiusUnitSelector" class="unit-selector" style="flex: 1; padding: 4px; border: 1px solid #ccc; border-radius: 4px;">
              <option value="m" ${selectedRadiusUnit === 'm' ? 'selected' : ''}>Meters</option>
              <option value="km" ${selectedRadiusUnit === 'km' ? 'selected' : ''}>Kilometers</option>
            </select>
            <div class="measurement-value" style="flex: 1; text-align: right; font-size: 14px;">
              ${selectedRadiusUnit === 'm' ? meters.toFixed(2) + ' m' : kilometers.toFixed(4) + ' km'}
            </div>
          </div>
        </div>

        <!-- Area Section -->
        <div>
          <div style="font-weight: 600; margin-bottom: 4px;">Area:</div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <select id="areaUnitSelector" class="unit-selector" style="flex: 1; padding: 4px; border: 1px solid #ccc; border-radius: 4px;">
              <option value="sqm" ${selectedUnit === 'sqm' ? 'selected' : ''}>Square Meters</option>
              <option value="ha" ${selectedUnit === 'ha' ? 'selected' : ''}>Hectares</option>
              <option value="sqkm" ${selectedUnit === 'sqkm' ? 'selected' : ''}>Square Kilometers</option>
            </select>
            <div class="measurement-value" style="flex: 1; text-align: right; font-size: 14px;">
              ${selectedUnit === 'sqm' ? sqMeters.toFixed(2) + ' m²' : 
                selectedUnit === 'ha' ? hectares.toFixed(2) + ' ha' : 
                sqKilometers.toFixed(4) + ' km²'}
            </div>
          </div>
        </div>
      </div>
    `;
  };

  // Dropdown Menu Component
  const ClearDropdown = () => {
    if (!showDropdown) return null;

    const dropdownStyle = {
      position: 'absolute',
      top: '50px',  // Position below the toolbar
      right: '10px',
      backgroundColor: 'white',
      borderRadius: '8px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
      zIndex: 1000,
      minWidth: '200px',
      padding: '8px 0',
    };

    const buttonStyle = {
      display: 'flex',
      alignItems: 'center',
      width: '100%',
      padding: '8px 16px',
      border: 'none',
      backgroundColor: 'transparent',
      cursor: 'pointer',
      color: '#213555',
      fontSize: '14px',
      textAlign: 'left',
    };

    const iconStyle = {
      marginRight: '8px',
      width: '20px',
      display: 'inline-flex',
      alignItems: 'center',
    };

    const dividerStyle = {
      height: '1px',
      backgroundColor: '#e0e0e0',
      margin: '4px 0',
    };

    return (
      <div style={dropdownStyle} className="clear-dropdown">
        <button 
          style={buttonStyle}
          onMouseOver={e => e.target.style.backgroundColor = '#f8f9fa'}
          onMouseOut={e => e.target.style.backgroundColor = 'transparent'}
          onClick={() => {
            clearDrawingType('point');
            toggleDropdown();
          }}
        >
          <span style={iconStyle}>📍</span>
          Clear Markers
        </button>
        <button 
          style={buttonStyle}
          onMouseOver={e => e.target.style.backgroundColor = '#f8f9fa'}
          onMouseOut={e => e.target.style.backgroundColor = 'transparent'}
          onClick={() => {
            clearDrawingType('line');
            toggleDropdown();
          }}
        >
          <span style={iconStyle}>↗️</span>
          Clear Lines
        </button>
        <button 
          style={buttonStyle}
          onMouseOver={e => e.target.style.backgroundColor = '#f8f9fa'}
          onMouseOut={e => e.target.style.backgroundColor = 'transparent'}
          onClick={() => {
            clearDrawingType('polygon');
            toggleDropdown();
          }}
        >
          <span style={iconStyle}>🔷</span>
          Clear Polygons
        </button>
        <button 
          style={buttonStyle}
          onMouseOver={e => e.target.style.backgroundColor = '#f8f9fa'}
          onMouseOut={e => e.target.style.backgroundColor = 'transparent'}
          onClick={() => {
            clearDrawingType('rectangle');
            toggleDropdown();
          }}
        >
          <span style={iconStyle}>⬜</span>
          Clear Rectangles
        </button>
        <button 
          style={buttonStyle}
          onMouseOver={e => e.target.style.backgroundColor = '#f8f9fa'}
          onMouseOut={e => e.target.style.backgroundColor = 'transparent'}
          onClick={() => {
            clearDrawingType('circle');
            toggleDropdown();
          }}
        >
          <span style={iconStyle}>⭕</span>
          Clear Circles
        </button>
        <div style={dividerStyle} />
        <button 
          style={{
            ...buttonStyle,
            color: '#dc3545',
          }}
          onMouseOver={e => e.target.style.backgroundColor = '#fff5f5'}
          onMouseOut={e => e.target.style.backgroundColor = 'transparent'}
          onClick={() => {
            clearDrawingType('all');
            toggleDropdown();
          }}
        >
          <span style={iconStyle}>🗑️</span>
          Clear All
        </button>
      </div>
    );
  };

  return (
    <>
      <ClearDropdown />
    </>
  );
};

export default DrawingTools;
