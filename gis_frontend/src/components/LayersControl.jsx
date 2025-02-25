import React, { useState } from "react";
import { IoChevronDownOutline, IoChevronUpOutline } from "react-icons/io5";
import { useMap } from "react-leaflet";
import L from "leaflet";
import ReactDOM from "react-dom/client";

const LayersControl = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [layers, setLayers] = useState({
    "Base Map": true,
    "Layer 1": false,
  });

  // Get the map instance
  const map = useMap();

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  const toggleLayer = (layerName) => {
    setLayers({
      ...layers,
      [layerName]: !layers[layerName],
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
                {Object.entries(layers).map(([layerName, isChecked]) => (
                  <div
                    key={layerName}
                    className="flex items-center px-4 py-2 hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleLayer(layerName)}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="ml-2 text-sm text-gray-700">
                      {layerName}
                    </label>
                  </div>
                ))}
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
  }, [map, isOpen, layers]);

  // Return null since we're rendering through the Leaflet Control
  return null;
};

export default LayersControl;
