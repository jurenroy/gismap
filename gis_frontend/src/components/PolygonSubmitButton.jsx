import React, { useState, useEffect } from "react";
import { FaUpload, FaSpinner } from "react-icons/fa";
import api from "../api";
import { v4 as uuidv4 } from "uuid";

// Helper function to calculate polygon area in square meters
const calculatePolygonArea = (coordinates) => {
  const R = 6371000; // Earth's radius in meters

  if (
    coordinates[0][0] !== coordinates[coordinates.length - 1][0] ||
    coordinates[0][1] !== coordinates[coordinates.length - 1][1]
  ) {
    coordinates.push(coordinates[0]);
  }

  let area = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    const lat1 = (coordinates[i][1] * Math.PI) / 180;
    const lon1 = (coordinates[i][0] * Math.PI) / 180;
    const lat2 = (coordinates[i + 1][1] * Math.PI) / 180;
    const lon2 = (coordinates[i + 1][0] * Math.PI) / 180;
    area += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }

  return Math.abs((area * R * R) / 2);
};

const PolygonSubmitButton = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [sessionId, setSessionId] = useState(null);

  useEffect(() => {
    let storedSessionId = sessionStorage.getItem("session_id");
    if (!storedSessionId) {
      storedSessionId = uuidv4();
      sessionStorage.setItem("session_id", storedSessionId);
    }
    setSessionId(storedSessionId);
  }, []);

  const handleSubmit = async () => {
    console.log("Submit button clicked");
    const drawnItems = window.drawnItemsLayerGroup;

    if (!drawnItems || drawnItems.getLayers().length === 0) {
      setError(
        "No shapes drawn. Please draw at least one shape before submitting."
      );
      setTimeout(() => setError(null), 5000);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      const geoJsonData = drawnItems.toGeoJSON();
      const validFeatures = geoJsonData.features.filter((feature) =>
        ["Polygon", "LineString", "Point", "Circle"].includes(
          feature.geometry.type
        )
      );
      if (validFeatures.length === 0) throw new Error("No valid shapes found.");

      for (const feature of validFeatures) {
        let geometryType = feature.geometry.type;
        let centerLat = 0,
          centerLng = 0,
          perimeter = 0,
          area = 0;

        if (geometryType === "Polygon") {
          const coordinates = feature.geometry.coordinates[0];
          centerLat =
            coordinates.reduce((sum, c) => sum + c[1], 0) / coordinates.length;
          centerLng =
            coordinates.reduce((sum, c) => sum + c[0], 0) / coordinates.length;
          area = calculatePolygonArea(coordinates);
          perimeter = calculatePerimeter(coordinates); // Added perimeter calculation
        } else if (geometryType === "LineString") {
          perimeter = calculatePerimeter(feature.geometry.coordinates);
        } else if (geometryType === "Point") {
          [centerLng, centerLat] = feature.geometry.coordinates;
        }

        // Get current month and year
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1; // 1-12
        const currentYear = currentDate.getFullYear();

        // Create submission data in the format expected by the backend
        const submissionData = {
          geom: JSON.stringify(feature.geometry),
          geometry_type: geometryType,
          latitude: centerLat,
          longitude: centerLng,
          barangay: feature.properties?.barangay || "Unknown Barangay",
          municipal: feature.properties?.municipal || "Unknown Municipality",
          province: feature.properties?.province || "Unknown Province",
          sitio: feature.properties?.sitio || "",
          proponent: feature.properties?.proponent || "",
          assessed_by: feature.properties?.assessed_by || null,
          index_code: feature.properties?.index_code || null,
          shape_area: area,
          shape_length: perimeter,
          month: currentMonth,
          year: currentYear,
          type: feature.properties?.type || geometryType,
          session_id: sessionId,
        };

        await api.post("/api/save-polygon/", submissionData, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `JWT ${localStorage.getItem("accessToken")}`,
          },
        });
      }

      setSuccess(true);
      drawnItems.clearLayers();
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      console.error("Error submitting shapefile:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Function to calculate perimeter of a polygon or line
  const calculatePerimeter = (coordinates) => {
    let total = 0;
    for (let i = 0; i < coordinates.length - 1; i++) {
      const [lon1, lat1] = coordinates[i];
      const [lon2, lat2] = coordinates[i + 1];
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      total += 6371000 * c; // Earth's radius in meters
    }
    return total;
  };

  return (
    <div className="absolute bottom-[130px] left-5 z-[1000]">
      {error && (
        <div className="mt-2 bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded w-64">
          {error}
        </div>
      )}
      {success && (
        <div className="mt-2 bg-green-100 border border-green-400 text-green-700 px-3 py-2 rounded w-64">
          Shapefile submitted successfully!
        </div>
      )}
      <button
        onClick={handleSubmit}
        disabled={isSubmitting}
        className="flex items-center gap-2 bg-white text-[#213555] px-4 py-2 rounded-lg shadow-md cursor-pointer hover:bg-gray-50 transition-colors"
      >
        {isSubmitting ? (
          <>
            <FaSpinner className="animate-spin text-lg" /> Submitting...
          </>
        ) : (
          <>
            <FaUpload className="text-lg" /> Submit Drawing
          </>
        )}
      </button>
    </div>
  );
};

export default PolygonSubmitButton;
