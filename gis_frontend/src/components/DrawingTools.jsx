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

import { useEffect, useRef } from 'react';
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

  // Initialize feature group for storing drawn items
  useEffect(() => {
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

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
        drawnItemsRef.current.addLayer(layer);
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
