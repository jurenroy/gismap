import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import api from "../api";
import { ACCESS_TOKEN } from "../constants";
import "leaflet/dist/leaflet.css";

const FullMapView = () => {
  const { requestFormId } = useParams();
  const [polygons, setPolygons] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchPolygons = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await api.get(`/api/request-forms/${requestFormId}/polygons/`, {
          headers: { Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}` },
        });
        setPolygons(response.data);
      } catch (err) {
        setError("Failed to load polygons");
      } finally {
        setLoading(false);
      }
    };
    fetchPolygons();
  }, [requestFormId]);

  return (
    <div style={{ height: "100vh", width: "100vw" }}>
      {loading && <div>Loading map...</div>}
      {error && <div style={{ color: "red" }}>{error}</div>}
      <MapContainer center={[13.41, 122.56]} zoom={7} scrollWheelZoom={true} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {polygons && <GeoJSON data={polygons} style={{ color: "#e53935", weight: 2, fillOpacity: 0.2 }} />}
      </MapContainer>
    </div>
  );
};

export default FullMapView;
