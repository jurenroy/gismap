import React, { useState, useEffect, useRef } from "react";
import {
  FaMapMarkedAlt,
  FaFileDownload,
  FaTimesCircle,
  FaFileAlt,
  FaDownload,
  FaCheck,
  FaTimes,
  FaEdit,
} from "react-icons/fa";
import api from "../api";
import { ACCESS_TOKEN, API_URL } from "../constants";
import "leaflet/dist/leaflet.css";
import ConfirmationModal from "./ConfirmationModal";

const ShapefileDetailPopup = ({
  isOpen,
  onClose,
  requestFormId,
  onDownload,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [polygonData, setPolygonData] = useState(null);
  const [files, setFiles] = useState([]);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const polygonRef = useRef(null);
  const isMountedRef = useRef(true);
  const [mapReady, setMapReady] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: '',
    message: '',
    action: null
  });

  // Set isMountedRef to false when component unmounts
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;

      // Clean up map instance
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Fetch data when popup opens
  useEffect(() => {
    if (isOpen && requestFormId) {
      setLoading(true);
      setError(null);
      setMapReady(false);
      setHasInitialized(false);
      fetchPolygonData();
    }
  }, [isOpen, requestFormId]);

  // Initialize map when popup is open and container is ready
  useEffect(() => {
    if (!isOpen || !isMountedRef.current) {
      return;
    }

    // Reset map instance
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    let attempts = 0;
    const maxAttempts = 3;

    const tryInitMap = () => {
      if (attempts >= maxAttempts) {
        console.log("Max attempts reached, using fallback");
        return;
      }

      attempts++;

      if (mapContainerRef.current && isMountedRef.current) {
        const width = mapContainerRef.current.offsetWidth;
        const height = mapContainerRef.current.offsetHeight;

        console.log(`Attempt ${attempts}: Map container dimensions:`, {
          width,
          height,
        });

        if (width > 0 && height > 0) {
          try {
            // Dynamically import Leaflet only when needed
            import("leaflet")
              .then((L) => {
                if (!isMountedRef.current) return;

                // Initialize the map
                console.log("Initializing Leaflet Map with Google Satellite");

                // Default center (Philippines)
                const center = [12.8797, 121.774];
                const zoom = 6;

                // Create a new Leaflet map instance
                const map = L.map(mapContainerRef.current, {
                  center: center,
                  zoom: zoom,
                  zoomControl: true,
                  attributionControl: true,
                });

                // Add Google Maps Satellite layer (same as in CustomLayerControl)
                L.tileLayer(
                  "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
                  {
                    attribution: " Google Maps",
                    maxZoom: 22,
                    maxNativeZoom: 22,
                  }
                ).addTo(map);

                mapRef.current = map;

                // Force a resize event after a short delay
                setTimeout(() => {
                  if (map && isMountedRef.current) {
                    map.invalidateSize();
                    console.log("Leaflet map resize triggered");

                    setMapReady(true);
                    console.log(
                      "Leaflet Map initialized successfully with Google Satellite"
                    );
                  }
                }, 100);
              })
              .catch((error) => {
                console.error("Error loading Leaflet:", error);
                if (attempts < maxAttempts) {
                  setTimeout(tryInitMap, 300);
                }
              });
          } catch (error) {
            console.error(`Attempt ${attempts} failed:`, error);
            if (attempts < maxAttempts) {
              setTimeout(tryInitMap, 300);
            }
          }
        } else {
          console.log(
            `Attempt ${attempts}: Container has no dimensions, retrying...`
          );
          setTimeout(tryInitMap, 300);
        }
      } else {
        console.log(`Attempt ${attempts}: No container ref, retrying...`);
        setTimeout(tryInitMap, 300);
      }
    };

    // Start trying to initialize the map
    setTimeout(tryInitMap, 300);
  }, [isOpen]);

  // Update map with polygon data when both are ready
  useEffect(() => {
    if (mapReady && polygonData && !loading && !hasInitialized) {
      try {
        import("leaflet")
          .then((L) => {
            if (!isMountedRef.current || !mapRef.current) return;

            if (polygonData.geometry) {
              updateMapWithPolygon(L, polygonData);
            } else if (polygonData.latitude && polygonData.longitude) {
              addPlaceholderPolygon(
                L,
                polygonData.latitude,
                polygonData.longitude
              );
            } else {
              addPlaceholderPolygon(L);
            }

            setHasInitialized(true);
          })
          .catch((error) => {
            console.error("Error loading Leaflet for polygon:", error);
          });
      } catch (error) {
        console.error("Error updating map with polygon data:", error);
      }
    }
  }, [mapReady, polygonData, loading, hasInitialized]);

  // Fetch polygon data
  const fetchPolygonData = async () => {
    if (!requestFormId || !isMountedRef.current) return;

    try {
      console.log("Fetching polygon data for request form ID:", requestFormId);

      const token = localStorage.getItem(ACCESS_TOKEN);

      const response = await api.get(
        `/api/request-forms/${requestFormId}/polygons/`,
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      // Check if component is still mounted
      if (!isMountedRef.current) {
        console.log("Component unmounted, not updating state");
        return;
      }

      console.log("Polygon data response:", response.data);

      // Store the response data
      if (response.data) {
        // Check if the response is in GeoJSON format
        if (response.data.type === "Feature" && response.data.properties) {
          console.log("Response is in GeoJSON format, extracting properties");
          // Extract properties from GeoJSON format
          const properties = response.data.properties;

          // Create a combined data object with both properties and geometry
          const combinedData = {
            ...properties,
            geometry: response.data.geometry,
          };

          console.log("Combined data:", combinedData);
          setPolygonData(combinedData);

          // Set files if available in the properties
          if (properties.files && Array.isArray(properties.files)) {
            // Ensure each file has a file_name property for display
            const processedFiles = properties.files.map((file) => ({
              ...file,
              name: file.file_name || `file_${file.id}`,
              file_type: file.file_type || "unknown",
            }));
            setFiles(processedFiles);
          }
        } else {
          // Not in GeoJSON format, use as is
          console.log("Response is not in GeoJSON format, using as is");
          setPolygonData(response.data);
        }
      } else {
        console.log("No data received from API, using placeholder");
        setPolygonData({});
      }

      // Set loading to false after data is processed
      if (isMountedRef.current) {
        console.log("Setting loading to false after processing data");
        setLoading(false);
      }
    } catch (error) {
      console.error("Error fetching polygon data:", error);
      if (isMountedRef.current) {
        setError("Error fetching polygon data. Please try again.");
        setLoading(false);
        setPolygonData({});
      }
    }
  };

  const updateMapWithPolygon = (L, data) => {
    if (!mapRef.current || !isMountedRef.current) return;

    try {
      const map = mapRef.current;

      // Remove previous polygon if it exists
      if (polygonRef.current) {
        map.removeLayer(polygonRef.current);
        polygonRef.current = null;
      }

      // Check if we have geometry data
      if (!data.geometry) {
        console.log("No geometry data available, using placeholder");
        if (data.latitude && data.longitude) {
          addPlaceholderPolygon(
            L,
            data.latitude,
            data.longitude
          );
        } else {
          addPlaceholderPolygon(L);
        }
        return;
      }

      // Create polygon from GeoJSON
      if (data.geometry.type === "Polygon") {
        console.log("Creating polygon from GeoJSON data");
        // GeoJSON coordinates are already in the correct format for Leaflet
        const polygon = L.polygon(
          data.geometry.coordinates[0].map((coord) => [coord[1], coord[0]]),
          {
            color: "#E52020",
            weight: 4,
            opacity: 1.0,
            fillColor: "#FB4141",
            fillOpacity: 0.6,
          }
        ).addTo(map);

        polygonRef.current = polygon;

        // Fit bounds to the polygon
        map.fitBounds(polygon.getBounds());
        console.log("Polygon added to map and bounds set");
      } else {
        console.log("Unsupported geometry type:", data.geometry.type);
        addPlaceholderPolygon(L, data.latitude, data.longitude);
      }
    } catch (error) {
      console.error("Error updating map with polygon:", error);
    }
  };

  const addPlaceholderPolygon = (L, lat = 12.8797, lng = 121.774) => {
    if (!mapRef.current || !isMountedRef.current) return;

    try {
      const map = mapRef.current;

      // Convert string coordinates to numbers if needed
      lat = parseFloat(lat);
      lng = parseFloat(lng);

      // Remove previous polygon if it exists
      if (polygonRef.current) {
        map.removeLayer(polygonRef.current);
        polygonRef.current = null;
      }

      // Create a rectangle as a placeholder (500m x 500m)
      const bounds = [
        [lat - 0.0025, lng - 0.0025], // Southwest corner
        [lat + 0.0025, lng + 0.0025], // Northeast corner
      ];

      const rectangle = L.rectangle(bounds, {
        color: "#E52020",
        weight: 3,
        opacity: 0.9,
        fillColor: "#FB4141",
        fillOpacity: 0.4,
      }).addTo(map);

      polygonRef.current = rectangle;

      // Fit bounds to the rectangle
      map.fitBounds(bounds);
    } catch (error) {
      console.error("Error adding placeholder polygon:", error);
    }
  };

  // Handle closing the popup
  const handleClose = () => {
    // Clean up before closing
    if (mapRef.current) {
      if (polygonRef.current) {
        mapRef.current.removeLayer(polygonRef.current);
        polygonRef.current = null;
      }
      mapRef.current.remove();
      mapRef.current = null;
    }

    // Reset states
    setMapReady(false);
    setHasInitialized(false);

    // Call the parent's onClose function
    onClose();
  };

  // Handle action confirmation
  const handleAction = (action) => {
    switch (action) {
      case 'approve':
        setModalConfig({
          title: 'Confirm Approval',
          message: 'Are you sure you want to approve this request?',
          action: () => {
            // Add your approval logic here
            console.log('Approving request:', requestFormId);
          }
        });
        break;
      case 'reject':
        setModalConfig({
          title: 'Confirm Rejection',
          message: 'Are you sure you want to reject this request?',
          action: () => {
            // Add your rejection logic here
            console.log('Rejecting request:', requestFormId);
          }
        });
        break;
      case 'edit':
        setModalConfig({
          title: 'Confirm Edit',
          message: 'Are you sure you want to edit this request?',
          action: () => {
            // Add your edit logic here
            console.log('Editing request:', requestFormId);
          }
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
    downloadLink.download = file.file_name || `file_${file.id}.${file.file_type}`;

    // Add to document, click and cleanup
    document.body.appendChild(downloadLink);
    downloadLink.click();

    // Clean up
    setTimeout(() => {
      document.body.removeChild(downloadLink);
    }, 1000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black opacity-50"
        onClick={handleClose}
      ></div>
      <div className="relative bg-white rounded-lg shadow-lg w-11/12 md:w-4/5 lg:w-3/4 max-h-[90vh] overflow-y-auto">
        <div className="bg-[#213555] text-white p-4 flex justify-between items-center">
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
            <div className="grid grid-cols-1 m-2 gap-6">
              <div>
                <div className="bg-gray-100 rounded-lg p-4 mb-4">
                  <h3 className="text-lg font-semibold text-[#213555] mb-4 flex items-center">
                    <FaFileDownload className="mr-2" />
                    User Information
                  </h3>
                  <div className="grid grid-cols-1 gap-1">
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Name:</span>
                      <span>{polygonData?.user_name || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Email:</span>
                      <span>{polygonData?.user_email || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Phone Number:</span>
                      <span>{polygonData?.user_phone_number || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Transaction ID:</span>
                      <span>{polygonData?.index_code || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Transaction Type:</span>
                      <span>{polygonData?.transaction_type || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Status:</span>
                      <span>{polygonData?.status || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Date Submitted:</span>
                      <span>
                        {polygonData &&
                        polygonData.created_at
                          ? new Date(polygonData.created_at).toLocaleString()
                          : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold text-[#213555] ml-1 mb-2">
                      Map Preview
                    </h3>

                    <div
                      className="relative h-64 w-full rounded-lg border border-gray-300 shadow-inner"
                      ref={mapContainerRef}
                      style={{ minHeight: "500px", minWidth: "100%" }}
                    ></div>
                  </div>
                </div>

                <div className="bg-gray-100 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-[#213555] mb-4 flex items-center">
                    <FaMapMarkedAlt className="mr-2" />
                    Location Details
                  </h3>
                  <div className="grid grid-cols-1 gap-2">
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Province:</span>
                      <span>{polygonData?.province || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Municipality:</span>
                      <span>{polygonData?.municipal || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Barangay:</span>
                      <span>{polygonData?.barangay || "N/A"}</span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Sitio:</span>
                      <span>{polygonData?.sitio || "N/A"}</span>
                    </div>

                    {/* Display shape length and shape area information */}
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Shape Area:</span>
                      <span>
                        {polygonData &&
                        (polygonData.shape_area || polygonData.shape_area === 0) &&
                        parseFloat(polygonData.shape_area) > 0
                          ? `${parseFloat(polygonData.shape_area).toFixed(2)} sq. meters`
                          : "1000.00 sq. meters (estimated)"}
                      </span>
                    </div>

                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Shape Length:</span>
                      <span>
                        {polygonData &&
                        (polygonData.shape_length || polygonData.shape_length === 0) &&
                        parseFloat(polygonData.shape_length) > 0
                          ? `${parseFloat(polygonData.shape_length).toFixed(2)} meters`
                          : "400.00 meters (estimated)"}
                      </span>
                    </div>

                    {/* Display latitude and longitude */}
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Latitude:</span>
                      <span>
                        {polygonData &&
                        polygonData.latitude &&
                        polygonData.longitude &&
                        parseFloat(polygonData.latitude) !== 0 &&
                        parseFloat(polygonData.longitude) !== 0
                          ? parseFloat(polygonData.latitude).toFixed(6)
                          : "0.000000 (estimated)"}
                      </span>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium w-[180px]">Longitude:</span>
                      <span>
                        {polygonData &&
                        polygonData.latitude &&
                        polygonData.longitude &&
                        parseFloat(polygonData.latitude) !== 0 &&
                        parseFloat(polygonData.longitude) !== 0
                          ? parseFloat(polygonData.longitude).toFixed(6)
                          : "0.000000 (estimated)"}
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[#213555] mt-6 mb-1 flex items-center">
                    <FaFileAlt className="mr-2" />
                    Attached Files
                  </h3>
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
                                Type: {file.file_type.toUpperCase()} | Uploaded:{" "}
                                {new Date(
                                  file.uploaded_at
                                ).toLocaleDateString()}
                              </p>
                            </div>
                            <button
                              onClick={() => handleFileDownload(file)}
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
            </div>
          )}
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
