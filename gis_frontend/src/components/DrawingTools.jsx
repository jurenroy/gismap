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

const DrawingTools = () => {
  const map = useMap();
  const { drawingMode, setDrawingMode } = useDrawing();
  // Refs to store drawing layers and tools
  const drawnItemsRef = useRef(null);
  const drawingLayerRef = useRef(null);
  const [locationInfo, setLocationInfo] = useState({});

  // Function to get location name from coordinates
  const getLocationName = async (lat, lng) => {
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
      return data.display_name || 'Location name not found';
    } catch (error) {
      console.error('Error fetching location name:', error);
      return 'Location name not found';
    }
  };

  // Function to save drawn items to localStorage
  const saveDrawnItems = (items) => {
    const drawnItems = [];
    items.eachLayer((layer) => {
      if (layer instanceof L.Marker) {
        const latlng = layer.getLatLng();
        drawnItems.push({
          type: 'marker',
          lat: latlng.lat,
          lng: latlng.lng,
          locationName: layer.locationName
        });
      }
    });
    localStorage.setItem('drawnItems', JSON.stringify(drawnItems));
  };

  // Function to restore drawn items from localStorage
  const restoreDrawnItems = async () => {
    const savedItems = localStorage.getItem('drawnItems');
    if (savedItems) {
      const items = JSON.parse(savedItems);
      for (const item of items) {
        if (item.type === 'marker') {
          const layer = L.marker([item.lat, item.lng]);
          layer.locationName = item.locationName;
          
          const popup = L.popup({
            closeButton: false,
            offset: L.point(0, -20)
          });

          layer.on('mouseover', function(e) {
            const content = `
              <div style="text-align: center; min-width: 200px; color: #213555;">
                <strong style="font-size: 14px;">${layer.locationName}</strong><br>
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

          drawnItemsRef.current.addLayer(layer);
        }
      }
    }
  };

  // Initialize feature group for storing drawn items
  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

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

  // Handle drawing mode changes
  useEffect(() => {
    // Clear any active drawing
    if (drawingLayerRef.current) {
      drawingLayerRef.current.disable();
      drawingLayerRef.current = null;
    }

    // Handle clear all functionality
    if (drawingMode === 'clear') {
      if (drawnItemsRef.current) {
        drawnItemsRef.current.clearLayers();
        // Clear localStorage when clearing all drawings
        localStorage.removeItem('drawnItems');
      }
      setDrawingMode(null);
      return;
    }

    if (!drawingMode) return;

    // Initialize appropriate drawing tool based on mode
    let drawingTool;
    switch (drawingMode) {
      case 'point':
        drawingTool = new L.Draw.Marker(map);
        break;
      case 'line':
        drawingTool = new L.Draw.Polyline(map, {
          shapeOptions: {
            color: '#FF9100',
            weight: 5
          }
        });
        break;
      case 'polygon':
        drawingTool = new L.Draw.Polygon(map, {
          shapeOptions: {
            color: '#E52020',
            fillColor: '#FB4141',
            fillOpacity: 0.5
          },
          allowIntersection: false // Prevents self-intersecting polygons
        });
        break;
      case 'rectangle':
        drawingTool = new L.Draw.Rectangle(map, {
          shapeOptions: {
            color: '#06D001',
            fillColor: '#06D001',
            fillOpacity: 0.5
          }
        });
        break;
      case 'circle':
        drawingTool = new L.Draw.Circle(map, {
          shapeOptions: {
            color: '#FFEB00',
            fillColor: '#FFEB00',
            fillOpacity: 0.5
          }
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

  return null;
};

export default DrawingTools;
