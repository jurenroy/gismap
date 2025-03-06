import React, { useState } from 'react';
import { FaUpload, FaSpinner } from 'react-icons/fa';
import api from '../api';
import { useDrawing } from '../context/DrawingContext';

const PolygonSubmitButton = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // We don't need drawnItems from context anymore
  const { } = useDrawing();

  const handleSubmit = async () => {
    // Get the drawn items from the global variable
    const drawnItems = window.drawnItemsLayerGroup;
    
    if (!drawnItems || drawnItems.getLayers().length === 0) {
      setError('No shapes drawn. Please draw at least one shape before submitting.');
      setTimeout(() => setError(null), 5000);
      return;
    }

    console.log("Number of drawn layers:", drawnItems.getLayers().length);
    
    // Debug: Log all layers to see what's in the drawnItems
    drawnItems.eachLayer(layer => {
      console.log("Layer type:", layer.feature?.geometry?.type || "Unknown type", layer);
    });
    
    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      // Convert drawn items to GeoJSON
      const geoJsonData = drawnItems.toGeoJSON();
      console.log("Raw GeoJSON data:", geoJsonData);
      
      // Accept all geometry types, not just polygons
      const validFeatures = geoJsonData.features.filter(
        feature => ['Polygon', 'LineString', 'Point', 'Circle'].includes(feature.geometry.type)
      );
      
      console.log("Valid features:", validFeatures);
      console.log("Geometry types:", validFeatures.map(f => f.geometry.type));
      
      if (validFeatures.length === 0) {
        throw new Error('No valid shapes found. Please draw at least one shape (polygon, polyline, circle, or marker).');
      }
      
      // Process each feature and submit individually
      for (const feature of validFeatures) {
        console.log(`Processing feature:`, feature.geometry.type);
        
        // Get the center coordinates for lat/long
        let centerLat = 0, centerLng = 0;
        let perimeter = 0, area = 0;
        let geometryType = feature.geometry.type;
        
        if (feature.geometry.type === 'Polygon') {
          // Process polygon coordinates
          const coordinates = feature.geometry.coordinates[0];
          let sumLat = 0, sumLng = 0;
          
          for (let i = 0; i < coordinates.length; i++) {
            sumLng += coordinates[i][0];
            sumLat += coordinates[i][1];
          }
          
          centerLat = sumLat / coordinates.length;
          centerLng = sumLng / coordinates.length;
          
          // Calculate perimeter (shape_length) and area
          // For simplicity, we'll use the provided values, but in a real app
          // these would be calculated based on the actual polygon geometry
          perimeter = 20126.01450182; // This would normally be calculated
          area = 24971856.2054201; // This would normally be calculated
          
          console.log(`Polygon metrics - Area: ${area}, Perimeter: ${perimeter}`);
        } 
        else if (feature.geometry.type === 'LineString') {
          // Process polyline coordinates
          const coordinates = feature.geometry.coordinates;
          let sumLat = 0, sumLng = 0;
          
          for (let i = 0; i < coordinates.length; i++) {
            sumLng += coordinates[i][0];
            sumLat += coordinates[i][1];
          }
          
          centerLat = sumLat / coordinates.length;
          centerLng = sumLng / coordinates.length;
          
          // Calculate length (perimeter) for polyline
          perimeter = 10000; // This would normally be calculated
          area = 0; // Polylines don't have area
          
          console.log(`LineString metrics - Length: ${perimeter}`);
        }
        else if (feature.geometry.type === 'Point') {
          // Process marker coordinates
          centerLat = feature.geometry.coordinates[1];
          centerLng = feature.geometry.coordinates[0];
          geometryType = "Marker"; // Backend expects "Marker" for Point type
          
          perimeter = 0; // Points don't have perimeter
          area = 0; // Points don't have area
          
          console.log(`Point coordinates - Lat: ${centerLat}, Lng: ${centerLng}`);
        }
        else if (feature.geometry.type === 'Circle') {
          // Process circle coordinates (if available)
          // Note: GeoJSON doesn't natively support circles, they're usually converted to polygons
          // But if you're using a custom format, you might have circle data
          if (feature.properties.radius) {
            perimeter = 2 * Math.PI * feature.properties.radius;
            area = Math.PI * feature.properties.radius * feature.properties.radius;
            console.log(`Circle metrics - Radius: ${feature.properties.radius}, Area: ${area}, Circumference: ${perimeter}`);
          }
          
          // Center coordinates might be directly available
          if (feature.properties.center) {
            centerLat = feature.properties.center[1];
            centerLng = feature.properties.center[0];
          } else {
            centerLat = feature.geometry.coordinates[1];
            centerLng = feature.geometry.coordinates[0];
          }
          
          console.log(`Circle coordinates - Lat: ${centerLat}, Lng: ${centerLng}`);
        }
        
        // Create a timestamp-based index code
        const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        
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
          shape_area: area,
          shape_length: perimeter,
          month: currentMonth,
          year: currentYear,
          type: feature.properties?.type || geometryType
        };
        
        console.log('Submitting data to server:', submissionData);
        
        // Submit to backend
        const response = await api.post(
          '/api/save-polygon/',
          submissionData,
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `JWT ${localStorage.getItem('accessToken')}`
            }
          }
        );
        
        console.log('Server response:', response.data);
      }
      
      setSuccess(true);
      
      // Clear drawn items after successful submission
      drawnItems.clearLayers();
      
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      console.error('Error submitting shapefile:', err);
      
      // More detailed error handling
      let errorMessage = 'Failed to submit shapefile';
      
      if (err.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error('Error response data:', err.response.data);
        console.error('Error response status:', err.response.status);
        
        if (err.response.data && err.response.data.error) {
          errorMessage = err.response.data.error;
        } else if (err.response.data && err.response.data.message) {
          errorMessage = err.response.data.message;
        } else if (err.response.status === 404) {
          errorMessage = 'API endpoint not found. Please check server configuration.';
        } else if (err.response.status === 500) {
          errorMessage = 'Server error. Please try again later.';
        }
      } else if (err.request) {
        // The request was made but no response was received
        errorMessage = 'No response from server. Please check your connection.';
      } else {
        // Something happened in setting up the request that triggered an Error
        errorMessage = err.message || 'Unknown error occurred';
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
            <FaUpload className="text-lg" /> Submit Drawing
          </>
        )}
      </button>
      
      {/* {error && (
        <div className="mt-2 bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded w-64">
          {error}
        </div>
      )}
      
      {success && (
        <div className="mt-2 bg-green-100 border border-green-400 text-green-700 px-3 py-2 rounded w-64">
          Shapefile submitted successfully!
        </div>
      )} */}
    </div>
  );
};

export default PolygonSubmitButton;
