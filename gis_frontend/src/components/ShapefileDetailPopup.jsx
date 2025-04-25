import React, { useState, useEffect, useRef } from "react";
import {
  FaFileDownload,
  FaMapMarkedAlt,
  FaFileAlt,
  FaTimesCircle,
  FaDownload,
  FaUser,
} from "react-icons/fa";
import api from "../api";
import { ACCESS_TOKEN, API_URL } from "../constants";
import DownloadAllPDFsButton from "./DownloadAllPDFsButton";
import "leaflet/dist/leaflet.css";
import ConfirmationModal from "./ConfirmationModal";
import L from "leaflet";

const ShapefileDetailPopupHeader = () => {
  return (
    <div className="bg-[#213555] text-white p-4 flex justify-between items-center sticky top-0 z-50">
      <h2 className="text-xl font-semibold">Details</h2>
      <button onClick={handleClose} className="text-white hover:text-red-300">
        <FaTimesCircle size={20} />
      </button>
    </div>
  );
};

const ShapefileDetailPopup = ({
  isOpen,
  onClose,
  requestFormId,
  onDownload,
}) => {
  // State for loading and error handling
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [polygonData, setPolygonData] = useState(null);
  const [geoJsonData, setGeoJsonData] = useState(null);
  const [files, setFiles] = useState([]);
  const [mapReady, setMapReady] = useState(false);
  const [componentMounted, setComponentMounted] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [activeTab, setActiveTab] = useState("map");
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    action: null,
  });
  // Add state for download format and loading
  const [downloadFormat, setDownloadFormat] = useState("shp");
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);

  // Refs for map and component lifecycle
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const polygonLayerRef = useRef(null);
  const isMountedRef = useRef(false);

  // Set isMountedRef to true when component mounts and false when unmounts
  useEffect(() => {
    isMountedRef.current = true;
    setComponentMounted(true);

    return () => {
      isMountedRef.current = false;

      // Clean up map instance when component unmounts
      if (mapRef.current) {
        console.log("Cleaning up map instance");
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Function to reset state when popup is closed
  const resetState = () => {
    console.log("Resetting ShapefileDetailPopup state");
    setPolygonData(null);
    setError(null);
    setLoading(true);
    setActiveTab("map");

    // Clear map if it exists
    if (mapRef.current) {
      console.log("Clearing map");
      mapRef.current.remove();
      mapRef.current = null;
    }
  };

  // Handle popup close
  const handleClose = () => {
    resetState();
    onClose();
  };

  // Reset state when popup is closed
  useEffect(() => {
    if (!isOpen) {
      resetState();
    }
  }, [isOpen]);

  // Add keydown event listener for Escape key
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  // Fetch data when popup opens
  useEffect(() => {
    if (isOpen && requestFormId) {
      fetchPolygonData();
      fetchFiles();
    } else {
      // Reset state when popup is closed
      setPolygonData(null);
      setFiles([]);
      setLoading(false);
      setError(null);
    }
  }, [isOpen, requestFormId]);

  const fetchPolygonData = async () => {
    setLoading(true);
    setError(null);
    console.log(
      `=== FETCHING POLYGON DATA FOR REQUEST FORM ID: ${requestFormId} ===`
    );

    try {
      // Fetch user data first
      const userResponse = await api.get(
        `/api/request-forms/${requestFormId}/user/`,
        {
          headers: {
            Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        }
      );

      console.log("User data response:", userResponse.data); // Log the user response

      // Fetch polygon data
      const response = await api.get(
        `/api/request-forms/${requestFormId}/polygons/`,
        {
          headers: {
            Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        }
      );

      console.log("Polygon data response:", response.data);

      // If we have user data, add it to the polygon properties
      if (userResponse.data && response.data?.features?.[0]) {
        response.data.features[0].properties.user_name =
          userResponse.data.user_name; // Ensure the name is set
        response.data.features[0].properties.user_email =
          userResponse.data.email || "N/A"; // Set email
        response.data.features[0].properties.user_phone_number =
          userResponse.data.phone_number || "N/A"; // Set phone number
      }

      setPolygonData(response.data);
      console.log("Updated polygon data:", response.data); // Log the updated polygon data
    } catch (error) {
      console.error("Error fetching polygon data:", error);
      setError("Failed to fetch polygon data. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  // Function to fetch files associated with the request form
  const fetchFiles = async () => {
    console.log(`=== FETCHING FILES FOR REQUEST FORM ID: ${requestFormId} ===`);

    try {
      const response = await api.get(
        `/api/request-forms/${requestFormId}/files/`,
        {
          headers: {
            Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        }
      );

      console.log("Files response:", response.data);

      if (response.data && response.data.length > 0) {
        console.log(`Found ${response.data.length} files`);
        setFiles(response.data);
      } else {
        console.log("No files found for this request form");
        setFiles([]);
      }
    } catch (error) {
      console.error("Error fetching files:", error);
      console.error(
        "Error details:",
        error.response ? error.response.data : "No response data"
      );
      // Don't set error state here to avoid blocking the UI
    }
  };

  // Initialize map when component mounts
  useEffect(() => {
    if (!isOpen || !componentMounted || !mapContainerRef.current) return;

    // Initialize the map with disabled zoom
    if (!mapRef.current) {
      console.log("Initializing map");

      mapRef.current = L.map(mapContainerRef.current, {
        zoomControl: false,
        scrollWheelZoom: false,
        zoomSnap: 0.5,
        zoomDelta: 0.5,
      }).setView([12.8797, 121.774], 6); // Philippines center

      // Enable zoom only when Ctrl key is pressed
      const handleWheel = (e) => {
        if (e.originalEvent.ctrlKey) {
          mapRef.current.scrollWheelZoom.enable();
        }
      };

      const handleWheelEnd = (e) => {
        if (!e.originalEvent.ctrlKey) {
          mapRef.current.scrollWheelZoom.disable();
        }
      };

      mapRef.current.on("wheel", handleWheel);
      mapRef.current.on("wheelend", handleWheelEnd);

      // Add base layer
      L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
        attribution: "Google Maps &copy; Google",
      }).addTo(mapRef.current);

      // Add zoom control
      L.control.zoom({ position: "topright" }).addTo(mapRef.current);

      setMapReady(true);
    }

    // Render polygons if data is available
    if (mapRef.current && polygonData) {
      renderPolygonsOnMap();
    }

    // Cleanup function
    return () => {
      if (mapRef.current) {
        console.log("Cleaning up map");
        mapRef.current.remove();
        mapRef.current = null;
        setMapReady(false);
      }
    };
  }, [isOpen, componentMounted, polygonData]);

  // Separate effect to handle rendering polygons when data changes
  useEffect(() => {
    if (mapRef.current && mapReady && polygonData) {
      console.log("Rendering polygons after data change");
      renderPolygonsOnMap();
    }
  }, [polygonData, mapReady]);

  const renderPolygonsOnMap = () => {
    if (!mapRef.current || !polygonData) return;

    console.log("Rendering polygons on map:", polygonData);

    // Clear existing layers
    if (polygonLayerRef.current) {
      mapRef.current.removeLayer(polygonLayerRef.current);
    }

    // Initialize counters for each geometry type
    let polygonCount = 0;
    let lineCount = 0;
    let pointCount = 0;

    try {
      // Create a new GeoJSON layer
      polygonLayerRef.current = L.geoJSON(polygonData, {
        style: (feature) => {
          if (feature.geometry.type === "Polygon") {
            polygonCount++;
            return { color: "#E52020", weight: 3, opacity: 0.8 };
          } else if (feature.geometry.type === "LineString") {
            lineCount++;
            return { color: "#E52020", weight: 4, opacity: 0.8 };
          }
        },
        pointToLayer: (feature, latlng) => {
          pointCount++;
          return L.marker(latlng, {
            icon: L.icon({
              iconUrl:
                "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
              shadowUrl:
                "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
              iconSize: [25, 41],
              iconAnchor: [12, 41],
              popupAnchor: [1, -34],
              shadowSize: [41, 41],
            }),
          });
        },
        onEachFeature: (feature, layer) => {
          // Find the index of this feature in the features array
          const featureIndex = polygonData.features.findIndex(
            (f) =>
              JSON.stringify(f.geometry) === JSON.stringify(feature.geometry)
          );

          // Determine the geometry type for the tooltip
          let geometryType = "Shape";
          if (feature.geometry.type === "Point") {
            geometryType = "Marker";
          } else if (feature.geometry.type === "LineString") {
            geometryType = "Line";
          } else if (feature.geometry.type === "Polygon") {
            geometryType = "Polygon";
          }

          // Add tooltip with shape type and number
          if (featureIndex !== -1) {
            layer.bindTooltip(`${geometryType} ${featureIndex + 1}`, {
              permanent: false,
              direction: "center",
              className: "polygon-tooltip",
            });
          }

          // Add click event to highlight the shape
          layer.on({
            mouseover: (e) => {
              const layer = e.target;
              if (feature.geometry.type === "Point") {
                // For markers, we can't style them the same way as polygons
                // Just show the tooltip
                layer.openTooltip();
              } else {
                // For lines and polygons, change the style
                layer.setStyle({
                  weight: 5,
                  color: "#4F709C",
                  fillOpacity: 0.5,
                });
              }
              if (feature.geometry.type !== "Point") {
                layer.bringToFront();
              }
            },
            mouseout: (e) => {
              if (feature.geometry.type === "Point") {
                // Close tooltip for markers
                e.target.closeTooltip();
              } else {
                // Reset line/polygon style
                polygonLayerRef.current.resetStyle(e.target);
              }
            },
            click: (e) => {
              if (feature.geometry.type === "Point") {
                // For points, just pan to the location
                mapRef.current.setView(e.latlng, 15);
              } else {
                // For lines and polygons, fit to bounds
                mapRef.current.fitBounds(e.target.getBounds());
              }
            },
          });
        },
      }).addTo(mapRef.current);

      // Update the geometry counts display
      const geometryCountsElement = document.getElementById("geometry-counts");
      if (geometryCountsElement) {
        geometryCountsElement.innerHTML = `
          <div class="text-sm font-semibold">Geometry Count</div>
          <div class="text-xs">Polygons: ${polygonCount}</div>
          <div class="text-xs">Lines: ${lineCount}</div>
          <div class="text-xs">Points: ${pointCount}</div>
          <div class="text-xs font-semibold mt-1">Total: ${
            polygonCount + lineCount + pointCount
          }</div>
        `;
      }

      // Fit the map to the bounds of the GeoJSON layer
      if (polygonLayerRef.current.getBounds().isValid()) {
        mapRef.current.fitBounds(polygonLayerRef.current.getBounds(), {
          padding: [20, 20],
        });
      }
    } catch (error) {
      console.error("Error rendering polygons on map:", error);
    }
  };

  const handleAction = (action) => {
    switch (action) {
      case "approve":
        setModalConfig({
          title: "Confirm Approval",
          message: "Are you sure you want to approve this request?",
          action: () => {
            // Add your approval logic here
            console.log("Approving request:", requestFormId);
          },
        });
        break;
      case "reject":
        setModalConfig({
          title: "Confirm Rejection",
          message: "Are you sure you want to reject this request?",
          action: () => {
            // Add your rejection logic here
            console.log("Rejecting request:", requestFormId);
          },
        });
        break;
      case "edit":
        setModalConfig({
          title: "Confirm Edit",
          message: "Are you sure you want to edit this request?",
          action: () => {
            // Add your edit logic here
            console.log("Editing request:", requestFormId);
          },
        });
        break;
      default:
        return;
    }
    setShowConfirmModal(true);
  };

  const confirmAction = () => {
    if (modalConfig.action) {
      modalConfig.action();
    }
    setShowConfirmModal(false);
  };

  // Handle file download
  const handleFileDownload = (file) => {
    const token = localStorage.getItem(ACCESS_TOKEN);
    const downloadUrl = `${API_URL}/request-forms/files/${file.id}/download/`;

    // Create a direct download link with the token in the URL
    const downloadLink = document.createElement("a");
    downloadLink.href = `${downloadUrl}?token=${encodeURIComponent(token)}`;
    downloadLink.target = "_blank";
    downloadLink.download =
      file.file_name || `file_${file.id}.${file.file_type}`;

    // Add to document, click and cleanup
    document.body.appendChild(downloadLink);
    downloadLink.click();

    // Clean up
    setTimeout(() => {
      document.body.removeChild(downloadLink);
    }, 1000);
  };

  // Handle polygon export
  const handleExportPolygon = async (format) => {
    if (!requestFormId) {
      setDownloadError("No request form ID available");
      return;
    }

    setIsDownloading(true);
    setDownloadError(null);

    try {
      // Debug: Check all possible token storage keys
      console.log("Checking available tokens:");
      console.log("ACCESS_TOKEN:", localStorage.getItem(ACCESS_TOKEN));
      console.log("jwt:", localStorage.getItem("jwt"));
      console.log("token:", localStorage.getItem("token"));
      console.log("auth_token:", localStorage.getItem("auth_token"));

      // Get the JWT token instead of the access token
      let token = localStorage.getItem(ACCESS_TOKEN);

      if (!token) {
        setDownloadError("No authentication token found");
        setIsDownloading(false);
        return;
      }

      console.log(
        `Exporting polygons for request form ${requestFormId} in ${format} format`
      );
      console.log("Using token:", token);

      // Create a direct download link with the token in the URL
      const downloadUrl = `${API_URL}/export-polygons/${requestFormId}/${format}/`;

      // Try using fetch with proper headers first
      console.log("Attempting to fetch with Authorization header");
      try {
        const response = await fetch(downloadUrl, {
          method: "GET",
          headers: {
            Authorization: `Token ${token}`,
          },
        });

        if (!response.ok) {
          console.log(
            "Fetch with Authorization header failed, trying direct download with token in URL"
          );
          throw new Error("Fetch failed");
        }

        // Handle the response
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        // Use .zip extension for shapefile downloads
        const fileExtension = format === "shp" ? "zip" : format;
        a.download = `polygons_${requestFormId}.${fileExtension}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } catch (fetchError) {
        console.error("Error with fetch approach:", fetchError);

        // Fallback to direct link with token in URL
        const downloadLink = document.createElement("a");
        downloadLink.href = `${downloadUrl}?token=${encodeURIComponent(token)}`;
        downloadLink.target = "_blank";
        // Use .zip extension for shapefile downloads
        const fileExtension = format === "shp" ? "zip" : format;
        downloadLink.download = `polygons_${requestFormId}.${fileExtension}`;

        // Add to document, click and cleanup
        document.body.appendChild(downloadLink);
        downloadLink.click();

        // Clean up
        setTimeout(() => {
          document.body.removeChild(downloadLink);
        }, 1000);
      }

      setIsDownloading(false);
    } catch (error) {
      console.error("Error exporting polygon:", error);
      setDownloadError("Failed to export polygon. Please try again later.");
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    // Add CSS for the polygon tooltip
    const styleTag = document.createElement("style");
    styleTag.textContent = `
      .polygon-tooltip {
        background-color: rgba(33, 53, 85, 0.8);
        border: none;
        border-radius: 4px;
        color: white;
        font-weight: bold;
        padding: 5px 10px;
        font-size: 14px;
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
      }
      .polygon-tooltip:before {
        border-top-color: rgba(33, 53, 85, 0.8);
      }
    `;
    document.head.appendChild(styleTag);

    return () => {
      document.head.removeChild(styleTag);
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black opacity-50 z-0"
        onClick={handleClose}
      ></div>
      <div className="fixed inset-0 overflow-y-auto z-50">
        <div className="flex items-center justify-center min-h-screen">
          <div className="bg-white rounded-lg shadow-lg w-11/12 md:w-4/5 lg:w-3/4 max-h-[90vh] overflow-y-auto">
            <div className="bg-[#213555] text-white p-4 flex justify-between items-center sticky top-0 z-50">
              <h2 className="text-xl font-semibold">Details</h2>
              <button
                onClick={handleClose}
                className="text-white hover:text-red-300"
              >
                <FaTimesCircle size={20} />
              </button>
            </div>
            <div className="p-4">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#213555] mb-4"></div>
                  <p className="text-lg text-[#213555]">
                    Loading shapefile data...
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    This may take a few moments
                  </p>
                </div>
              ) : error ? (
                <div
                  className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative"
                  role="alert"
                >
                  <strong className="font-bold">Error: </strong>
                  <span className="block sm:inline">{error}</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  <div className="bg-gray-100 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-[#213555] mb-4 flex items-center">
                      <FaUser className="mr-2" />
                      User Information
                    </h3>
                    <div className="grid grid-cols-1 gap-1">
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">Name:</span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.user_name ||
                              "N/A"
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Email:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.user_email ||
                              "N/A"
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Phone Number:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties
                                .user_phone_number || "N/A"
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Index Code:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.index_code
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">Type:</span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties
                                .transaction_type
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium w-[180px]">
                          Proponent:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.proponent
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Status:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.status
                            : "N/A"}
                        </span>
                      </div>
                      {polygonData?.features &&
                        polygonData.features.length > 0 &&
                        polygonData.features[0].properties.status ===
                          "rejected" && (
                          <div className="flex items-center">
                            <span className="font-medium min-w-[180px] text-red-500">
                              Rejection Reason:
                            </span>
                            <span className="text-red-500">
                              {polygonData.features[0].properties
                                .rejection_message || "No reason provided"}
                            </span>
                          </div>
                        )}
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Other Remarks:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties
                                .other_remarks || "N/A"
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Date Submitted:
                        </span>
                        <span>
                          {polygonData &&
                          polygonData.features &&
                          polygonData.features.length > 0 &&
                          polygonData.features[0].properties.created_at
                            ? new Date(
                                polygonData.features[0].properties.created_at
                              ).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "2-digit",
                                day: "2-digit",
                              })
                            : "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-100 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-[#213555] mb-4 flex items-center">
                      <FaMapMarkedAlt className="mr-2" />
                      Location Details
                    </h3>
                    <div className="grid grid-cols-1 gap-1">
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Province:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.province
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Municipality:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.municipal
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">
                          Barangay:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.barangay
                            : "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center mb-1">
                        <span className="font-medium min-w-[180px]">
                          Sitio:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.sitio
                            : "N/A"}
                        </span>
                      </div>

                      {/* Display shape details for each polygon */}
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                        {polygonData &&
                          polygonData.features &&
                          polygonData.features.map((feature, index) => (
                            <div
                              key={index}
                              className="p-3 border border-gray-200 rounded-md"
                            >
                              <h4 className="font-semibold text-[#213555] mb-2">
                                Polygon {index + 1}
                              </h4>
                              <div className="space-y-2">
                                <div className="flex items-center">
                                  <span className="font-medium min-w-[100px]">
                                    Area:
                                  </span>
                                  <span>
                                    {feature.properties.shape_area
                                      ? `${parseFloat(
                                          feature.properties.shape_area
                                        ).toFixed(2)} sq. meters`
                                      : "Not available"}
                                  </span>
                                </div>
                                <div className="flex items-center">
                                  <span className="font-medium min-w-[100px]">
                                    Length:
                                  </span>
                                  <span>
                                    {feature.properties.shape_length
                                      ? `${parseFloat(
                                          feature.properties.shape_length
                                        ).toFixed(2)} meters`
                                      : "Not available"}
                                  </span>
                                </div>
                                <div className="flex items-center">
                                  <span className="font-medium min-w-[100px]">
                                    Lat:
                                  </span>
                                  <span>
                                    {feature.properties.latitude
                                      ? parseFloat(
                                          feature.properties.latitude
                                        ).toFixed(6)
                                      : "Not available"}
                                  </span>
                                </div>
                                <div className="flex items-center">
                                  <span className="font-medium min-w-[100px]">
                                    Long:
                                  </span>
                                  <span>
                                    {feature.properties.longitude
                                      ? parseFloat(
                                          feature.properties.longitude
                                        ).toFixed(6)
                                      : "Not available"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1">
                      <h3 className="text-lg font-semibold text-[#213555] ml-1 mb-2">
                        Map Preview
                      </h3>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <div
                          className="flex-1 relative h-64 w-full rounded-lg border border-gray-300 shadow-inner"
                          ref={mapContainerRef}
                          style={{
                            minHeight: "500px",
                            minWidth: "65%",
                            position: "relative",
                            zIndex: 0,
                          }}
                        >
                          <div className="h-full">
                            {loading ? (
                              <div className="flex h-full items-center justify-center">
                                <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
                              </div>
                            ) : error ? (
                              <div className="flex h-full items-center justify-center">
                                <div className="text-red-500">{error}</div>
                              </div>
                            ) : (
                              <div className="h-full relative">
                                <div
                                  id="geometry-counts"
                                  className="absolute bottom-4 left-4 bg-white p-2 rounded-md shadow-md z-[1000]"
                                >
                                  {/* Geometry counts will be populated by renderPolygonsOnMap */}
                                </div>
                                {!mapReady && (
                                  <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-70">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#213555]"></div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        {/* Export Polygon Section */}
                        <div className="w-full sm:w-1/4 mt-10">
                          <div className="bg-gray-100 rounded-lg p-4">
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="flex items-center text-lg font-semibold text-[#213555]">
                                <FaFileDownload className="mr-2" />
                                Export Polygon Data
                              </h3>
                            </div>

                            {polygonData &&
                            polygonData.features &&
                            polygonData.features.length > 0 ? (
                              <>
                                <p className="text-sm text-gray-600 mb-4">
                                  Download the polygon data in your preferred
                                  format:
                                </p>

                                <div className="space-y-4">
                                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                                    <select
                                      className="flex-1 border border-gray-300 rounded px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#213555]"
                                      value={downloadFormat}
                                      onChange={(e) =>
                                        setDownloadFormat(e.target.value)
                                      }
                                    >
                                      <option value="shp">
                                        Shapefile (.zip)
                                      </option>
                                      <option value="kml">KML (.kml)</option>
                                      <option value="gpx">GPX (.gpx)</option>
                                      <option value="geojson">
                                        GeoJSON (.geojson)
                                      </option>
                                    </select>
                                  </div>

                                  <div className="flex justify-center">
                                    <button
                                      onClick={() =>
                                        handleExportPolygon(downloadFormat)
                                      }
                                      disabled={isDownloading}
                                      className="w-full sm:w-auto bg-[#213555] text-white px-4 py-2 rounded hover:bg-[#4F709C] disabled:bg-gray-400 flex items-center justify-center"
                                    >
                                      {isDownloading ? (
                                        <>
                                          <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                                          Downloading...
                                        </>
                                      ) : (
                                        <>
                                          <FaDownload className="mr-2" />{" "}
                                          Download
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  {downloadError && (
                                    <div className="text-red-500 text-sm">
                                      {downloadError}
                                    </div>
                                  )}

                                  <div className="text-xs text-gray-500">
                                    <p className="font-semibold mb-2">
                                      Format descriptions:
                                    </p>
                                    <div className="space-y-2">
                                      <div className="flex items-start gap-2">
                                        <span className="font-medium">
                                          Shapefile (.zip)
                                        </span>
                                        <span className="text-gray-500">
                                          Standard GIS format, compatible with
                                          most GIS software
                                        </span>
                                      </div>
                                      <div className="flex items-start gap-2">
                                        <span className="font-medium">
                                          KML (.kml)
                                        </span>
                                        <span className="text-gray-500">
                                          Google Earth/Maps format for
                                          displaying geographic data
                                        </span>
                                      </div>
                                      <div className="flex items-start gap-2">
                                        <span className="font-medium">
                                          GPX (.gpx)
                                        </span>
                                        <span className="text-gray-500">
                                          GPS Exchange Format, compatible with
                                          GPS devices
                                        </span>
                                      </div>
                                      <div className="flex items-start gap-2">
                                        <span className="font-medium">
                                          GeoJSON (.geojson)
                                        </span>
                                        <span className="text-gray-500">
                                          Lightweight format for web mapping
                                          applications
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <p className="text-gray-500 text-center py-4">
                                No polygon data available for export
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-lg font-semibold text-[#213555] flex items-center m-0">
                        <FaFileAlt className="mr-2" />
                        Attached Files
                      </h3>
                      <DownloadAllPDFsButton
                        files={files}
                        firstName={
                          polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.first_name ||
                              polygonData.features[0].properties.user_name?.split(
                                " "
                              )[0] ||
                              ""
                            : ""
                        }
                        lastName={
                          polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.last_name ||
                              polygonData.features[0].properties.user_name
                                ?.split(" ")
                                .slice(1)
                                .join(" ") ||
                              ""
                            : ""
                        }
                      />
                    </div>
                    {files && files.length > 0 ? (
                      <ul className="divide-y divide-gray-200">
                        {files.map((file, index) => (
                          <li key={index} className="py-1">
                            <div className="flex justify-between items-center">
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">
                                  {file.file_name || file.name}
                                </p>
                                <p className="text-sm text-gray-500">
                                  Type:{" "}
                                  {file.file_type?.toUpperCase() || "Unknown"} |
                                  Uploaded:{" "}
                                  {file.uploaded_at
                                    ? new Date(
                                        file.uploaded_at
                                      ).toLocaleDateString("en-US", {
                                        year: "numeric",
                                        month: "2-digit",
                                        day: "2-digit",
                                      })
                                    : "Unknown date"}
                                </p>
                              </div>
                              <button
                                onClick={() => {
                                  const token =
                                    localStorage.getItem(ACCESS_TOKEN);
                                  console.log(
                                    "Token from localStorage:",
                                    token
                                  );

                                  // Method 1: Direct download with token in URL
                                  try {
                                    const downloadUrl = `${API_URL}/request-forms/files/${file.id}/download/`;

                                    // Create a direct download link with the token in the URL
                                    const downloadLink =
                                      document.createElement("a");
                                    downloadLink.href = `${downloadUrl}?token=${encodeURIComponent(
                                      token
                                    )}`;
                                    downloadLink.target = "_blank";
                                    downloadLink.download =
                                      file.file_name ||
                                      `file_${file.id}.${file.file_type}`;

                                    // Add to document, click and cleanup
                                    document.body.appendChild(downloadLink);
                                    downloadLink.click();

                                    // Clean up
                                    setTimeout(() => {
                                      document.body.removeChild(downloadLink);
                                    }, 1000);
                                  } catch (error) {
                                    console.error(
                                      "Error downloading file with direct link:",
                                      error
                                    );

                                    // Fallback: Use API with Blob response
                                    api
                                      .get(
                                        `/api/request-forms/files/${file.id}/download/`,
                                        {
                                          headers: {
                                            Authorization: `JWT ${token}`,
                                          },
                                          responseType: "blob",
                                        }
                                      )
                                      .then((response) => {
                                        // Create a blob URL for the file
                                        const blob = new Blob([response.data]);
                                        const url =
                                          window.URL.createObjectURL(blob);

                                        // Create a download link
                                        const link =
                                          document.createElement("a");
                                        link.href = url;
                                        link.download =
                                          file.file_name ||
                                          `file_${file.id}.${file.file_type}`;

                                        // Add to document, click and cleanup
                                        document.body.appendChild(link);
                                        link.click();

                                        // Clean up
                                        setTimeout(() => {
                                          window.URL.revokeObjectURL(url);
                                          document.body.removeChild(link);
                                        }, 1000);
                                      })
                                      .catch((error) => {
                                        console.error(
                                          "Error downloading file with API:",
                                          error
                                        );
                                        alert(
                                          "Failed to download file. Please try again."
                                        );
                                      });
                                  }
                                }}
                                className="bg-[#213555] text-white px-3 py-1 rounded text-sm hover:bg-[#4F709C] flex items-center"
                              >
                                <FaDownload className="mr-1" /> Download
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-gray-500 mx-1">No files attached</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={confirmAction}
        title={modalConfig.title}
        message={modalConfig.message}
      />
    </div>
  );
};

export default ShapefileDetailPopup;
