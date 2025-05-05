import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import api from "../api";
import { ACCESS_TOKEN } from "../constants";
import "leaflet/dist/leaflet.css";
import CloseMap from "./CloseMap";
import CustomZoomControl from "./CustomZoomControl";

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
  if (
    !geojson ||
    geojson.type !== "FeatureCollection" ||
    !Array.isArray(geojson.features)
  )
    return false;
  if (geojson.features.length === 0) return false;
  // All features must have geometry
  return geojson.features.every(
    (f) =>
      f &&
      f.type === "Feature" &&
      f.geometry &&
      f.geometry.type &&
      Array.isArray(f.geometry.coordinates)
  );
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
        const response = await api.get(
          `/api/request-forms/${requestFormId}/polygons/`,
          {
            headers: {
              Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
            },
          }
        );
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
          headers: {
            Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        });

        console.log("Raw response:", response.data);

        // Validate the GeoJSON structure
        if (response.data && response.data.type === "FeatureCollection") {
          if (Array.isArray(response.data.features)) {
            console.log(`Found ${response.data.features.length} features`);
            // Log first feature for debugging
            if (response.data.features.length > 0) {
              console.log("Sample feature:", response.data.features[0]);
              // Verify each feature has required properties
              const validFeatures = response.data.features.every(
                (feature) =>
                  feature.type === "Feature" &&
                  feature.geometry &&
                  feature.properties &&
                  feature.id
              );
              if (!validFeatures) {
                console.error("Some features are missing required properties");
                setError("Invalid feature data structure");
                return;
              }
            }
            setAllPolygons(response.data);
            setShowAll(true);
          } else {
            console.error("Features is not an array:", response.data.features);
            setError("Invalid features data structure");
          }
        } else {
          console.error("Invalid GeoJSON response:", response.data);
          setError("Invalid GeoJSON structure");
        }
      } catch (err) {
        console.error("Error loading polygons:", err);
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
    console.log(
      "Requested IDs (red):",
      polygons.features.map((f) => f.id)
    );
  }
  if (isValidGeoJSON(allPolygons)) {
    console.log(
      "All IDs (blue):",
      allPolygons.features.map((f) => f.id)
    );
  }
  // --- Centering logic is handled by FitBoundsOnPolygon ---
  return (
    <div style={{ height: "100vh", width: "100vw" }}>
      <button
        onClick={handleShowAllPolygons}
        style={{
          position: "absolute",
          zIndex: 1000,
          top: 20,
          right: 20,
          padding: "10px 20px",
          background: "#1976d2",
          color: "white",
          border: "none",
          borderRadius: 4,
          fontWeight: "bold",
          cursor: "pointer",
        }}
      >
        {showAll ? "Show Only This Request Polygons" : "Show All Polygons"}
      </button>
      {/* Legend */}
      <div
        style={{
          position: "absolute",
          zIndex: 1000,
          top: 75,
          right: 20,
          padding: "8px 12px",
          background: "white",
          border: "1px solid rgba(0,0,0,0.1)",
          borderRadius: 4,
          boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
          minWidth: "150px",
        }}
      >
        <div
          style={{
            fontSize: 13,
            marginBottom: 8,
            fontWeight: "bold",
            color: "#333",
          }}
        >
          Legend
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: 6,
            fontSize: 12,
          }}
        >
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#e53935",
              marginRight: 8,
              border: "1px solid rgba(0,0,0,0.1)",
            }}
          ></div>
          <span style={{ color: "#213555" }}>Requested Polygons</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 12 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#1976d2",
              marginRight: 8,
              border: "1px solid rgba(0,0,0,0.1)",
            }}
          ></div>
          <span style={{ color: "#555" }}>Overlaid Polygons</span>
        </div>
      </div>
      {loading && <div>Loading map...</div>}
      {error && <div style={{ color: "red" }}>{error}</div>}
      <MapContainer
        center={[12.8797, 121.774]}
        zoom={6}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false} /* Disable default zoom control */
      >
        <TileLayer
          url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
          attribution=" Google Maps"
        />
        <CustomZoomControl />
        {/* Requested polygons always shown (red) */}
        {isValidGeoJSON(polygons) && (
          <GeoJSON
            data={polygons}
            style={() => ({ color: "#e53935", weight: 2, fillOpacity: 0.2 })}
            onEachFeature={(feature, layer) => {
              // Disable hover effects
              layer.off('mouseover');
              layer.off('mouseout');

              const firstName =
                feature.properties.request_form_user_first_name ||
                feature.properties.user_first_name ||
                "";
              const lastName =
                feature.properties.request_form_user_last_name ||
                feature.properties.user_last_name ||
                "";
              const fullName =
                [firstName, lastName].filter(Boolean).join(" ") ||
                "Unknown User";
              const indexCode = feature.properties.index_code || "";
              layer.bindPopup(`
                <div style='min-width: 200px'>
                  <h4 style='margin: 0 0 8px 0; color: #2c3e50'>Requested Polygon</h4>
                  <div style='margin-bottom: 6px'><strong>Client:</strong> ${fullName}</div>
                  <div><strong>Index Code:</strong> ${indexCode}</div>
                </div>
              `);
            }}
          />
        )}
        {/* All other polygons overlay (blue), filter out requested polygons to avoid duplication by id */}
        {showAll && isValidGeoJSON(allPolygons) && isValidGeoJSON(polygons) && (
          <GeoJSON
            data={{
              type: "FeatureCollection",
              features: allPolygons.features.filter((f) => {
                // Filter out polygons that match any of the requested polygons by ID
                return !polygons.features.some((rf) => {
                  // Compare IDs to determine if it's the same polygon
                  return f.properties.id === rf.properties.id;
                });
              }),
            }}
            style={() => ({ color: "#1976d2", weight: 2, fillOpacity: 0.2 })}
            onEachFeature={(feature, layer) => {
              // Disable hover effects
              layer.off('mouseover');
              layer.off('mouseout');

              const firstName =
                feature.properties.request_form_user_first_name ||
                feature.properties.user_first_name ||
                "";
              const lastName =
                feature.properties.request_form_user_last_name ||
                feature.properties.user_last_name ||
                "";
              const fullName =
                [firstName, lastName].filter(Boolean).join(" ") ||
                "Unknown User";
              const indexCode = feature.properties.index_code || "";
              layer.bindPopup(`
                <div style='min-width: 200px'>
                  <h4 style='margin: 0 0 8px 0; color: #2c3e50'>Requested Polygon</h4>
                  <div style='margin-bottom: 6px'><strong>Client:</strong> ${fullName}</div>
                  <div><strong>Index Code:</strong> ${indexCode}</div>
                </div>
              `);
            }}
          />
        )}
        {/* Debug info: feature counts */}
        <div
          style={{
            position: "absolute",
            bottom: 10,
            left: 10,
            zIndex: 2000,
            background: "#fff",
            padding: 4,
            borderRadius: 4,
            fontSize: 12,
          }}
        >
          Requested: {isValidGeoJSON(polygons) ? polygons.features.length : 0} |
          All: {isValidGeoJSON(allPolygons) ? allPolygons.features.length : 0}
        </div>
        {/* Fit bounds based on requested polygons */}
        {isValidGeoJSON(polygons) && <FitBoundsOnPolygon polygons={polygons} />}

        <CloseMap />
      </MapContainer>
    </div>
  );
};

export default FullMapView;
