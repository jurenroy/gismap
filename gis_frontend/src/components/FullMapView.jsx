import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import api from "../api";
import { ACCESS_TOKEN } from "../constants";
import "leaflet/dist/leaflet.css";

function FitBoundsOnPolygon({ polygons }) {
  const map = useMap();
  useEffect(() => {
    if (polygons) {
      // Calculate bounds from GeoJSON
      const geojsonLayer = new window.L.GeoJSON(polygons);
      const bounds = geojsonLayer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [80, 80] });
        // After fitBounds, zoom out by 1 level for a wider view
        setTimeout(() => {
          map.setZoom(map.getZoom() - 1);
        }, 300);
      }
    }
  }, [polygons, map]);
  return null;
}

function isValidGeoJSON(geojson) {
  if (!geojson || geojson.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) return false;
  if (geojson.features.length === 0) return false;
  // All features must have geometry
  return geojson.features.every(f => f && f.type === 'Feature' && f.geometry && f.geometry.type && Array.isArray(f.geometry.coordinates));
}

const FullMapView = () => {
  const { requestFormId } = useParams();
  const [polygons, setPolygons] = useState(null); // requested polygons
  const [allPolygons, setAllPolygons] = useState(null); // all polygons
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [originalPolygons, setOriginalPolygons] = useState(null);

  useEffect(() => {
    const fetchPolygons = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await api.get(`/api/request-forms/${requestFormId}/polygons/`, {
          headers: { Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}` },
        });
        setPolygons(response.data);
        setOriginalPolygons(response.data);
      } catch (err) {
        setError("Failed to load polygons");
      } finally {
        setLoading(false);
      }
    };
    fetchPolygons();
  }, [requestFormId]);

  const handleShowAllPolygons = async () => {
    if (!showAll) {
      setLoading(true);
      setError(null);
      try {
        // Get all polygons (no request_form_id)
        const response = await api.get(`/api/polygons/by_request_form/`, {
          headers: { Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}` },
        });
        
        console.log('Raw response:', response.data);
        
        // Validate the GeoJSON structure
        if (response.data && response.data.type === 'FeatureCollection') {
          if (Array.isArray(response.data.features)) {
            console.log(`Found ${response.data.features.length} features`);
            // Log first feature for debugging
            if (response.data.features.length > 0) {
              console.log('Sample feature:', response.data.features[0]);
              // Verify each feature has required properties
              const validFeatures = response.data.features.every(feature => 
                feature.type === 'Feature' && 
                feature.geometry && 
                feature.properties && 
                feature.id
              );
              if (!validFeatures) {
                console.error('Some features are missing required properties');
                setError('Invalid feature data structure');
                return;
              }
            }
            setAllPolygons(response.data);
            setShowAll(true);
          } else {
            console.error('Features is not an array:', response.data.features);
            setError('Invalid features data structure');
          }
        } else {
          console.error('Invalid GeoJSON response:', response.data);
          setError('Invalid GeoJSON structure');
        }
      } catch (err) {
        console.error('Error loading polygons:', err);
        setError("Failed to load all polygons");
      } finally {
        setLoading(false);
      }
    } else {
      // Hide all polygons overlay, but DO NOT clear requested polygons
      setAllPolygons(null);
      setShowAll(false);
    }
  };

  // Debug logs for polygons and allPolygons
  console.log("Requested polygons (red):", polygons);
  console.log("All polygons (blue):", allPolygons);
  if (isValidGeoJSON(polygons)) {
    console.log("Requested IDs (red):", polygons.features.map(f => f.id));
  }
  if (isValidGeoJSON(allPolygons)) {
    console.log("All IDs (blue):", allPolygons.features.map(f => f.id));
  }
  // --- Centering logic is handled by FitBoundsOnPolygon ---
  return (
    <div style={{ height: "100vh", width: "100vw" }}>
      <button
        onClick={handleShowAllPolygons}
        style={{ position: 'absolute', zIndex: 1000, top: 20, right: 20, padding: '10px 20px', background: '#1976d2', color: 'white', border: 'none', borderRadius: 4, fontWeight: 'bold', cursor: 'pointer' }}
      >
        {showAll ? 'Show Only This Request Polygons' : 'Show All Polygons'}
      </button>
      {loading && <div>Loading map...</div>}
      {error && <div style={{ color: "red" }}>{error}</div>}
      <MapContainer
        center={[13.41, 122.56]}
        zoom={12}
        scrollWheelZoom={true}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
          attribution=" Google Maps"
        />
        {/* Requested polygons always shown (red) */}
        {isValidGeoJSON(polygons) && (
          <GeoJSON 
            data={polygons} 
            style={{ color: "#e53935", weight: 2, fillOpacity: 0.2 }}
            onEachFeature={(feature, layer) => {
              const firstName = feature.properties.request_form_user_first_name || '';
              const lastName = feature.properties.request_form_user_last_name || '';
              const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Unknown User';
              layer.bindTooltip(fullName);
              layer.bindPopup('<b>Requested Polygon</b>');
            }}
          />
        )}
        {/* All other polygons overlay (blue), filter out requested polygons to avoid duplication by id */}
        {showAll && isValidGeoJSON(allPolygons) && isValidGeoJSON(polygons) && (
          <GeoJSON
            data={{
              type: "FeatureCollection",
              features: allPolygons.features.filter(
                f => !polygons.features.some(rf => String(rf.id) === String(f.id))
              ),
            }}
            style={{ color: "#1976d2", weight: 2, fillOpacity: 0.2 }}
            onEachFeature={(feature, layer) => {
              const firstName = feature.properties.request_form_user_first_name || '';
              const lastName = feature.properties.request_form_user_last_name || '';
              const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Unknown User';
              layer.bindTooltip(fullName);
            }}
          />
        )}
        {/* Debug info: feature counts */}
        <div style={{position:'absolute',bottom:10,left:10,zIndex:2000,background:'#fff',padding:4,borderRadius:4,fontSize:12}}>
          Requested: {isValidGeoJSON(polygons) ? polygons.features.length : 0} | All: {isValidGeoJSON(allPolygons) ? allPolygons.features.length : 0}
        </div>
        {/* Fit bounds based on requested polygons */}
        {isValidGeoJSON(polygons) && <FitBoundsOnPolygon polygons={polygons} />}
      </MapContainer>
    </div>
  );
};

export default FullMapView;
