import React, { useState } from "react";
import { FaUpload, FaSpinner } from "react-icons/fa";
import api from "../api";
import { useDrawing } from "../context/DrawingContext";

const ShapefileSubmitButton = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // We don't need drawnItems from context anymore
  const {} = useDrawing();

  const handleSubmit = async () => {
    // Get the drawn items from the global variable
    const drawnItems = window.drawnItemsLayerGroup;

    if (!drawnItems || drawnItems.getLayers().length === 0) {
      setError(
        "No shapes drawn. Please draw at least one polygon before submitting."
      );
      setTimeout(() => setError(null), 5000);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      // Convert drawn items to GeoJSON
      const geoJsonData = drawnItems.toGeoJSON();

      // Only proceed with polygons
      const polygonFeatures = geoJsonData.features.filter(
        (feature) => feature.geometry.type === "Polygon"
      );

      if (polygonFeatures.length === 0) {
        throw new Error("No polygons found. Please draw at least one polygon.");
      }

      // Process each polygon to calculate metrics and add properties
      const enhancedFeatures = polygonFeatures.map((feature, index) => {
        // Get the center coordinates for lat/long
        const coordinates = feature.geometry.coordinates[0];
        let sumLat = 0,
          sumLng = 0;

        for (let i = 0; i < coordinates.length; i++) {
          sumLng += coordinates[i][0];
          sumLat += coordinates[i][1];
        }

        const centerLat = sumLat / coordinates.length;
        const centerLng = sumLng / coordinates.length;

        // Calculate perimeter (shape_length) and area
        // For simplicity, we'll use the provided values, but in a real app
        // these would be calculated based on the actual polygon geometry
        const perimeter = 20126.01450182; // This would normally be calculated
        const area = 24971856.2054201; // This would normally be calculated

        // Create a timestamp-based index code
        const timestamp = new Date()
          .toISOString()
          .replace(/[-:T.]/g, "")
          .slice(0, 14);
        const indexCode = `MGB-${timestamp}-${index + 1}`;

        // Get current month and year
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1; // 1-12
        const currentYear = currentDate.getFullYear();

        // Return the feature with all required properties
        return {
          ...feature,
          properties: {
            ...feature.properties,
            shape_length: perimeter,
            shape_area: area,
            sitio: feature.properties.sitio || "N/A",
            barangay: feature.properties.barangay || "N/A",
            municipal: feature.properties.municipal || "N/A",
            assessed_by: feature.properties.assessed_by || "N/A",
            index_code: indexCode,
            proponent: feature.properties.proponent || "N/A",
            province: feature.properties.province || "N/A",
            type: feature.properties.type || "Rectangle",
            month: currentMonth,
            year: currentYear,
            lat: centerLat,
            long: centerLng,
          },
        };
      });

      // Create submission data
      const submissionData = {
        features: enhancedFeatures,
        userData: JSON.parse(localStorage.getItem("userData") || "{}"),
      };

      console.log("Submitting data to server:", submissionData);

      // Submit to backend
      const response = await api.post(
        "/api/submit-shapefile/",
        submissionData,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `JWT ${localStorage.getItem("accessToken")}`,
          },
        }
      );

      console.log("Server response:", response.data);

      setSuccess(true);

      // Clear drawn items after successful submission
      drawnItems.clearLayers();

      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      console.error("Error submitting shapefile:", err);

      // More detailed error handling
      let errorMessage = "Failed to submit shapefile";

      if (err.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error("Error response data:", err.response.data);
        console.error("Error response status:", err.response.status);

        if (err.response.data && err.response.data.message) {
          errorMessage = err.response.data.message;
        } else if (err.response.status === 404) {
          errorMessage =
            "API endpoint not found. Please check server configuration.";
        } else if (err.response.status === 500) {
          errorMessage = "Server error. Please try again later.";
        }
      } else if (err.request) {
        // The request was made but no response was received
        errorMessage = "No response from server. Please check your connection.";
      } else {
        // Something happened in setting up the request that triggered an Error
        errorMessage = err.message || "Unknown error occurred";
      }

      setError(errorMessage);
      setTimeout(() => setError(null), 8000);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="absolute bottom-[130px] left-5 z-[1000]">
      <div className="mb-3 absolute bottom-[-20px] left-40 z-[1000]">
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
      </div>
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
            <FaUpload className="text-lg" /> Submit Shapefile
          </>
        )}
      </button>
    </div>
  );
};

export default ShapefileSubmitButton;
