import React, { useState, useEffect, useRef } from "react";
import {
  FaFileDownload,
  FaMapMarkedAlt,
  FaFileAlt,
  FaTimesCircle,
  FaDownload,
  FaEdit,
  FaSave,
  FaTimes,
  FaUpload,
  FaTrash,
  FaUser,
  FaCheckCircle,
  FaHourglassHalf,
} from "react-icons/fa";
import api from "../api";
import { ACCESS_TOKEN, API_URL } from "../constants";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { toast } from "react-hot-toast";

const UserShapefileDetailPopupHeader = ({
  handleClose,
  handleEditClick,
  handleDeleteClick,
  isEditMode,
  handleSaveEdit,
  handleCancelEdit,
  loading,
  status,
}) => {
  return (
    <div className="bg-[#213555] text-white p-4 flex justify-between items-center sticky top-0 z-50">
      <h2 className="text-xl font-semibold">Details</h2>
      <div className="flex justify-end gap-4">
        {isEditMode ? (
          <div className="flex space-x-2">
            <button
              onClick={handleSaveEdit}
              disabled={loading}
              className={`flex items-center px-3 py-1.5 rounded-lg bg-white border border-gray-300 ${
                loading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "text-green-600 hover:text-green-800"
              }`}
            >
              {loading ? (
                <>
                  <div className="animate-spin h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full"></div>
                  Saving...
                </>
              ) : (
                <>
                  <FaSave className="mr-1" /> Save
                </>
              )}
            </button>
            <button
              onClick={handleCancelEdit}
              disabled={loading}
              className={`flex items-center px-3 py-1.5 rounded-lg bg-white border border-gray-300 ${
                loading
                  ? "text-gray-400 cursor-not-allowed"
                  : "text-red-600 hover:text-red-800"
              }`}
            >
              <FaTimes className="mr-1" /> Cancel
            </button>
          </div>
        ) : (
          status === "pending" && (
            <div className="flex space-x-2">
              <button
                onClick={handleEditClick}
                className="flex items-center px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-green-600 hover:text-green-800"
              >
                <FaEdit className="mr-1" /> Edit Details
              </button>
              <button
                onClick={handleDeleteClick}
                className="flex items-center px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-red-600 hover:text-red-800"
              >
                <FaTrash className="mr-1" /> Delete
              </button>
            </div>
          )
        )}
        <button onClick={handleClose} className="text-white hover:text-red-300">
          <FaTimesCircle size={20} />
        </button>
      </div>
    </div>
  );
};

