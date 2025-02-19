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
              let content = '<div style="text-align: left; min-width: 200px;">';
              content += '<strong style="display: block; margin-bottom: 8px; text-align: center;">Segment Distances</strong>';
              
              // Add each segment's distance
              segmentDistances.forEach((distance, index) => {
                content += `
                  <div style="margin: 4px 0;">
                    <strong>Segment ${index + 1}:</strong> ${(distance / 1000).toFixed(2)} km
                  </div>
                `;
              });

              // Add total distance at the bottom
              content += `
                <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; text-align: center;">
                  <strong>Total Distance:</strong> ${(totalDistance / 1000).toFixed(2)} km
                </div>
              </div>`;

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(content);
              layer.bindPopup(popup);
              layer.openPopup();
            });
            break;
          case 'polygon':
            layer = L.polygon(item.latlngs, {
              ...item.options,
              color: item.options?.color || '#E52020',
              fillColor: item.options?.fillColor || '#FB4141',
              fillOpacity: item.options?.fillOpacity || 0.5
            });
            break;
          case 'rectangle':
            layer = L.rectangle(item.bounds, {
              ...item.options,
              color: item.options?.color || '#06D001',
              fillColor: item.options?.fillColor || '#06D001',
              fillOpacity: item.options?.fillOpacity || 0.5
            });
            break;
          case 'circle':
            layer = L.circle(item.center, {
              ...item.options,
              radius: item.radius,
              color: item.options?.color || '#FFEB00',
              fillColor: item.options?.fillColor || '#FFEB00',
              fillOpacity: item.options?.fillOpacity || 0.5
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

      // Save remaining items to localStorage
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
      // Don't clear anything here, let the specific clear functions handle it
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
        drawingLayerRef.current = new L.Draw.Polyline(map, {
          shapeOptions: {
            color: '#FF9100',
            weight: 5
          },
          showLength: false,
          showRadius: false,
          showArea: false
        });

        // Add event listener for the drawing complete event
        map.off('draw:created').on('draw:created', (e) => {
          if (e.layerType === 'polyline') {
            const layer = e.layer;
            const latlngs = layer.getLatLngs();
            
            // Calculate distances for each segment
            let totalDistance = 0;
            const segmentDistances = [];
            for (let i = 0; i < latlngs.length - 1; i++) {
              const distance = map.distance(latlngs[i], latlngs[i + 1]);
              segmentDistances.push(distance);
              totalDistance += distance;
            }

            // Add click event to show popup with distances
            layer.on('click', function(e) {
              let content = '<div style="text-align: left; min-width: 200px;">';
              content += '<strong style="display: block; margin-bottom: 8px; text-align: center;">Segment Distances</strong>';
              
              // Add each segment's distance
              segmentDistances.forEach((distance, index) => {
                content += `
                  <div style="margin: 4px 0;">
                    <strong>Segment ${index + 1}:</strong> ${(distance / 1000).toFixed(2)} km
                  </div>
                `;
              });

              // Add total distance at the bottom
              content += `
                <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; text-align: center;">
                  <strong>Total Distance:</strong> ${(totalDistance / 1000).toFixed(2)} km
                </div>
              </div>`;

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(content);
              layer.bindPopup(popup);
              layer.openPopup();
            });

            // Add the line to the feature group
            drawnItemsRef.current.addLayer(layer);

            // Save the drawn items
            saveDrawnItems(drawnItemsRef.current);
          }
        });

        drawingLayerRef.current.enable();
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
          allowIntersection: false // Prevents self-intersecting polygons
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

  // Handle drawing events
  useEffect(() => {
    // Handler for when a shape is created
    const handleDrawCreated = (e) => {
      if (drawnItemsRef.current) {
        const layer = e.layer;
        setDrawingMode(null); // Reset drawing mode after shape is created
      }
    };

    // Subscribe to the CREATED event
    map.on(L.Draw.Event.CREATED, handleDrawCreated);

    // Cleanup event listener on unmount
    return () => {
      map.off(L.Draw.Event.CREATED, handleDrawCreated);
    };
  }, [map, setDrawingMode]);

  // Initialize feature group for storing drawn items
  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

    // Restore previously drawn items
    const savedItems = localStorage.getItem('drawnItems');
    if (savedItems) {
      try {
        const items = JSON.parse(savedItems);
        items.forEach(item => {
          if (item.type === 'line' && item.latlngs) {
            // Create the polyline
            const line = L.polyline(item.latlngs, {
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
            line.on('click', function(e) {
              let content = '<div style="text-align: left; min-width: 200px;">';
              content += '<strong style="display: block; margin-bottom: 8px; text-align: center;">Segment Distances</strong>';
              
              // Add each segment's distance
              segmentDistances.forEach((distance, index) => {
                content += `
                  <div style="margin: 4px 0;">
                    <strong>Segment ${index + 1}:</strong> ${(distance / 1000).toFixed(2)} km
                  </div>
                `;
              });

              // Add total distance at the bottom
              content += `
                <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee; text-align: center;">
                  <strong>Total Distance:</strong> ${(totalDistance / 1000).toFixed(2)} km
                </div>
              </div>`;

              const popup = L.popup()
                .setLatLng(e.latlng)
                .setContent(content);
              line.bindPopup(popup);
              line.openPopup();
            });

            drawnItems.addLayer(line);
          } else if (item.type === 'point') {
            const marker = L.marker([item.lat, item.lng]);
            if (item.locationName) {
              marker.locationName = item.locationName;
            }
            drawnItems.addLayer(marker);
          }
        });
      } catch (error) {
        console.error('Error restoring drawn items:', error);
      }
    }

    // Disable default toolbar controls
    map.on('draw:deletestart', (e) => {
      e.preventDefault();
      return false;
    });

    // Restore previously drawn items
    restoreDrawnItems();

    // Add event listener for created items
    map.on(L.Draw.Event.CREATED, async (event) => {
      const layer = event.layer;
      
      if (event.layerType === 'marker') {
        const latlng = layer.getLatLng();
        const locationName = await getLocationName(latlng.lat, latlng.lng);
        const popupId = `popup-${Date.now()}`;
        
        // Set the location info first
        setLocationInfo(prev => ({
          ...prev,
          [popupId]: locationName
        }));

        const popup = L.popup({
          closeButton: false,
          offset: L.point(0, -20)
        });

        // Store the location name directly on the layer for immediate access
        layer.locationName = locationName;

        layer.on('mouseover', function(e) {
          const content = `
            <div style="text-align: center; min-width: 200px; color: #213555;">
              <strong style="font-size: 14px;">${layer.locationName}</strong><br>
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
      }

      drawnItemsRef.current.addLayer(layer);
      // Save drawn items after adding new layer
      saveDrawnItems(drawnItemsRef.current);
    });

    // Cleanup on unmount
    return () => {
      if (drawingLayerRef.current) {
        drawingLayerRef.current.disable();
      }
      map.removeLayer(drawnItems);
    };
  }, [map]);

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
