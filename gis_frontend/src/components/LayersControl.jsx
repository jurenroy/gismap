import React, { useState, useEffect } from "react";
import { IoChevronDownOutline, IoChevronUpOutline, IoTrashOutline, IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet-draw";
import ReactDOM from "react-dom/client";

const LayersControl = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [drawings, setDrawings] = useState([]);
  const map = useMap();

  // Load drawings from localStorage
  useEffect(() => {
    const savedDrawings = JSON.parse(localStorage.getItem("drawings")) || [];
    const restoredDrawings = savedDrawings.map((data) => {
      const layer = L.geoJSON(data.geojson); 
      layer.addTo(map);
      return { ...data, layer, visible: true };
    });
    setDrawings(restoredDrawings);
  }, [map]);

  // Save drawings to localStorage
  const saveDrawingsToStorage = (updatedDrawings) => {
    const savedData = updatedDrawings.map(({ id, type, name, layer }) => ({
      id,
      type,
      name,
      geojson: layer.toGeoJSON(),
    }));
    localStorage.setItem("drawings", JSON.stringify(savedData));
  };

  // Handle new drawings
  useEffect(() => {
    const handleDrawCreated = (e) => {
      const { layer, layerType } = e;
      const id = Math.random().toString(36).substr(2, 9);
      const newDrawing = {
        id,
        type: layerType,
        layer,
        visible: true,
        name: `${layerType.charAt(0).toUpperCase() + layerType.slice(1)} ${drawings.length + 1}`
      };

      layer.addTo(map);
      setDrawings((prev) => {
        const updated = [...prev, newDrawing];
        saveDrawingsToStorage(updated);
        return updated;
      });
    };

    map.on("draw:created", handleDrawCreated);
    return () => map.off("draw:created", handleDrawCreated);
  }, [map, drawings]);

  const toggleDropdown = () => setIsOpen(!isOpen);

  const toggleVisibility = (id) => {
    setDrawings((prev) =>
      prev.map((drawing) => {
        if (drawing.id === id) {
          if (drawing.visible) {
            map.removeLayer(drawing.layer);
          } else {
            map.addLayer(drawing.layer);
          }
          return { ...drawing, visible: !drawing.visible };
        }
        return drawing;
      })
    );
  };

  const deleteDrawing = (id) => {
    setDrawings((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      const drawing = prev.find((d) => d.id === id);
      if (drawing) map.removeLayer(drawing.layer);
      saveDrawingsToStorage(updated);
      return updated;
    });
  };

  // Create a Leaflet Control for the layers
  useEffect(() => {
    const LayersControlDiv = L.Control.extend({
      options: { position: "topright" },
      onAdd: function () {
        const container = L.DomUtil.create("div", "leaflet-control leaflet-bar");
        container.style.cssText = `
          background-color: white; padding: 0; margin: 10px; margin-top: 120px; 
          margin-right: 58%; transform: translateX(50%); border: none; 
          border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.2); width: 285px;
        `;
        L.DomEvent.disableClickPropagation(container);
        L.DomEvent.disableScrollPropagation(container);

        const content = document.createElement("div");
        content.className = "relative";
        container.appendChild(content);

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
                        <button onClick={() => toggleVisibility(drawing.id)} className="p-1 text-gray-500 hover:text-[#213555]">
                          {drawing.visible ? <IoEyeOutline /> : <IoEyeOffOutline />}
                        </button>
                        <button onClick={() => deleteDrawing(drawing.id)} className="p-1 text-gray-500 hover:text-red-500">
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

        return container;
      },
    });

    const control = new LayersControlDiv();
    map.addControl(control);

    return () => map.removeControl(control);
  }, [map, isOpen, drawings]);

  return null;
};

export default LayersControl;
