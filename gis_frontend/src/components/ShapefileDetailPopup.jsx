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
  const polygonLayerRef = useRef(null);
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
    if (isOpen && requestFormId && mapRef.current) {
      setLoading(true);
      setError(null);
      setMapReady(false);
      
      // Fetch polygon data for this request form
      const fetchPolygonData = async () => {
        try {
          console.log(`Fetching polygon data for request form ID: ${requestFormId}`);
          
          const response = await api.get(`/api/request-forms/${requestFormId}/polygons/`);
          console.log("Polygon data response:", response.data);
          
          // Log the number of features received
          if (response.data.features) {
            console.log(`Received ${response.data.features.length} polygon features from the API`);
            // Log each feature's properties for debugging
            response.data.features.forEach((feature, index) => {
              console.log(`Feature ${index} properties:`, feature.properties);
              console.log(`Feature ${index} geometry type:`, feature.geometry?.type);
            });
          } else {
            console.log("No features found in the response data");
          }
          
          setPolygonData(response.data);
          setLoading(false);
          
          // Update the map with the polygon data
          if (mapRef.current && window.L) {
            updateMapWithPolygons(window.L, response.data);
          } else {
            console.log("Map or Leaflet not ready yet, will update when map is initialized");
          }
        } catch (error) {
          console.error("Error fetching polygon data:", error);
          setLoading(false);
          setError("Failed to load polygon data. Please try again.");
          
          // Add placeholder polygon as fallback
          if (mapRef.current && window.L) {
            addPlaceholderPolygon(window.L);
          }
        }
      };
      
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
    
    // Initialize the map with a delay to ensure container is ready
    const tryInitMap = async (attempts = 0) => {
      const maxAttempts = 5;
      
      if (attempts >= maxAttempts) {
        console.error("Failed to initialize map after maximum attempts");
        return;
      }
      
      if (mapContainerRef.current) {
        const container = mapContainerRef.current;
        const width = container.clientWidth;
        const height = container.clientHeight;
        
        console.log(`Map container dimensions: ${width}x${height}`);
        
        if (width > 0 && height > 0) {
          try {
            // Dynamically import Leaflet
            const L = await import('leaflet');
            
            // Create map instance
            const map = L.map(container, {
              center: [12.8797, 121.7740], // Default center (Philippines)
              zoom: 5,
              zoomControl: true,
              attributionControl: true,
              scrollWheelZoom: true
            });
            
            // Add Google Satellite layer
            L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
              attribution: '&copy; Google Maps',
              maxZoom: 20,
              subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
            }).addTo(map);
            
            // Store map reference
            mapRef.current = map;
            
            // Force a resize event after a short delay
            setTimeout(() => {
              if (map && isMountedRef.current) {
                map.invalidateSize({ animate: true });
                console.log("Leaflet map resize triggered");
                
                setMapReady(true);
                console.log("Leaflet Map initialized successfully with Google Satellite");
                
                // If we already have polygon data, update the map immediately
                if (polygonData && polygonData.features) {
                  console.log("Polygon data already available, updating map immediately");
                  updateMapWithPolygons(L, polygonData);
                }
              }
            }, 200);
          } catch (error) {
            console.error(`Attempt ${attempts} failed:`, error);
            if (attempts < maxAttempts) {
              setTimeout(() => tryInitMap(attempts + 1), 300);
            }
          }
        } else {
          console.log(`Attempt ${attempts}: Container has no dimensions, retrying...`);
          setTimeout(() => tryInitMap(attempts + 1), 300);
        }
      } else {
        console.log(`Attempt ${attempts}: No container ref, retrying...`);
        setTimeout(() => tryInitMap(attempts + 1), 300);
      }
    };

    // Start trying to initialize the map
    setTimeout(() => tryInitMap(0), 300);
    
  }, [isOpen, polygonData]);

  // Update map with polygon data when both are ready
  useEffect(() => {
    if (mapReady && polygonData && !loading && !hasInitialized) {
      try {
        import('leaflet').then(L => {
          if (!isMountedRef.current || !mapRef.current) return;
          
          if (polygonData.features) {
            updateMapWithPolygons(L, polygonData);
          } else if (polygonData.geometry) {
            updateMapWithPolygon(L, polygonData);
          } else if (polygonData.latitude && polygonData.longitude) {
            addPlaceholderPolygon(L, polygonData.latitude, polygonData.longitude);
          } else {
            addPlaceholderPolygon(L);
          }
          
          setHasInitialized(true);
        }).catch(error => {
          console.error("Error loading Leaflet for polygon:", error);
        });
      } catch (error) {
        console.error("Error updating map with polygon data:", error);
      }
    }
  }, [mapReady, polygonData, loading, hasInitialized]);

  const updateMapWithPolygons = (L, data) => {
    if (!mapRef.current) {
      console.error("Map reference is not available");
      return;
    }
    
    try {
      console.log("Updating map with polygon data:", data);
      
      // Clear existing polygon layers
      if (polygonLayerRef.current) {
        polygonLayerRef.current.clearLayers();
      } else {
        polygonLayerRef.current = L.layerGroup().addTo(mapRef.current);
      }
      
      // Check if we have valid GeoJSON data
      if (!data || !data.features || data.features.length === 0) {
        console.log("No polygon features found in data");
        addPlaceholderPolygon(L);
        return;
      }
      
      // Add each polygon to the map
      const bounds = L.latLngBounds();
      let featuresAdded = 0;
      
      data.features.forEach((feature, index) => {
        if (!feature.geometry) {
          console.log(`Feature ${index} has no geometry`);
          return;
        }
        
        try {
          console.log(`Adding feature ${index} to map:`, feature);
          
          const geoJsonLayer = L.geoJSON(feature, {
            style: {
              fillColor: "#3388ff",
              weight: 2,
              opacity: 1,
              color: "#3388ff",
              fillOpacity: 0.2
            },
            onEachFeature: (feature, layer) => {
              // Add popup with properties
              if (feature.properties) {
                const popupContent = Object.entries(feature.properties)
                  .map(([key, value]) => `<strong>${key}:</strong> ${value}`)
                  .join("<br>");
                layer.bindPopup(popupContent);
              }
              
              // Extend bounds to include this feature
              if (layer.getBounds) {
                bounds.extend(layer.getBounds());
              }
            }
          });
          
          // Add the layer to our layer group
          geoJsonLayer.addTo(polygonLayerRef.current);
          featuresAdded++;
          
        } catch (featureError) {
          console.error(`Error adding feature ${index} to map:`, featureError);
        }
      });
      
      console.log(`Added ${featuresAdded} polygon features to the map`);
      
      // Fit map to bounds if we have any features
      if (featuresAdded > 0 && !bounds.isEmpty()) {
        console.log("Fitting map to bounds:", bounds);
        mapRef.current.fitBounds(bounds, { padding: [50, 50] });
      } else {
        console.log("No valid features with bounds found, using placeholder");
        addPlaceholderPolygon(L);
      }
      
      setMapReady(true);
      
    } catch (error) {
      console.error("Error updating map with polygons:", error);
      addPlaceholderPolygon(L);
    }
  };

  const updateMapWithPolygon = (L, data) => {
    if (!mapRef.current || !isMountedRef.current) return;

    try {
      const map = mapRef.current;
      
      // Make sure L is defined
      if (!L && window.L) {
        L = window.L;
      }
      
      if (!L) {
        console.error("Leaflet (L) is not defined");
        return;
      }
      
      // Remove previous polygon if it exists
      if (polygonLayerRef.current) {
        map.removeLayer(polygonLayerRef.current);
        polygonLayerRef.current = null;
      }
      
      console.log("Processing geometry:", data.geometry);
      
      // Create polygon from GeoJSON
      if (data.geometry.type === "Polygon") {
        console.log("Creating polygon from GeoJSON data");
        
        try {
          // GeoJSON coordinates are already in the correct format for Leaflet
          const polygon = L.polygon(data.geometry.coordinates[0].map(coord => [coord[1], coord[0]]), {
            color: '#E52020',
            weight: 4,
            opacity: 1.0,
            fillColor: '#FB4141',
            fillOpacity: 0.6
          }).addTo(map);
          
          polygonLayerRef.current = polygon;
          
          // Fit bounds to the polygon with padding
          const bounds = polygon.getBounds();
          console.log("Polygon bounds:", bounds);
          map.fitBounds(bounds, { padding: [50, 50] });
          
          // Force map to update
          setTimeout(() => {
            map.invalidateSize();
            map.fitBounds(bounds, { padding: [50, 50] });
          }, 100);
          
          console.log("Polygon added to map and bounds set");
        } catch (error) {
          console.error("Error creating polygon:", error);
          addPlaceholderPolygon(L, data.latitude, data.longitude);
        }
      } else {
        console.log("Unsupported geometry type:", data.geometry.type);
        addPlaceholderPolygon(L, data.latitude, data.longitude);
      }
    } catch (error) {
      console.error("Error updating map with polygon:", error);
      try {
        addPlaceholderPolygon(L);
      } catch (e) {
        console.error("Error adding placeholder polygon:", e);
      }
    }
  };

  const addPlaceholderPolygon = (L, lat = 12.8797, lng = 121.774) => {
    if (!mapRef.current || !isMountedRef.current) return;

    try {
      const map = mapRef.current;
      
      // Make sure L is defined
      if (!L && window.L) {
        L = window.L;
      }
      
      if (!L) {
        console.error("Leaflet (L) is not defined");
        return;
      }
      
      // Convert string coordinates to numbers if needed
      lat = parseFloat(lat);
      lng = parseFloat(lng);
      
      // Use default coordinates if parsing failed
      if (isNaN(lat) || isNaN(lng)) {
        console.log("Invalid coordinates, using default Philippines coordinates");
        lat = 12.8797;
        lng = 121.7740;
      }
      
      // Remove previous polygon if it exists
      if (polygonLayerRef.current) {
        map.removeLayer(polygonLayerRef.current);
        polygonLayerRef.current = null;
      }
      
      // Create a marker at the specified location
      console.log(`Creating placeholder marker at [${lat}, ${lng}]`);
      const marker = L.marker([lat, lng], {
        icon: L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color: #E52020; width: 15px; height: 15px; border-radius: 50%; border: 2px solid white;"></div>`,
          iconSize: [15, 15],
          iconAnchor: [7, 7]
        })
      }).addTo(map);
      
      // Add a circle around the marker for better visibility
      const circle = L.circle([lat, lng], {
        color: '#E52020',
        fillColor: '#FB4141',
        fillOpacity: 0.4,
        radius: 5000 // 5km radius
      }).addTo(map);
      
      // Group the marker and circle
      const group = L.layerGroup([marker, circle]);
      polygonLayerRef.current = group;
      
      // Set the view to the marker location
      map.setView([lat, lng], 10);
      console.log("Placeholder marker added to map");
      
      // Force map to update
      setTimeout(() => {
        if (mapRef.current && isMountedRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 100);
    } catch (error) {
      console.error("Error adding placeholder polygon:", error);
    }
  };

  // Handle closing the popup
  const handleClose = () => {
    // Clean up before closing
    if (mapRef.current) {
      if (polygonLayerRef.current) {
        mapRef.current.removeLayer(polygonLayerRef.current);
        polygonLayerRef.current = null;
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
                              onClick={() => {
                                const token = localStorage.getItem(ACCESS_TOKEN);
                                console.log("Token from localStorage:", token);
                                
                                // Method 1: Direct download with token in URL
                                try {
                                  const downloadUrl = `${API_URL}/request-forms/files/${file.id}/download/`;
                                  
                                  // Create a direct download link with the token in the URL
                                  const downloadLink = document.createElement('a');
                                  downloadLink.href = `${downloadUrl}?token=${encodeURIComponent(token)}`;
                                  downloadLink.target = '_blank';
                                  downloadLink.download = file.file_name || `file_${file.id}.${file.file_type}`;
                                  
                                  // Add to document, click and cleanup
                                  document.body.appendChild(downloadLink);
                                  downloadLink.click();
                                  
                                  // Clean up
                                  setTimeout(() => {
                                    document.body.removeChild(downloadLink);
                                  }, 1000);
                                } catch (error) {
                                  console.error("Error downloading file with direct link:", error);
                                  
                                  // Fallback: Use API with Blob response
                                  api.get(`/api/request-forms/files/${file.id}/download/`, {
                                    headers: {
                                      Authorization: `JWT ${token}`,
                                    },
                                    responseType: 'blob'
                                  })
                                  .then(response => {
                                    // Create a blob URL for the file
                                    const blob = new Blob([response.data]);
                                    const url = window.URL.createObjectURL(blob);
                                    
                                    // Create a download link
                                    const link = document.createElement('a');
                                    link.href = url;
                                    link.download = file.file_name || `file_${file.id}.${file.file_type}`;
                                    
                                    // Add to document, click and cleanup
                                    document.body.appendChild(link);
                                    link.click();
                                    
                                    // Clean up
                                    setTimeout(() => {
                                      window.URL.revokeObjectURL(url);
                                      document.body.removeChild(link);
                                    }, 1000);
                                  })
                                  .catch(error => {
                                    console.error("Error downloading file with API:", error);
                                    alert("Failed to download file. Please try again.");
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
