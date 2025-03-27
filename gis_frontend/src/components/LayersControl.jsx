import React, { useState, useEffect, useCallback, useRef } from "react";
import { IoChevronDownOutline, IoChevronUpOutline, IoTrashOutline, IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet-draw";
import ReactDOM from "react-dom";

// Separate component for the layers control UI
const LayersControlUI = ({ 
  isOpen, 
  toggleDropdown, 
  drawings, 
  toggleVisibility, 
  deleteDrawing 
}) => {
  return (
    <div className="relative">
      <button
        onClick={toggleDropdown}
        className={`flex items-center justify-between w-full px-4 py-2 text-[#213555] bg-white ${
          isOpen ? "rounded-t-lg" : "rounded-lg"
        }`}
      >
        <span className="text-sm font-medium">Layers</span>
        {isOpen ? <IoChevronUpOutline /> : <IoChevronDownOutline />}
      </button>

      {isOpen && (
        <div className="absolute right-0 w-[285px] bg-white rounded-b-lg border-t border-gray-100">
          {drawings.length === 0 ? (
            <div className="px-4 py-2 text-sm text-gray-500 italic">
              No drawings yet
            </div>
          ) : (
            drawings.map((drawing) => (
              <div key={drawing.id} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50">
                <span className="text-sm text-gray-700">{drawing.name}</span>
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      toggleVisibility(drawing.id);
                    }} 
                    className="p-1 text-gray-500 hover:text-[#213555]"
                  >
                    {drawing.visible ? <IoEyeOutline /> : <IoEyeOffOutline />}
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      deleteDrawing(drawing.id);
                    }} 
                    className="p-1 text-gray-500 hover:text-red-500"
                  >
                    <IoTrashOutline />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

const LayersControl = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [drawings, setDrawings] = useState([]);
  const map = useMap();
  const controlContainerRef = useRef(null);
  const controlRef = useRef(null);

  // Function to find the drawnItems layer group from DrawingTools
  const getDrawnItemsLayerGroup = useCallback(() => {
    // First, try to use the global reference
    if (window.drawnItemsLayerGroup) {
      console.log("Using global drawnItemsLayerGroup reference");
      return window.drawnItemsLayerGroup;
    }
    
    // Try to find all FeatureGroup layers on the map
    const allLayers = [];
    
    map.eachLayer(layer => {
      // Check if this is a FeatureGroup
      if (layer instanceof L.FeatureGroup) {
        allLayers.push(layer);
      }
    });
    
    console.log(`Found ${allLayers.length} FeatureGroup layers on the map`);
    
    // If there's only one FeatureGroup, use that
    if (allLayers.length === 1) {
      return allLayers[0];
    }
    
    // Try to find the one with the most layers (likely the drawnItems)
    if (allLayers.length > 0) {
      let maxLayerCount = 0;
      let bestLayer = null;
      
      allLayers.forEach(layer => {
        const layerCount = Object.keys(layer._layers || {}).length;
        if (layerCount > maxLayerCount) {
          maxLayerCount = layerCount;
          bestLayer = layer;
        }
      });
      
      if (bestLayer) {
        console.log(`Using FeatureGroup with ${maxLayerCount} layers`);
        return bestLayer;
      }
    }
    
    // Fallback: try to find the drawnItems layer group via DOM
    console.log("Falling back to DOM search for drawnItems");
    const drawControl = document.querySelector('.leaflet-draw');
    if (!drawControl) return null;
    
    // Get the parent element that has the __leaflet_layer property
    let element = drawControl;
    let layerGroup = null;
    
    while (element && !layerGroup) {
      if (element.__leaflet_layer && element.__leaflet_layer._layers) {
        layerGroup = element.__leaflet_layer;
        break;
      }
      element = element.parentElement;
    }
    
    return layerGroup;
  }, [map]);

  // Function to save visibility state to localStorage
  const saveVisibilityState = useCallback((drawingsList) => {
    try {
      const visibilityState = {};
      drawingsList.forEach(drawing => {
        visibilityState[drawing.id] = drawing.visible;
      });
      localStorage.setItem('drawingsVisibility', JSON.stringify(visibilityState));
      console.log('Saved visibility state to localStorage:', visibilityState);
    } catch (error) {
      console.error('Error saving visibility state:', error);
    }
  }, []);

  // Function to load visibility state from localStorage
  const loadVisibilityState = useCallback(() => {
    try {
      const savedState = localStorage.getItem('drawingsVisibility');
      if (!savedState) return {};
      
      return JSON.parse(savedState);
    } catch (error) {
      console.error('Error loading visibility state:', error);
      return {};
    }
  }, []);

  // Function to load drawings from the drawnItems layer group
  const loadDrawingsFromLayerGroup = useCallback(() => {
    const drawnItemsLayer = getDrawnItemsLayerGroup();
    if (!drawnItemsLayer) {
      console.log("Could not find drawnItems layer group");
      return;
    }
    
    console.log("drawnItemsLayer:", drawnItemsLayer);
    
    // Check if there are any layers in the drawnItems layer group
    const layerCount = Object.keys(drawnItemsLayer._layers || {}).length;
    console.log(`Found ${layerCount} layers in drawnItems layer group`);
    
    if (layerCount === 0) {
      // If there are no layers, clear the drawings state
      if (drawings.length > 0) {
        setDrawings([]);
      }
      return;
    }
    
    // Load visibility state from localStorage
    const visibilityState = loadVisibilityState();
    
    // Get all layers from the drawnItems layer group
    const newDrawings = [];
    let index = 0;
    
    // Use eachLayer method if available
    if (typeof drawnItemsLayer.eachLayer === 'function') {
      drawnItemsLayer.eachLayer(layer => {
        if (!layer.feature) return;
        
        const id = layer.feature.properties?.id || `drawing-${index}-${Date.now()}`;
        const type = layer.feature.properties?.type || "Shape";
        const name = `${type} ${index + 1}`;
        index++;
        
        // Check if we have a saved visibility state for this layer
        const isVisible = visibilityState[id] !== undefined ? visibilityState[id] : true;
        
        // Apply visibility state
        if (!isVisible && map.hasLayer(layer)) {
          map.removeLayer(layer);
        } else if (isVisible && !map.hasLayer(layer)) {
          map.addLayer(layer);
        }
        
        newDrawings.push({
          id,
          type,
          name,
          layer,
          visible: isVisible,
          properties: layer.feature.properties
        });
      });
    } else if (drawnItemsLayer._layers) {
      // Fallback to using _layers directly
      Object.values(drawnItemsLayer._layers || {}).forEach(layer => {
        if (!layer.feature) return;
        
        const id = layer.feature.properties?.id || `drawing-${index}-${Date.now()}`;
        const type = layer.feature.properties?.type || "Shape";
        const name = `${type} ${index + 1}`;
        index++;
        
        // Check if we have a saved visibility state for this layer
        const isVisible = visibilityState[id] !== undefined ? visibilityState[id] : true;
        
        // Apply visibility state
        if (!isVisible && map.hasLayer(layer)) {
          map.removeLayer(layer);
        } else if (isVisible && !map.hasLayer(layer)) {
          map.addLayer(layer);
        }
        
        newDrawings.push({
          id,
          type,
          name,
          layer,
          visible: isVisible,
          properties: layer.feature.properties
        });
      });
    }
    
    console.log(`Processed ${newDrawings.length} drawings from layer group`);
    
    // Only update state if there are changes
    if (newDrawings.length !== drawings.length) {
      setDrawings(newDrawings);
    } else {
      // Check if the drawings are the same
      const currentIds = drawings.map(d => d.id).sort().join(',');
      const newIds = newDrawings.map(d => d.id).sort().join(',');
      
      if (currentIds !== newIds) {
        setDrawings(newDrawings);
      }
    }
  }, [getDrawnItemsLayerGroup, drawings, map, loadVisibilityState]);

  // Initial load after component mount
  useEffect(() => {
    // Wait for the DrawingTools component to initialize
    const initTimer = setTimeout(() => {
      console.log("Initial load of drawings in LayersControl");
      loadDrawingsFromLayerGroup();
    }, 1000);
    
    return () => clearTimeout(initTimer);
  }, [loadDrawingsFromLayerGroup]);

  // Listen for changes in the drawnItems layer group
  useEffect(() => {
    // Load initial drawings
    loadDrawingsFromLayerGroup();
    
    // Set up event listener for storage changes to trigger a reload
    const handleStorageChange = () => {
      // Wait a short time to ensure the drawnItems layer group is updated
      setTimeout(loadDrawingsFromLayerGroup, 100);
    };
    
    // Listen for custom events from DrawingTools
    const handleDrawCreated = () => {
      setTimeout(loadDrawingsFromLayerGroup, 100);
    };
    
    const handleDrawingsCleared = () => {
      console.log("Drawings cleared event received in LayersControl");
      
      // Remove all layers from the map
      drawings.forEach(drawing => {
        if (drawing.layer && map.hasLayer(drawing.layer)) {
          map.removeLayer(drawing.layer);
        }
      });
      
      // Clear the drawings state
      setDrawings([]);
      
      // Clear the visibility state in localStorage
      localStorage.removeItem('drawingsVisibility');
      
      // Force a re-render of the component
      setTimeout(loadDrawingsFromLayerGroup, 100);
    };
    
    const handleLocalStorageUpdated = () => {
      setTimeout(loadDrawingsFromLayerGroup, 100);
    };
    
    // Add event listeners
    map.on("draw:created", handleDrawCreated);
    document.addEventListener("drawingsClearedEvent", handleDrawingsCleared);
    document.addEventListener("localStorageUpdated", handleLocalStorageUpdated);
    window.addEventListener("storage", handleStorageChange);
    
    // Set up a polling mechanism to check for new drawings
    // This is a fallback in case the events don't fire
    const intervalId = setInterval(loadDrawingsFromLayerGroup, 500);
    
    // Clean up
    return () => {
      map.off("draw:created", handleDrawCreated);
      document.removeEventListener("drawingsClearedEvent", handleDrawingsCleared);
      document.removeEventListener("localStorageUpdated", handleLocalStorageUpdated);
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(intervalId);
    };
  }, [map, loadDrawingsFromLayerGroup, drawings]);

  useEffect(() => {
    const visibilityState = loadVisibilityState();
    if (Object.keys(visibilityState).length > 0) {
      setDrawings(drawings.map(drawing => ({ ...drawing, visible: visibilityState[drawing.id] })));
    }
  }, [drawings, loadVisibilityState]);

  useEffect(() => {
    saveVisibilityState(drawings);
  }, [drawings, saveVisibilityState]);

  const toggleDropdown = () => setIsOpen(!isOpen);

  const toggleVisibility = useCallback((id) => {
    try {
      setDrawings((prev) => {
        const updatedDrawings = prev.map((drawing) => {
          if (drawing.id === id) {
            // Toggle the layer visibility on the map
            if (drawing.visible) {
              if (map.hasLayer(drawing.layer)) {
                map.removeLayer(drawing.layer);
              }
            } else {
              if (!map.hasLayer(drawing.layer)) {
                map.addLayer(drawing.layer);
              }
            }
            return { ...drawing, visible: !drawing.visible };
          }
          return drawing;
        });
        
        // Save the updated visibility state to localStorage
        saveVisibilityState(updatedDrawings);
        
        return updatedDrawings;
      });
    } catch (error) {
      console.error("Error toggling visibility:", error);
    }
  }, [map, saveVisibilityState]);

  const deleteDrawing = useCallback((id) => {
    try {
      setDrawings((prev) => {
        const drawing = prev.find((d) => d.id === id);
        if (drawing) {
          // Remove the layer from the map
          if (map.hasLayer(drawing.layer)) {
            map.removeLayer(drawing.layer);
          }
          
          // Dispatch an event to notify DrawingTools component
          const event = new CustomEvent('drawingDeletedEvent', { detail: { id } });
          document.dispatchEvent(event);
        }
        
        const updatedDrawings = prev.filter((d) => d.id !== id);
        
        // Update visibility state in localStorage
        saveVisibilityState(updatedDrawings);
        
        return updatedDrawings;
      });
    } catch (error) {
      console.error("Error deleting drawing:", error);
    }
  }, [map, saveVisibilityState]);

  // Create a Leaflet Control for the layers
  useEffect(() => {
    // Create a container for our React component
    const controlContainer = L.DomUtil.create('div', 'leaflet-control leaflet-bar');
    controlContainer.style.cssText = `
      background-color: white; padding: 0; margin: 10px; margin-top: 120px; 
      margin-right: 58%; transform: translateX(50%); border: none; 
      border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.2); width: 285px;
    `;
    controlContainerRef.current = controlContainer;
    
    // Create a custom Leaflet control
    const CustomControl = L.Control.extend({
      options: { position: 'topright' },
      onAdd: function() {
        L.DomEvent.disableClickPropagation(controlContainer);
        L.DomEvent.disableScrollPropagation(controlContainer);
        return controlContainer;
      }
    });
    
    // Add the control to the map
    const control = new CustomControl();
    map.addControl(control);
    controlRef.current = control;
    
    // Render our React component into the control container
    ReactDOM.render(
      <LayersControlUI
        isOpen={isOpen}
        toggleDropdown={toggleDropdown}
        drawings={drawings}
        toggleVisibility={toggleVisibility}
        deleteDrawing={deleteDrawing}
      />,
      controlContainer
    );
    
    // Clean up when component unmounts
    return () => {
      if (controlRef.current) {
        map.removeControl(controlRef.current);
      }
      if (controlContainerRef.current) {
        ReactDOM.unmountComponentAtNode(controlContainerRef.current);
      }
    };
  }, [map]);
  
  // Update the control when state changes
  useEffect(() => {
    if (controlContainerRef.current) {
      ReactDOM.render(
        <LayersControlUI
          isOpen={isOpen}
          toggleDropdown={toggleDropdown}
          drawings={drawings}
          toggleVisibility={toggleVisibility}
          deleteDrawing={deleteDrawing}
        />,
        controlContainerRef.current
      );
    }
  }, [isOpen, drawings, toggleVisibility, deleteDrawing]);

  return null;
};

export default LayersControl;
