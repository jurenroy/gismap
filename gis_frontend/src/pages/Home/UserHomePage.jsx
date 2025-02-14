// import React from "react";
// import "../Home/styles.css"
// import {
//   MapContainer,
//   TileLayer,
//   Marker,
//   Popup,
//   LayersControl,
//   ZoomControl, // Import ZoomControl
// } from "react-leaflet";
// import "leaflet/dist/leaflet.css";
// import L from "leaflet";

// const { BaseLayer } = LayersControl;

// // Custom Marker Icon
// const customIcon = new L.Icon({
//   iconUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.7.1/dist/images/marker-icon.png",
//   iconSize: [25, 41],
//   iconAnchor: [12, 41],
//   popupAnchor: [1, -34],
// });

// const UserHomePage = () => {
//   return (
//     <div style={{ height: "100vh", width: "100%", position: "relative" }}>
//       <MapContainer
//         center={[8.48222, 124.64722]}
//         zoom={13}
//         style={{ height: "100%", width: "100%" }}
//         zoomControl={false} // Disable default zoom controls
//       >
//         {/* Add ZoomControl with position="bottomright" */}
//         <ZoomControl position="bottomright" />

//         <LayersControl position="bottomleft">
//           <BaseLayer name="Streets">
//             <TileLayer
//               url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
//               attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
//             />
//           </BaseLayer>
//           <BaseLayer name="Satellite">
//             <TileLayer
//               url="https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}"
//               attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
//             />
//           </BaseLayer>
//           <BaseLayer checked name="Hybrid"> {/* Hybrid is the default */}
//             <TileLayer
//               url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
//               attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
//             />
//           </BaseLayer>
//           <BaseLayer name="Terrain">
//             <TileLayer
//               url="https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}"
//               attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
//             />
//           </BaseLayer>
//         </LayersControl>
//         <Marker position={[8.48222, 124.64722]} icon={customIcon}>
//           <Popup>A customized marker popup.</Popup>
//         </Marker>
//       </MapContainer>
//     </div>
//   );
// };

// export default UserHomePage;

import React from "react";
import "../../assets/styles.css"
import CustomZoomControl from "../../components/CustomZoomControl";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  LayersControl,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";


const { BaseLayer } = LayersControl;

// Custom Marker Icon
const customIcon = new L.Icon({
  iconUrl: "https://cdn.jsdelivr.net/npm/leaflet@1.7.1/dist/images/marker-icon.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const UserHomePage = () => {
  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      <MapContainer
        center={[8.48222, 124.64722]}
        zoom={13}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false} // Disable default zoom controls
      >
        {/* Add Custom ZoomControl */}
        <CustomZoomControl />

        <LayersControl position="bottomleft">
          <BaseLayer name="Streets">
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
          </BaseLayer>
          <BaseLayer name="Satellite">
            <TileLayer
              url="https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}"
              attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
            />
          </BaseLayer>
          <BaseLayer checked name="Hybrid"> {/* Hybrid is the default */}
            <TileLayer
              url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
              attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
            />
          </BaseLayer>
          <BaseLayer name="Terrain">
            <TileLayer
              url="https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}"
              attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
            />
          </BaseLayer>
        </LayersControl>
        <Marker position={[8.48222, 124.64722]} icon={customIcon}>
          <Popup>A customized marker popup.</Popup>
        </Marker>
      </MapContainer>
    </div>
  );
};

export default UserHomePage;