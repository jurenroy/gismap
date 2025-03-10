/**
 * CustomLayerControl Component
 * 
 * Provides a custom control panel for switching between different map layers.
 * Default layer is set to 'Hybrid' on component mount.
 * 
 * Available Layers:
 * - Terrain: Physical terrain view
 * - Satellite: Satellite imagery
 * - Streets: Standard street map
 * - Hybrid: Combination of satellite imagery with street overlays
 */

import React, { useState, useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

// CustomLayerControl Component: Provides a custom control panel for switching between different map layers.
const CustomLayerControl = () => {
  // Get the map instance from the react-leaflet context
  const map = useMap();

  // State to track the currently active layer, defaults to 'Hybrid'
  const [activeLayer, setActiveLayer] = useState('Hybrid');

  // Configuration for different map layers using Google Maps tiles
  const layers = {
    Terrain: {
      url: 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}',
      attribution: ' Google Maps'
    },
    Satellite: {
      url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
      attribution: ' Google Maps'
    },
    Streets: {
      url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
      attribution: ' Google Maps'
    },
    Hybrid: {
      url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
      attribution: ' Google Maps'
    }
  };

  // Set initial layer to Hybrid when component mounts
  useEffect(() => {
    // First remove any existing tile layers
    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) {
        // Remove existing tile layers to prevent layer duplication
        map.removeLayer(layer);
      }
    });

    // Add the Hybrid layer as default
    const hybridLayer = L.tileLayer(layers.Hybrid.url, {
      attribution: layers.Hybrid.attribution,
      maxZoom: 22,
      maxNativeZoom: 22,
      minZoom: 4
    });
    hybridLayer.addTo(map);

    // Cleanup function to remove layer when component unmounts
    return () => {
      // Remove the layer to prevent memory leaks
      map.removeLayer(hybridLayer);
    };
  }, [map]); // Only run once when component mounts

  /**
   * Handles switching between different map layers
   * @param {string} layerName - Name of the layer to switch to
   */
  const handleLayerChange = (layerName) => {
    console.log(`Switching to layer: ${layerName}`);
    
    // Remove all existing tile layers first
    map.eachLayer((layer) => {
      if (layer.options.attribution || layer instanceof L.TileLayer.WMS) {  
        // Remove existing tile layers to prevent layer duplication
        map.removeLayer(layer);
      }
    });

    // Add the newly selected layer
    const selectedLayer = layers[layerName];
    
    // For regular tile layers
    L.tileLayer(selectedLayer.url, {
      attribution: selectedLayer.attribution,
      maxZoom: 22,
      maxNativeZoom: 22
    }).addTo(map);
    
    setActiveLayer(layerName);
  };

  // Render layer control buttons
  return (
    <div className="absolute bottom-5 left-5 z-[1000] flex flex-col gap-3">
      <div className="flex flex-row bg-white rounded-full shadow-md p-1.5 gap-1">
        {Object.keys(layers).map((layerName) => (
          <button
            key={layerName}
            onClick={() => handleLayerChange(layerName)}
            className={`px-4 py-1.5 rounded-full transition-colors ${
              activeLayer === layerName
                ? 'bg-[#213555] text-white'
                : 'text-[#213555] hover:bg-gray-100'
            }`}
          >
            {layerName}
          </button>
        ))}
      </div>
    </div>
  );
};

export default CustomLayerControl;
