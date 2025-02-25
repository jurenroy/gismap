import React, { useState, useEffect } from "react";
import { IoChevronDownOutline, IoChevronUpOutline, IoTrashOutline, IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { useMap } from "react-leaflet";
import L from "leaflet";
import ReactDOM from "react-dom/client";

const LayersControl = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [drawings, setDrawings] = useState([]);
  
  // Get the map instance
  const map = useMap();

  // Effect to listen for new drawings
  useEffect(() => {
    const handleDrawCreated = (e) => {
      const layer = e.layer;
      const type = e.layerType;
      const id = Math.random().toString(36).substr(2, 9);
      
      setDrawings(prev => [...prev, {
        id,
        type,
        layer,
        visible: true,
        name: `${type.charAt(0).toUpperCase() + type.slice(1)} ${prev.length + 1}`
      }]);
    };

    // Listen for draw:created events
    map.on('draw:created', handleDrawCreated);

    return () => {
      map.off('draw:created', handleDrawCreated);
    };
  }, [map]);

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  const toggleVisibility = (id) => {
    setDrawings(prev => prev.map(drawing => {
      if (drawing.id === id) {
        if (drawing.visible) {
          map.removeLayer(drawing.layer);
        } else {
          map.addLayer(drawing.layer);
        }
        return { ...drawing, visible: !drawing.visible };
      }
      return drawing;
    }));
  };

  const deleteDrawing = (id) => {
    setDrawings(prev => {
      const drawing = prev.find(d => d.id === id);
      if (drawing && drawing.visible) {
        map.removeLayer(drawing.layer);
      }
      return prev.filter(d => d.id !== id);
    });
  };

  // Create a Leaflet Control for the layers
  React.useEffect(() => {
    const LayersControlDiv = L.Control.extend({
      options: {
        position: "topright",
      },
      onAdd: function () {
        const container = L.DomUtil.create(
          "div",
          "leaflet-control leaflet-bar"
        );
        container.style.backgroundColor = "white";
        container.style.padding = "0";
        container.style.margin = "10px";
        container.style.marginTop = "120px";
        container.style.marginRight = "58%";
        container.style.transform = "translateX(50%)";
        container.style.border = "none";
        container.style.borderRadius = "8px";
        container.style.boxShadow = "0 2px 4px rgba(0,0,0,0.2)";
        container.style.width = "285px";

        // Prevent click events from propagating to the map
        L.DomEvent.disableClickPropagation(container);
        L.DomEvent.disableScrollPropagation(container);

        const content = document.createElement("div");
        content.className = "relative";
        container.appendChild(content);

        // Render the React component into the control
        const root = ReactDOM.createRoot(content);
        root.render(
          <div className="relative">
            <button
              onClick={toggleDropdown}
              className={`flex items-center justify-between w-full px-4 py-2 text-[#213555] bg-white transition-all duration-300 ease-in-out hover:bg-[#213555] hover:text-white ${
                isOpen ? "rounded-t-lg" : "rounded-lg"
              }`}
            >
              <span className="text-sm font-medium">Layers</span>
              {isOpen ? (
                <IoChevronUpOutline className="transition-all duration-300 ease-in-out group-hover:text-white" />
              ) : (
                <IoChevronDownOutline className="transition-all duration-300 ease-in-out group-hover:text-white" />
              )}
            </button>

            {isOpen && (
              <div className="absolute right-0 w-[285px] bg-white rounded-b-lg border-t border-gray-100">
                {drawings.length === 0 ? (
                  <div className="px-4 py-2 text-sm text-gray-500 italic">
                    No drawings yet
                  </div>
                ) : (
                  drawings.map((drawing) => (
                    <div
                      key={drawing.id}
                      className="flex items-center justify-between px-4 py-2 hover:bg-gray-50"
                    >
                      <span className="text-sm text-gray-700">{drawing.name}</span>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => toggleVisibility(drawing.id)}
                          className="p-1 text-gray-500 hover:text-[#213555] transition-colors"
                        >
                          {drawing.visible ? (
                            <IoEyeOutline className="w-5 h-5" />
                          ) : (
                            <IoEyeOffOutline className="w-5 h-5" />
                          )}
                        </button>
                        <button
                          onClick={() => deleteDrawing(drawing.id)}
                          className="p-1 text-gray-500 hover:text-red-500 transition-colors"
                        >
                          <IoTrashOutline className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );

        return container;
      },
    });

    const control = new LayersControlDiv();
    map.addControl(control);

    return () => {
      map.removeControl(control);
    };
  }, [map, isOpen, drawings]);

  // Return null since we're rendering through the Leaflet Control
  return null;
};

export default LayersControl;