const UserShapefileDetailPopup = ({ isOpen, onClose, requestFormId }) => {
  // State for loading and error handling
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [polygonData, setPolygonData] = useState(null);
  const [files, setFiles] = useState([]);
  const [mapReady, setMapReady] = useState(false);
  const [componentMounted, setComponentMounted] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [activeTab, setActiveTab] = useState("map");
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedData, setEditedData] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [status, setStatus] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const fileInputRef = useRef(null);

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
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Function to reset state when popup is closed
  const resetState = () => {
    setPolygonData(null);
    setError(null);
    setLoading(true);
    setActiveTab("map");

    // Clear map if it exists
    if (mapRef.current) {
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

  // Fetch data when popup opens
  useEffect(() => {
    if (isOpen && requestFormId) {
      fetchPolygonData();
      fetchRequestFormStatus();
      fetchFiles();
    } else {
      // Reset state when popup is closed
      setPolygonData(null);
      setFiles([]);
      setLoading(false);
      setError(null);
      setStatus(null);
    }
  }, [isOpen, requestFormId]);

  const fetchPolygonData = async () => {
    try {
      setLoading(true);
      const response = await api.get(
        `/api/request-forms/${requestFormId}/polygons/`,
        {
          headers: {
            Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        }
      );
      setPolygonData(response.data);
    } catch (error) {
      setError("Failed to fetch polygon data");
    } finally {
      setLoading(false);
    }
  };

  const fetchRequestFormStatus = async () => {
    try {
      const response = await api.get(`/api/request-forms/${requestFormId}/`, {
        headers: {
          Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
        },
      });
      setStatus(response.data.status);
    } catch (error) {}
  };

  // Function to fetch files associated with the request form
  const fetchFiles = async () => {
    try {
      const response = await api.get(
        `/api/request-forms/${requestFormId}/files/`,
        {
          headers: {
            Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
          },
        }
      );

      if (response.data && response.data.length > 0) {
        setFiles(response.data);
      } else {
        setFiles([]);
      }
    } catch (error) {}
  };

  // Initialize map when popup is open and container is ready
  useEffect(() => {
    if (
      !isOpen ||
      !isMountedRef.current ||
      !componentMounted ||
      !mapContainerRef.current
    ) {
      return;
    }

    if (!polygonData) {
      return;
    }

    // Create map instance with disabled zoom
    const map = L.map(mapContainerRef.current, {
      scrollWheelZoom: false,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
    }).setView([14.5995, 120.9842], 13);
    mapRef.current = map;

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

    // Add tile layer
    L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
      attribution: "Google Maps",
    }).addTo(map);

    // Create layer for drawn items
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);

    // Add GeoJSON data to map if available
    if (
      polygonData &&
      polygonData.features &&
      polygonData.features.length > 0
    ) {
      try {
        const geoJsonLayer = L.geoJSON(polygonData, {
          style: {
            color: "#E52020",
            weight: 3,
            opacity: 0.7,
            fillOpacity: 0.3,
          },
          onEachFeature: (feature, layer) => {
            // Find the index of this feature in the features array
            const featureIndex = polygonData.features.findIndex(
              (f) =>
                JSON.stringify(f.geometry) === JSON.stringify(feature.geometry)
            );

            // Add tooltip with polygon number
            if (featureIndex !== -1) {
              layer.bindTooltip(`Polygon ${featureIndex + 1}`, {
                permanent: false,
                direction: "center",
                className: "polygon-tooltip",
              });
            }

            // Add click event to highlight the polygon
            layer.on({
              mouseover: (e) => {
                const layer = e.target;
                layer.setStyle({
                  weight: 5,
                  color: "#4F709C",
                  fillOpacity: 0.5,
                });
                layer.bringToFront();
              },
              mouseout: (e) => {
                geoJsonLayer.resetStyle(e.target);
              },
              click: (e) => {
                map.fitBounds(e.target.getBounds());
              },
            });
          },
        }).addTo(map);

        // Fit map to bounds of the GeoJSON layer
        map.fitBounds(geoJsonLayer.getBounds());
      } catch (error) {}
    } else {
      // If no polygon data, center map on default location
      map.setView([14.5995, 120.9842], 13);
    }

    // Set map as ready
    setMapReady(true);

    // Cleanup function
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [isOpen, componentMounted, polygonData]);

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

  const handleEditClick = () => {
    setEditedData({
      proponent: polygonData?.features[0]?.properties?.proponent || "",
      barangay: polygonData?.features[0]?.properties?.barangay || "",
      sitio: polygonData?.features[0]?.properties?.sitio || "",
    });
    setIsEditMode(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file && file.type === "application/pdf") {
      setSelectedFile(file);
    } else {
      toast.error("Please select a PDF file");
      e.target.value = null;
    }
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setEditedData(null);
  };

  const handleSaveEdit = async () => {
    try {
      setLoading(true);

      // First, update the request form details
      await api.put(`/api/request-forms/${requestFormId}/`, editedData, {
        headers: {
          Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
        },
      });

      // Then, if there's a file, upload it separately
      if (selectedFile) {
        const fileFormData = new FormData();
        fileFormData.append("file", selectedFile);

        await api.post(
          `/api/request-forms/${requestFormId}/upload/`,
          fileFormData,
          {
            headers: {
              Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
              "Content-Type": "multipart/form-data",
            },
          }
        );
      }

      toast.success("Request form updated successfully");

      // Reset states
      setIsEditMode(false);
      setSelectedFile(null);
      setEditedData(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = null;
      }

      // Refresh data
      await Promise.all([fetchPolygonData(), fetchFiles()]);

      // Close the popup after successful update
      onClose();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update request form. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditedData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleDeleteClick = async () => {
    if (
      !window.confirm(
        "Are you sure you want to delete this request? This action cannot be undone."
      )
    ) {
      return;
    }

    setDeleteLoading(true);
    try {
      const response = await api.delete(
        `/api/request-forms/${requestFormId}/`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      );

      if (response.status === 204) {
        toast.success("Request deleted successfully");
        onClose();
        // Optionally trigger a refresh of the parent component
        if (window.location.pathname === "/user/homepage") {
          window.location.reload();
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete request");
    } finally {
      setDeleteLoading(false);
    }
  };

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
            <UserShapefileDetailPopupHeader
              handleClose={handleClose}
              handleEditClick={handleEditClick}
              handleDeleteClick={handleDeleteClick}
              isEditMode={isEditMode}
              handleSaveEdit={handleSaveEdit}
              handleCancelEdit={handleCancelEdit}
              loading={loading}
              status={status}
            />
            <div className="p-4">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#213555] mb-4"></div>
                  <p className="text-lg text-[#213555]">
                    Loading request form data...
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
                  {polygonData?.features?.[0]?.properties?.status ===
                    "rejected" && (
                    <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded shadow flex items-center">
                      <FaTimesCircle className="mr-3 text-red-500" size={22} />
                      <div>
                        <span className="font-bold">Note:</span> This request
                        was <span className="font-bold">rejected</span>. Once
                        rejected, you can't edit this request. Please submit new
                        request form.
                        <br />
                        <span>
                          <span className="font-bold">
                            Reason:{" "}
                            {polygonData.features[0].properties
                              .rejection_message || "No reason provided"}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}
                  {polygonData?.features?.[0]?.properties?.status ===
                    "approved" && (
                    <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 rounded shadow flex items-center">
                      <FaCheckCircle
                        className="mr-3 text-green-500"
                        size={22}
                      />
                      <div>
                        <span className="font-bold">Note:</span> This request
                        has been <span className="font-bold">approved</span>.
                        You can download the file after paying the required
                        amount and proceed with your mining activities in
                        accordance with the approved area.
                        <br />
                        <span className="text-sm mt-1 block">
                          Please ensure compliance with all mining regulations
                          and environmental guidelines.
                        </span>
                      </div>
                    </div>
                  )}
                  {polygonData?.features?.[0]?.properties?.status ===
                    "pending" && (
                    <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded shadow flex items-center">
                      <FaHourglassHalf
                        className="mr-3 text-yellow-500"
                        size={22}
                      />
                      <div>
                        <span className="font-bold">Note:</span> This request is
                        currently <span className="font-bold">pending</span>.
                        <br />
                        <span className="text-sm mt-1 block">
                          Please wait for a response. You will be notified
                          through email once a decision has been made. You can
                          edit or delete your request while it's pending.
                        </span>
                      </div>
                    </div>
                  )}
                  {polygonData?.features?.[0]?.properties?.status ===
                    "on_review" && (
                    <div className="bg-blue-100 border-l-4 border-blue-500 text-blue-700 p-4 rounded shadow flex items-center">
                      <FaHourglassHalf
                        className="mr-3 text-blue-500"
                        size={22}
                      />
                      <div>
                        <span className="font-bold">Note:</span> This request is
                        currently{" "}
                        <span className="font-bold">under review</span>.<br />
                        <span className="text-sm mt-1 block">
                          Our team is reviewing your submission. You will be
                          notified through email once a decision has been made.
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="bg-gray-100 rounded-lg p-4">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-lg font-semibold text-[#213555] flex items-center">
                        <FaUser className="mr-2" />
                        User Information
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      <div className="flex items-center">
                        <span className="font-medium min-w-[180px]">Name:</span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? `${polygonData.features[0].properties.request_form_user_first_name || ''} ${polygonData.features[0].properties.request_form_user_last_name || ''}`.trim() || "N/A"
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
                            ? polygonData.features[0].properties.request_form_user_email || "N/A"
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
                            ? polygonData.features[0].properties.request_form_user_phone_number || "N/A"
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
                        <span className="font-medium w-[180px]">Type:</span>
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
                        <span className="font-medium w-[180px]">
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
                          Status:
                        </span>
                        <span>
                          {polygonData?.features &&
                          polygonData.features.length > 0
                            ? polygonData.features[0].properties.status
                            : "N/A"}
                        </span>
                      </div>
                      {/* {polygonData?.features &&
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
                          )} */}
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
                    <div className="grid grid-cols-1 gap-2">
                      {/* Read-only fields */}
                      <div className="flex items-center">
                        <span className="font-medium w-[180px]">Province:</span>
                        <span>
                          {polygonData?.features?.[0]?.properties?.province ||
                            "N/A"}
                        </span>
                      </div>

                      <div className="flex items-center">
                        <span className="font-medium w-[180px]">
                          Municipality:
                        </span>
                        <span>
                          {polygonData?.features?.[0]?.properties?.municipal ||
                            "N/A"}
                        </span>
                      </div>

                      {/* Editable fields */}
                      <div className="flex items-center">
                        <span className="font-medium w-[180px]">Barangay:</span>
                        {isEditMode ? (
                          <input
                            type="text"
                            name="barangay"
                            value={editedData.barangay}
                            onChange={handleInputChange}
                            className="border rounded px-2 py-1 w-64"
                          />
                        ) : (
                          <span>
                            {polygonData?.features?.[0]?.properties?.barangay ||
                              "N/A"}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center mb-1">
                        <span className="font-medium w-[180px]">Sitio:</span>
                        {isEditMode ? (
                          <input
                            type="text"
                            name="sitio"
                            value={editedData.sitio}
                            onChange={handleInputChange}
                            className="border rounded px-2 py-1 w-64"
                          />
                        ) : (
                          <span>
                            {polygonData?.features?.[0]?.properties?.sitio ||
                              "N/A"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Polygon Information Section */}
                  <div className="bg-gray-100 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-[#213555] mb-4 flex items-center">
                      <FaMapMarkedAlt className="mr-2" />
                      Shape Information
                    </h3>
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
                              {feature.geometry?.type || "Polygon"} {index + 1}
                            </h4>
                            <div className="space-y-2">
                              <div className="flex items-center">
                                <span className="font-medium min-w-[100px]">Area:</span>
                                <span>
                                  {feature.properties.shape_area
                                    ? `${parseFloat(feature.properties.shape_area).toFixed(2)} sq. meters`
                                    : feature.geometry?.type === "Point" ? "N/A" : "Not available"}
                                </span>
                              </div>
                              <div className="flex items-center">
                                <span className="font-medium min-w-[100px]">
                                  Length:
                                </span>
                                <span>
                                  {feature.properties.shape_length
                                    ? `${parseFloat(feature.properties.shape_length).toFixed(2)} meters`
                                    : feature.geometry?.type === "Point" ? "N/A" : "Not available"}
                                </span>
                              </div>
                              <div className="flex items-center">
                                <span className="font-medium min-w-[100px]">
                                  Lat:
                                </span>
                                <span>
                                  {(() => {
                                    // Handle different geometry types
                                    if (feature.geometry?.type === "Point") {
                                      return feature.geometry.coordinates?.[1]
                                        ? parseFloat(feature.geometry.coordinates[1]).toFixed(6)
                                        : "Not available";
                                    } else if (feature.geometry?.type === "LineString") {
                                      return feature.geometry.coordinates?.[0]?.[1]
                                        ? parseFloat(feature.geometry.coordinates[0][1]).toFixed(6)
                                        : "Not available";
                                    } else {
                                      // Polygon or other geometry
                                      return feature.geometry?.coordinates?.[0]?.[0]?.[1]
                                        ? parseFloat(feature.geometry.coordinates[0][0][1]).toFixed(6)
                                        : "Not available";
                                    }
                                  })()}
                                </span>
                              </div>
                              <div className="flex items-center">
                                <span className="font-medium min-w-[100px]">
                                  Long:
                                </span>
                                <span>
                                  {(() => {
                                    // Handle different geometry types
                                    if (feature.geometry?.type === "Point") {
                                      return feature.geometry.coordinates?.[0]
                                        ? parseFloat(feature.geometry.coordinates[0]).toFixed(6)
                                        : "Not available";
                                    } else if (feature.geometry?.type === "LineString") {
                                      return feature.geometry.coordinates?.[0]?.[0]
                                        ? parseFloat(feature.geometry.coordinates[0][0]).toFixed(6)
                                        : "Not available";
                                    } else {
                                      // Polygon or other geometry
                                      return feature.geometry?.coordinates?.[0]?.[0]?.[0]
                                        ? parseFloat(feature.geometry.coordinates[0][0][0]).toFixed(6)
                                        : "Not available";
                                    }
                                  })()}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2">
                      <h3 className="text-lg font-semibold text-[#213555] ml-1 mb-2">
                        Map Preview
                      </h3>

                      <div
                        className="relative h-64 w-full rounded-lg border border-gray-300 shadow-inner"
                        ref={mapContainerRef}
                        style={{
                          minHeight: "500px",
                          minWidth: "100%",
                          position: "relative",
                          zIndex: 10,
                        }}
                      >
                        {!mapReady && (
                          <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-70 z-20">
                            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#213555] z-30"></div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-[#213555] mb-1 flex items-center">
                      <FaFileAlt className="mr-2" />
                      Attached Files
                    </h3>

                    {/* Add file upload section in edit mode */}
                    {isEditMode && (
                      <div className="mt-4 mb-8 pt-4 border-t border-gray-200">
                        <div className="flex flex-col items-center justify-center w-full">
                          <span className="font-medium mb-3 text-center">
                            Upload PDF:
                          </span>
                          <div className="max-w-md w-full text-center">
                            <input
                              type="file"
                              ref={fileInputRef}
                              onChange={handleFileChange}
                              accept=".pdf"
                              className="hidden"
                              id="pdf-upload"
                              disabled={loading}
                            />
                            <label
                              htmlFor="pdf-upload"
                              className={`inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium ${
                                loading
                                  ? "bg-gray-100 text-gray-500 cursor-not-allowed"
                                  : "text-gray-700 bg-white hover:bg-gray-50 cursor-pointer"
                              } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#213555] mx-auto`}
                            >
                              <FaUpload className="mr-2" />
                              Choose PDF File
                            </label>
                            {selectedFile && (
                              <div className="mt-2 mx-auto max-w-md">
                                <div className="flex items-center text-sm text-gray-600 justify-center">
                                  <FaFileAlt className="mr-2" />
                                  <span className="truncate">
                                    {selectedFile.name}
                                  </span>
                                  <button
                                    onClick={() => {
                                      setSelectedFile(null);
                                      if (fileInputRef.current) {
                                        fileInputRef.current.value = null;
                                      }
                                    }}
                                    disabled={loading}
                                    className={`ml-2 text-red-500 hover:text-red-700 ${
                                      loading
                                        ? "cursor-not-allowed opacity-50"
                                        : ""
                                    }`}
                                  >
                                    <FaTimes />
                                  </button>
                                </div>
                                <p className="mt-1 text-xs text-gray-500 text-center">
                                  File size:{" "}
                                  {(selectedFile.size / 1024 / 1024).toFixed(2)}{" "}
                                  MB
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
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
                                  {file.file_type?.toUpperCase() || "Unknown"} |{" "}
                                  Uploaded:{" "}
                                  {file.uploaded_at
                                    ? new Date(
                                        file.uploaded_at
                                      ).toLocaleDateString()
                                    : "Unknown date"}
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
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserShapefileDetailPopup;
