import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_URL, ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import api from "../../api";
import { IoLogOut, IoChevronDown, IoChevronUp, IoMenu } from "react-icons/io5";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { FaTimes } from "react-icons/fa";
import UserRequestFormsList from "../../components/UserRequestFormsList";
import {
  provinces,
  getMunicipalitiesForProvince,
} from "../../data/philippineLocations";
import { FaUpload, FaFileAlt } from "react-icons/fa";

export default function UserDashboard() {
  const [showMapTemplatesConfirm, setShowMapTemplatesConfirm] = useState(false);
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userData, setUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [polygonReady, setPolygonReady] = useState(false);
  const [polygonSubmitted, setPolygonSubmitted] = useState(false);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestForms, setRequestForms] = useState([]);
  const [requestFormsLoading, setRequestFormsLoading] = useState(false);
  const [sitio, setSitio] = useState("");
  const [barangay, setBarangay] = useState("");
  const [province, setProvince] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [availableMunicipalities, setAvailableMunicipalities] = useState([]);
  const [locationRemark, setLocationRemark] = useState("");
  const [otherRemarks, setOtherRemarks] = useState(""); // Add state for other remarks
  const [fileUpload, setFileUpload] = useState([]);
  const [showFileOrPolygonError, setShowFileOrPolygonError] = useState(false);
  // Helper to check if file upload is empty
  const isFileUploadEmpty = fileUpload.length === 0;
  const [fileError, setFileError] = useState("");
  const MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50MB in bytes
  const [proponent, setProponent] = useState("");
  const [type, setType] = useState("");
  const [usingDrawnPolygon, setUsingDrawnPolygon] = useState(false);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [success, setSuccess] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [submissions, setSubmissions] = useState([]);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: "", message: "" });
  const [drawnPolygons, setDrawnPolygons] = useState([]);
  const [showPolygonStatus, setShowPolygonStatus] = useState(false);
  const [polygonStatus, setPolygonStatus] = useState({
    isComplete: false,
    polygonCount: 0,
    hasGeoFile: false,
    polygons: 0,
    lines: 0,
    points: 0,
  });
  const [polygonGeometry, setPolygonGeometry] = useState("");
  const [shapeArea, setShapeArea] = useState("");
  const [shapeLength, setShapeLength] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Function to check polygon status
  const checkPolygonStatus = () => {
    console.log("Checking polygon status...");

    // Check if polygon is ready in localStorage
    const polygonReady = localStorage.getItem("polygon_ready") === "true";
    console.log("polygon_ready:", polygonReady);

    // Check for drawn polygons in the new format
    let drawnPolygons = [];
    const drawnPolygonsStr = localStorage.getItem("drawn_polygons");

    if (drawnPolygonsStr) {
      try {
        drawnPolygons = JSON.parse(drawnPolygonsStr);
        console.log(
          `Found ${drawnPolygons.length} drawn polygons in localStorage`
        );
        setDrawnPolygons(drawnPolygons);
      } catch (e) {
        console.error("Error parsing drawn polygons from localStorage:", e);
        setDrawnPolygons([]);
      }
    } else {
      setDrawnPolygons([]);
    }

    // Check for coordinates in the old format
    const hasCoordinates = localStorage.getItem("coordinates") !== null;
    console.log("hasCoordinates:", hasCoordinates);

    // Check for latitude and longitude
    const hasLatitude = localStorage.getItem("latitude") !== null;
    const hasLongitude = localStorage.getItem("longitude") !== null;
    console.log("hasLatitude:", hasLatitude, "hasLongitude:", hasLongitude);

    // Check for geo file upload
    const geoFileUploaded =
      localStorage.getItem("geo_file_uploaded") === "true";
    console.log("geoFileUploaded:", geoFileUploaded);

    // Check for total shapes count from submission
    const totalShapes = parseInt(
      localStorage.getItem("total_shapes") || "0",
      10
    );
    const polygonCount = parseInt(
      localStorage.getItem("polygon_count") || "0",
      10
    );
    const lineCount = parseInt(localStorage.getItem("line_count") || "0", 10);
    const pointCount = parseInt(localStorage.getItem("point_count") || "0", 10);

    console.log(
      `Shape counts from localStorage: total=${totalShapes}, polygons=${polygonCount}, lines=${lineCount}, points=${pointCount}`
    );

    // Determine if polygon is complete based on all checks
    const polygonComplete =
      (polygonReady && hasCoordinates && hasLatitude && hasLongitude) ||
      drawnPolygons.length > 0 ||
      totalShapes > 0 ||
      geoFileUploaded;

    console.log("Polygon status:", {
      polygonReady,
      hasCoordinates,
      hasLatitude,
      hasLongitude,
      geoFileUploaded,
      drawnPolygonsCount: drawnPolygons.length,
      totalShapes,
      polygonComplete,
    });

    // Use the total shapes count if available, otherwise use drawn polygons count
    const totalCount =
      totalShapes > 0
        ? totalShapes
        : drawnPolygons.length || (polygonComplete ? 1 : 0);

    setPolygonStatus({
      isComplete: polygonComplete,
      polygonCount: totalCount,
      hasGeoFile: geoFileUploaded,
      polygons: polygonCount,
      lines: lineCount,
      points: pointCount,
    });

    setShowPolygonStatus(true);
    setPolygonReady(polygonComplete);
    return polygonComplete;
  };

  useEffect(() => {
    // Check polygon status on component mount
    checkPolygonStatus();

    // Get polygon data from localStorage
    const polygonGeometry = localStorage.getItem("polygon_geometry");
    const shapeArea =
      localStorage.getItem("formatted_area") ||
      localStorage.getItem("shape_area");
    const shapeLength =
      localStorage.getItem("formatted_length") ||
      localStorage.getItem("shape_length");
    const latitude = localStorage.getItem("latitude");
    const longitude = localStorage.getItem("longitude");

    // Get drawn polygons from localStorage
    const drawnPolygonsStr = localStorage.getItem("drawn_polygons");
    if (drawnPolygonsStr) {
      try {
        const parsedPolygons = JSON.parse(drawnPolygonsStr);
        console.log(
          `Loaded ${parsedPolygons.length} drawn polygons from localStorage`
        );
        setDrawnPolygons(parsedPolygons);
      } catch (e) {
        console.error("Error parsing drawn polygons from localStorage:", e);
        setDrawnPolygons([]);
      }
    }

    // Add storage event listener to update polygon status when localStorage changes
    const handleStorageChange = () => {
      console.log("Storage changed, updating polygon status");
      checkPolygonStatus();
    };

    window.addEventListener("storage", handleStorageChange);

    // Set state variables
    setPolygonGeometry(polygonGeometry || "");
    setShapeArea(shapeArea || "");
    setShapeLength(shapeLength || "");
    setLatitude(latitude || "");
    setLongitude(longitude || "");

    // Check if a geo file has been uploaded
    const geoFileUploaded =
      localStorage.getItem("geo_file_uploaded") === "true";
    if (geoFileUploaded) {
      const fileType = localStorage.getItem("uploaded_file_type");
      const fileName = localStorage.getItem("uploaded_file_name");
      console.log(`Geo file uploaded: ${fileName} (${fileType})`);
    }

    // Clean up
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  useEffect(() => {
    // Fetch user data
    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem(ACCESS_TOKEN);
        if (!token) {
          navigate("/");
          return;
        }

        const response = await axios.get(`${API_URL}/auth/users/me/`, {
          headers: {
            Authorization: `JWT ${token}`,
          },
        });

        setUserData(response.data);
        console.log("User data:", response.data);
        setIsLoading(false);
      } catch (error) {
        console.error("Error fetching user data:", error);
        setError("Failed to load user data. Please try again.");
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [navigate]);

  useEffect(() => {
    // Fetch user's submissions
    const fetchSubmissions = async () => {
      try {
        setLoadingSubmissions(true);
        const response = await api.get("/api/polygon-submissions/");
        setSubmissions(response.data);
        setLoadingSubmissions(false);
      } catch (error) {
        console.error("Error fetching submissions:", error);
        setLoadingSubmissions(false);
      }
    };

    fetchSubmissions();
  }, []);

  useEffect(() => {
    // Only clear polygon data if we're starting a new form
    if (!localStorage.getItem("request_form_id")) {
      localStorage.removeItem("polygon_ready");
      localStorage.removeItem("polygon_geometry");
      localStorage.removeItem("coordinates");
      localStorage.removeItem("shape_area");
      localStorage.removeItem("shape_length");
      localStorage.removeItem("latitude");
      localStorage.removeItem("longitude");
      localStorage.removeItem("geometry_type");
      console.log("Cleared polygon data on component mount");
    }
  }, []);

  useEffect(() => {
    // Get drawn polygons from localStorage
    const existingPolygonsStr = localStorage.getItem("drawn_polygons");
    if (existingPolygonsStr) {
      try {
        const parsedPolygons = JSON.parse(existingPolygonsStr);
        console.log(
          `Found ${parsedPolygons.length} drawn polygons in localStorage`
        );
        setDrawnPolygons(parsedPolygons);

        // If we have drawn polygons, make sure polygon_ready is set to true
        if (parsedPolygons.length > 0) {
          setPolygonReady("true");
          setPolygonStatus(
            `${parsedPolygons.length} polygon(s) ready for submission`
          );
          localStorage.setItem("polygon_ready", "true");
        }
      } catch (e) {
        console.error("Error parsing drawn polygons from localStorage:", e);
        setDrawnPolygons([]);
      }
    }
  }, []);

  useEffect(() => {
    checkPolygonStatus();

    // Set up storage event listener to detect changes in localStorage
    const handleStorageChange = (e) => {
      console.log("Storage changed:", e);

      // Check if the change is related to polygon data
      const polygonKeys = [
        "polygon_ready",
        "polygon_geometry",
        "shape_area",
        "shape_length",
        "latitude",
        "longitude",
        "drawn_polygons",
        "coordinates",
      ];

      if (polygonKeys.includes(e.key)) {
        console.log(
          `Storage change detected for ${e.key}, rechecking polygon status`
        );
        checkPolygonStatus();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Try to set up a BroadcastChannel for cross-tab communication
    let bc;
    try {
      bc = new BroadcastChannel("polygon_data_channel");
      bc.onmessage = (event) => {
        console.log("Received message from BroadcastChannel:", event.data);
        if (
          event.data.type === "polygon_ready" ||
          event.data.type === "polygon_updated"
        ) {
          console.log(
            "Polygon ready/update message received, rechecking polygon status"
          );
          checkPolygonStatus();
        }
      };
    } catch (e) {
      console.log(
        "BroadcastChannel not supported, falling back to storage event only"
      );
    }

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      if (bc) bc.close();
    };
  }, []);

  useEffect(() => {
    // Listen for polygon updates from other components
    const handlePolygonsUpdated = (event) => {
      console.log("Received polygonsUpdated event:", event.detail);
      checkPolygonStatus();
    };

    document.addEventListener("polygonsUpdated", handlePolygonsUpdated);

    return () => {
      document.removeEventListener("polygonsUpdated", handlePolygonsUpdated);
    };
  }, []);

  useEffect(() => {
    if (province) {
      setAvailableMunicipalities(getMunicipalitiesForProvince(province));
      if (!getMunicipalitiesForProvince(province).includes(municipality)) {
        setMunicipality("");
      }
    } else {
      setAvailableMunicipalities([]);
      setMunicipality("");
    }
  }, [province]);

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = () => {
    // Clear all auth-related items
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
    localStorage.removeItem("userPermissions");
    navigate("/");
  };

  const cancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const validateForm = () => {
    const errors = [];

    if (!type) {
      errors.push("Transaction type is required");
    }

    if (!province) {
      errors.push("Province is required");
    }

    if (!municipality) {
      errors.push("Municipality is required");
    }

    if (!barangay) {
      errors.push("Barangay is required");
    }

    if (!proponent) {
      errors.push("Proponent is required");
    }

    return errors;
  };

  // Handler for storage change events
  const handleStorageChange = () => {
    console.log("Storage changed, updating polygon status");
    checkPolygonStatus();
  };

  const resetForm = () => {
    setType("");
    setSitio("");
    setBarangay("");
    setMunicipality("");
    setProvince("");
    setProponent("");
    setOtherRemarks(""); // Reset other remarks
    setFileUpload([]);
    setFileError("");
    setPolygonReady(false);
    setPolygonSubmitted(false);
    setFormSubmitted(false);
    setError("");
    // Clear polygon data from localStorage
    localStorage.removeItem("polygon_ready");
    localStorage.removeItem("polygon_geometry");
    localStorage.removeItem("shape_area");
    localStorage.removeItem("shape_length");
    localStorage.removeItem("latitude");
    localStorage.removeItem("longitude");
    localStorage.removeItem("formatted_area");
    localStorage.removeItem("formatted_length");
    localStorage.removeItem("coordinates");
    localStorage.removeItem("drawn_polygons");
    localStorage.removeItem("total_shapes");
    localStorage.removeItem("polygon_count");
    localStorage.removeItem("line_count");
    localStorage.removeItem("point_count");
    localStorage.removeItem("geo_file_uploaded");
    localStorage.removeItem("polygons_submitted"); // Clear the submitted flag
    // Don't remove request_form_id when resetting polygon data
    // We want to keep it for subsequent polygon submissions

    console.log("Cleared polygon data from localStorage");
    console.log(
      "Keeping request_form_id in localStorage:",
      localStorage.getItem("request_form_id")
    );

    console.log("Cleared all polygon data from localStorage");

    // Reset state variables
    setPolygonReady(false);
    setPolygonStatus({
      isComplete: false,
      polygonCount: 0,
      hasGeoFile: false,
      polygons: 0,
      lines: 0,
      points: 0,
    });
    setPolygonGeometry("");
    setShapeArea("");
    setShapeLength("");
    setLatitude("");
    setLongitude("");
    setDrawnPolygons([]);

    console.log("Reset all polygon-related state variables");

    // Force a re-check of polygon status
    checkPolygonStatus();
  };

  useEffect(() => {
    window.addEventListener("storage", handleStorageChange);

    // Try to set up a BroadcastChannel for cross-tab communication
    let bc;
    try {
      bc = new BroadcastChannel("polygon_data_channel");
      bc.onmessage = (event) => {
        console.log("Received message from BroadcastChannel:", event.data);
        if (
          event.data.type === "polygon_ready" ||
          event.data.type === "polygon_updated"
        ) {
          console.log(
            "Polygon ready/update message received, rechecking polygon status"
          );
          checkPolygonStatus();
        }
      };
    } catch (e) {
      console.log(
        "BroadcastChannel not supported, falling back to storage event only"
      );
    }

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      if (bc) bc.close();
    };
  }, []);

  // Custom validation: require at least 1 file OR a polygon
  const handleSubmit = async (e) => {
    e.preventDefault();

    const hasFiles = fileUpload.length > 0;
    const hasPolygon =
      polygonStatus &&
      polygonStatus.isComplete &&
      polygonStatus.polygonCount > 0;
    if (!hasFiles || !hasPolygon) {
      // Show a toast notification
      toast.error(
        "Please upload at least one file AND draw a polygon to proceed."
      );
      return;
    } else {
      setShowFileOrPolygonError(false);
    }

    try {
      setIsSubmitting(true);
      setError("");

      console.log("=== FORM SUBMISSION STARTED ===");
      console.log("Form data:", {
        type,
        province,
        municipality,
        barangay,
        sitio,
        proponent,
      });

      // Check if polygon is ready
      const initialPolygonReadyStr = localStorage.getItem("polygon_ready");
      const initialPolygonReady = initialPolygonReadyStr === "true";
      console.log("Polygon ready check:", {
        initialPolygonReadyStr,
        initialPolygonReady,
      });

      // Check for drawn polygons
      const initialDrawnPolygonsStr = localStorage.getItem("drawn_polygons");
      console.log(
        "Drawn polygons in localStorage:",
        initialDrawnPolygonsStr ? "Found" : "Not found"
      );
      if (initialDrawnPolygonsStr) {
        try {
          const parsed = JSON.parse(initialDrawnPolygonsStr);
          console.log("Parsed drawn polygons:", parsed);
        } catch (e) {
          console.error("Error parsing drawn polygons:", e);
        }
      }

      // Check for other polygon data
      console.log(
        "Polygon geometry:",
        localStorage.getItem("polygon_geometry")
      );
      console.log("Shape area:", localStorage.getItem("shape_area"));
      console.log("Shape length:", localStorage.getItem("shape_length"));
      console.log("Latitude:", localStorage.getItem("latitude"));
      console.log("Longitude:", localStorage.getItem("longitude"));

      // Validate form fields
      const validationErrors = validateForm();
      if (validationErrors.length > 0) {
        setError(validationErrors.join("\n"));
        setIsSubmitting(false);
        return;
      }

      // Create form data
      const formData = new FormData();
      formData.append("transaction_type", type);
      formData.append("province", province);
      formData.append("municipal", municipality);
      formData.append("barangay", barangay);
      formData.append("sitio", sitio);
      formData.append("proponent", proponent);
      formData.append("other_remarks", otherRemarks); // Add other remarks to form data

      // Add files if any
      if (fileUpload.length > 0) {
        for (let i = 0; i < fileUpload.length; i++) {
          formData.append("files", fileUpload[i]);
        }
      }

      console.log("Submitting form data:", {
        transaction_type: type,
        province,
        municipal: municipality,
        barangay,
        sitio,
        proponent,
        files: fileUpload,
      });

      // Submit the form data to create a request form
      const response = await api.post("/api/request-forms/create/", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
        },
      });

      console.log("Request form created:", response.data);

      // Get the request form ID
      const requestFormId = response.data.id;
      console.log("Request form ID:", requestFormId);

      // Save the request form ID to localStorage for polygon submission
      localStorage.setItem("request_form_id", requestFormId);
      console.log("Saved request form ID to localStorage:", requestFormId);

      // Submit polygons if they exist
      if (polygonStatus.isComplete) {
        try {
          console.log("Submitting polygons...");

          // Get drawn polygons from localStorage
          const drawnPolygons = JSON.parse(
            localStorage.getItem("drawn_polygons") || "[]"
          );
          console.log("Found drawn polygons:", drawnPolygons);

          // Submit each polygon
          for (let item of drawnPolygons) {
            console.log("Processing shape:", item);

            // Convert coordinates to WKT format based on geometry type
            let geometryWKT;
            if (item.geometry_type === "Polygon") {
              geometryWKT = `POLYGON((${item.coordinates
                .map((coord) => `${coord[0]} ${coord[1]}`)
                .join(", ")}))`;
            } else if (item.geometry_type === "LineString") {
              geometryWKT = `LINESTRING(${item.coordinates
                .map((coord) => `${coord[0]} ${coord[1]}`)
                .join(", ")})`;
            } else if (item.geometry_type === "Point") {
              geometryWKT = `POINT(${item.coordinates[0][0]} ${item.coordinates[0][1]})`;
            }

            const polygonData = {
              geometry: geometryWKT,
              geometry_type: item.geometry_type,
              request_form_id: requestFormId,
            };

            // Add shape-specific properties
            if (item.geometry_type === "Polygon") {
              polygonData.shape_area = item.properties.area || 0;
              polygonData.shape_length = item.properties.length || 0;
              if (item.properties.centroid) {
                polygonData.latitude = item.properties.centroid[1];
                polygonData.longitude = item.properties.centroid[0];
              }
            } else if (item.geometry_type === "LineString") {
              polygonData.shape_length = item.properties.length || 0;
              if (item.coordinates && item.coordinates.length > 0) {
                polygonData.latitude = item.coordinates[0][1];
                polygonData.longitude = item.coordinates[0][0];
              }
            } else if (item.geometry_type === "Point") {
              polygonData.latitude = item.coordinates[0][1];
              polygonData.longitude = item.coordinates[0][0];
            }

            console.log("Submitting polygon data:", polygonData);

            const response = await api.post(
              `/api/request-forms/${requestFormId}/polygons/`,
              polygonData,
              {
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
                },
              }
            );

            console.log("Polygon submission successful:", response.data);
          }

          // Clear polygon data after successful submission
          localStorage.removeItem("drawn_polygons");
          localStorage.removeItem("polygon_count");
          localStorage.removeItem("line_count");
          localStorage.removeItem("point_count");

          console.log("All polygons submitted successfully");
        } catch (error) {
          console.error("Error submitting polygons:", error);
          setError(`Error submitting polygons: ${error.message}`);
        }
      }

      // Show success message
      setStatusMessage({
        type: "success",
        message: "Form submitted successfully!",
      });
      setShowStatusModal(true);

      // Reset form
      resetForm();

      // Redirect to dashboard
      setActiveTab("dashboard");
    } catch (error) {
      console.error("Error submitting form:", error);
      setError(`Error submitting form: ${error.message}`);
      setStatusMessage({
        type: "error",
        message: `Error submitting form: ${error.message}`,
      });
      setShowStatusModal(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setActiveTab("dashboard");
    setIsDropdownOpen(false);
    resetForm();
  };

  const handleResetPolygon = () => {
    try {
      console.log("Resetting polygon data...");

      // Clear all polygon-related data from localStorage
      localStorage.removeItem("polygon_ready");
      localStorage.removeItem("polygon_geometry");
      localStorage.removeItem("shape_area");
      localStorage.removeItem("shape_length");
      localStorage.removeItem("latitude");
      localStorage.removeItem("longitude");
      localStorage.removeItem("formatted_area");
      localStorage.removeItem("formatted_length");
      localStorage.removeItem("coordinates");
      localStorage.removeItem("drawn_polygons");
      localStorage.removeItem("total_shapes");
      localStorage.removeItem("polygon_count");
      localStorage.removeItem("line_count");
      localStorage.removeItem("point_count");
      localStorage.removeItem("geo_file_uploaded");
      localStorage.removeItem("request_form_id");

      console.log("Cleared all polygon data from localStorage");

      // Reset state variables
      setPolygonReady(false);
      setPolygonStatus({
        isComplete: false,
        polygonCount: 0,
        hasGeoFile: false,
        polygons: 0,
        lines: 0,
        points: 0,
      });
      setPolygonGeometry("");
      setShapeArea("");
      setShapeLength("");
      setLatitude("");
      setLongitude("");
      setDrawnPolygons([]);

      console.log("Reset all polygon-related state variables");

      // Force a re-check of polygon status
      checkPolygonStatus();

      // Trigger a storage event to notify other components
      window.dispatchEvent(new Event("storage"));
    } catch (error) {
      console.error("Error resetting polygon:", error);
    }
  };

  const handleFileChange = (e) => {
    const files = e.target.files;
    let totalSize = 0;

    // Calculate total size of all files
    for (let i = 0; i < files.length; i++) {
      totalSize += files[i].size;
    }

    // Check if total size exceeds limit
    if (totalSize > MAX_TOTAL_SIZE) {
      setFileError(
        "Total file size exceeds 50MB limit. Please reduce the size of your files."
      );
      e.target.value = null; // Clear the file input
      return;
    }

    setFileUpload(files);
    setFileError(""); // Clear any previous errors
  };

  const PolygonSubmissionStatus = () => {
    return (
      <div className="flex items-center mt-2 md:mt-0 md:ml-4">
        <div className="flex items-center">
          <div
            className={`w-4 h-4 rounded-full mr-2 ${
              polygonStatus.isComplete ? "bg-green-500" : "bg-red-500"
            }`}
          ></div>
          <span className="text-sm">
            {polygonStatus.isComplete
              ? `${polygonStatus.polygonCount} shape${
                  polygonStatus.polygonCount !== 1 ? "s" : ""
                } ready for submission`
              : "No shapes drawn yet"}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile toggle button */}
      <button
        className={`fixed top-4 left-4 z-50 p-2 rounded-lg md:hidden transition-all duration-300 ${
          isSidebarOpen
            ? "bg-white text-[#213555] shadow-lg"
            : "bg-[#213555] text-white"
        }`}
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
      >
        <IoMenu
          size={24}
          className={`transform transition-transform duration-300 ${
            isSidebarOpen ? "" : ""
          }`}
        />
      </button>
      {/* Sidebar */}
      <aside
        className={`bg-[#213555] w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] fixed md:relative h-full z-40 transition-transform duration-300 ease-in-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center">
            <img
              src="../src/assets/logofinal.png"
              alt="DENR Logo"
              className="h-[50px] w-auto"
            />
          </div>
        </div>
        <div className="w-full h-[2px] bg-white mt-2 border-b border-[#213555]"></div>
        <div className="mt-2">
          <div className="text-base font-semibold uppercase">
            <button
              onClick={() => navigate("/user/homepage")}
              className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
            >
              Homepage
            </button>
            <button
              onClick={() => navigate("/user/profile")}
              className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
            >
              Profile
            </button>
            <button
              onClick={() => setShowMapTemplatesConfirm(true)}
              className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
            >
              Map Templates
            </button>
          </div>
        </div>
        {/* Logout Button */}
        <div className="absolute bottom-5 left-5 right-5">
          <button
            className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-white text-[#213555] rounded-lg hover:bg-gray-800 hover:text-white transition-colors font-medium"
            onClick={handleLogout}
          >
            <IoLogOut className="text-xl" />
            LOGOUT
          </button>
        </div>
      </aside>

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      {/* Right Panel with Table and Form */}
      <div
        className={`flex-1 flex flex-col p-6 overflow-y-auto bg-white transition-all duration-300 ${
          isSidebarOpen ? "md:ml-0" : "md:ml-0"
        }`}
      >
        <h1 className="text-4xl font-bold mx-10 mt-5 text-[#213555]">
          Dashboard
        </h1>

        {/* Map Templates Confirmation Modal */}
        {showMapTemplatesConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-8 rounded-xl shadow-xl w-full max-w-md mx-4">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-[#213555]">
                  Map Templates
                </h3>
                <button
                  onClick={() => setShowMapTemplatesConfirm(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <FaTimes className="text-lg" />
                </button>
              </div>
              <div className="space-y-6">
                <p className="text-gray-600 text-center">
                  Are you sure you want to proceed to the Map Templates? If so,
                  you will be logged out from this page.
                </p>
                <div className="flex justify-end space-x-4">
                  <button
                    onClick={() => setShowMapTemplatesConfirm(false)}
                    className="px-6 py-2 text-gray-600 hover:text-gray-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setShowMapTemplatesConfirm(false);
                      navigate("/guest");
                    }}
                    className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                  >
                    Proceed
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Logout Confirmation Modal */}
        {showLogoutConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-8 rounded-xl shadow-xl w-full max-w-md mx-4">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-[#213555]">
                  Confirm Logout
                </h3>
                <button
                  onClick={cancelLogout}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <FaTimes className="text-lg" />
                </button>
              </div>
              <div className="space-y-6">
                <p className="text-gray-600 text-center">
                  Are you sure you want to logout? You'll be redirected to the
                  login page.
                </p>
                <div className="flex justify-end space-x-4">
                  <button
                    onClick={cancelLogout}
                    className="px-6 py-2 text-gray-600 hover:text-gray-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmLogout}
                    className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                  >
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 mx-10">
          {userData ? (
            <UserRequestFormsList userId={userData.id} />
          ) : (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          )}
        </div>

        {/* FORMS SECTIONS */}
        <div className="mt-10 mx-10 flex flex-col space-y-4">
          {" "}
          {/* Updated for vertical stacking */}
          <h3 className="text-xl font-bold mb-3 text-[#213555]">Certificate</h3>
        </div>
        <button
          className={`dropdown-button flex items-center justify-between px-4 py-2 mx-10 text-[#213555] bg-[#213555] text-white ${
            isDropdownOpen ? "rounded-t-lg" : "rounded-lg"
          } hover:bg-gray-800 hover:text-white transition-all duration-200`}
          onClick={toggleDropdown}
        >
          Request Form
          {isDropdownOpen ? (
            <IoChevronUp className="text-xl" />
          ) : (
            <IoChevronDown className="text-xl" />
          )}
        </button>
        <div
          className={`dropdown-form shadow-lg p-4 bg-white text-black transition-all duration-300 ease-in-out ${
            isDropdownOpen
              ? "mx-10 opacity-100 rounded-b-lg"
              : "mx-10 opacity-0 overflow-hidden"
          }`}
        >
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 gap-4">
              <div
                className={`border ${
                  formSubmitted && !sitio ? "border-red-500" : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <input
                  type="text"
                  className="w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg placeholder-gray-400"
                  id="sitio"
                  name="sitio"
                  value={sitio}
                  onChange={(e) => setSitio(e.target.value)}
                  placeholder="Sitio"
                  disabled={!isDropdownOpen}
                />
              </div>
              <div
                className={`border ${
                  formSubmitted && !barangay
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !barangay
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="barangay"
                  name="barangay"
                  value={barangay}
                  onChange={(e) => setBarangay(e.target.value)}
                  placeholder="Barangay"
                  required
                  disabled={!isDropdownOpen}
                />
              </div>
              <div
                className={`border ${
                  formSubmitted && !province
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <select
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !province
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="province"
                  name="province"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  required
                  disabled={!isDropdownOpen}
                >
                  <option value="">Select Province</option>
                  {provinces.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>
              <div
                className={`border ${
                  formSubmitted && !municipality
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <select
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !municipality
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="municipality"
                  name="municipality"
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  required
                  disabled={!isDropdownOpen || !province}
                >
                  <option value="">Select Municipality/City</option>
                  {availableMunicipalities.map((mun) => (
                    <option key={mun} value={mun}>
                      {mun}
                    </option>
                  ))}
                </select>
              </div>
              <div
                className={`border ${
                  formSubmitted && !proponent
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !proponent
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="proponent"
                  name="proponent"
                  value={proponent}
                  onChange={(e) => setProponent(e.target.value)}
                  placeholder="Proponent Name/Company Name"
                  required
                  disabled={!isDropdownOpen}
                />
              </div>
              <div className="flex space-x-4">
                <div
                  className={`border ${
                    formSubmitted && !type
                      ? "border-red-500"
                      : "border-gray-300"
                  } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition flex-1`}
                >
                  <select
                    name="type"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className={`w-full rounded-lg border ${
                      formSubmitted && !type
                        ? "border-red-500"
                        : "border-gray-300"
                    } shadow-sm px-3 py-2 focus:border-blue-500 focus:ring focus:ring-blue-200 ${
                      type ? "text-black" : "text-gray-500"
                    }`}
                    required
                    disabled={!isDropdownOpen}
                  >
                    <option value="" className="text-gray-500">
                      Select type of request
                    </option>
                    <option value="CRT">CRT</option>
                    <option value="GIR">GIR</option>
                    <option value="SLF">SLF</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Flex layout for remarks and file upload */}
            <div className="flex flex-col space-y-4">
              <div
                className={`flex items-center w-full border mt-4 ${
                  formSubmitted && !otherRemarks
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <textarea
                  id="otherRemarks"
                  name="otherRemarks"
                  rows="4"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !otherRemarks
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={otherRemarks}
                  onChange={(e) => setOtherRemarks(e.target.value)}
                  placeholder="Other Remarks"
                  disabled={!isDropdownOpen}
                />
              </div>
              <div className="mt-4">
                <div className="flex items-start">
                  <span className="font-medium min-w-[180px] mt-2">
                    Upload Files:
                  </span>
                  <div className="flex-1">
                    {/* Required attachments note */}
                    <div className="mb-4 text-sm text-gray-700">
                      <p className="font-semibold mb-2">
                        Required Attachments:
                      </p>
                      <ul className="list-disc pl-5 space-y-1">
                        <li>Request Letter</li>
                        <li>Sketch Map - v-37</li>
                        <li>
                          Lot Title & Subdivision plan/site development plan
                          <span className="italic">
                            (Optional. Only for housing and subdivisions)
                          </span>
                        </li>
                        <li className="text-gray-500">File Limit size: 50MB</li>
                      </ul>
                    </div>

                    {fileError && (
                      <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md border border-red-200">
                        <p className="text-sm flex items-center">
                          <svg
                            className="w-4 h-4 mr-2"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                              clipRule="evenodd"
                            />
                          </svg>
                          {fileError}
                        </p>
                      </div>
                    )}

                    <input
                      type="file"
                      multiple
                      onChange={(e) => {
                        const newFiles = Array.from(e.target.files);
                        // Merge existing and new files, avoiding duplicates by name and size
                        const filesArray = Array.from(fileUpload);
                        newFiles.forEach((newFile) => {
                          if (
                            !filesArray.some(
                              (f) =>
                                f.name === newFile.name &&
                                f.size === newFile.size
                            )
                          ) {
                            filesArray.push(newFile);
                          }
                        });
                        // Create a new FileList using DataTransfer
                        const dataTransfer = new DataTransfer();
                        filesArray.forEach((file) =>
                          dataTransfer.items.add(file)
                        );
                        setFileUpload(dataTransfer.files);
                        // Reset input value so the same file can be uploaded again if needed
                        e.target.value = "";
                      }}
                      className="hidden"
                      id="file-upload"
                      disabled={isSubmitting}
                    />
                    <label
                      htmlFor="file-upload"
                      className={`inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium ${
                        isSubmitting
                          ? "bg-gray-100 text-gray-500 cursor-not-allowed"
                          : "text-gray-700 bg-white hover:bg-gray-50 cursor-pointer"
                      } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#213555]`}
                    >
                      <FaUpload className="mr-2" />
                      Choose Files
                    </label>

                    {/* Display selected files */}
                    {fileUpload.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {Array.from(fileUpload).map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center text-sm text-gray-600"
                          >
                            <FaFileAlt className="mr-2" />
                            <span className="truncate flex-1">{file.name}</span>
                            <span className="text-xs text-gray-500 mx-2">
                              {(file.size / 1024 / 1024).toFixed(2)} MB
                            </span>
                            <button
                              onClick={() => {
                                const newFiles = Array.from(fileUpload);
                                newFiles.splice(index, 1);
                                const dataTransfer = new DataTransfer();
                                newFiles.forEach((file) =>
                                  dataTransfer.items.add(file)
                                );
                                setFileUpload(dataTransfer.files);
                              }}
                              disabled={isSubmitting}
                              className={`ml-2 text-red-500 hover:text-red-700 ${
                                isSubmitting
                                  ? "cursor-not-allowed opacity-50"
                                  : ""
                              }`}
                            >
                              <FaTimes />
                            </button>
                          </div>
                        ))}
                        <p className="text-xs text-gray-500 mt-1">
                          Total files: {fileUpload.length}
                        </p>
                        <p className="text-xs text-gray-500">
                          Total size:{" "}
                          {(
                            Array.from(fileUpload).reduce(
                              (acc, file) => acc + file.size,
                              0
                            ) /
                            1024 /
                            1024
                          ).toFixed(2)}{" "}
                          MB
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div
              className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 mt-4 rounded-lg"
              role="alert"
            >
              <p className="font-bold">Note:</p>
              <p>
                If you do not have a map attachment file yet, you can create one
                on your own. Just click the button below to go to the map page.
                <br />
                If you have a map attachment file, you can upload it by going to
                the map page.
              </p>
              <div className="flex flex-col md:flex-row items-start md:items-center gap-4 mt-4">
                <button
                  type="button"
                  className="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded w-full md:w-auto"
                  onClick={handleResetPolygon}
                >
                  Reset Polygon
                </button>
                <button
                  type="button"
                  className="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded w-full md:w-auto"
                  onClick={() => {
                    window.open("/user/map", "_blank");
                  }}
                >
                  Go to Map Page
                </button>
                {showPolygonStatus && <PolygonSubmissionStatus />}
              </div>
            </div>

            <div className="flex justify-end mt-6 space-x-4">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`px-4 py-2 text-white rounded ${
                  isSubmitting
                    ? "bg-blue-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {isSubmitting ? (
                  <span className="flex items-center">
                    <svg
                      className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Submitting...
                  </span>
                ) : (
                  "Submit"
                )}
              </button>
            </div>
            {error && (
              <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                {error}
              </div>
            )}

            {/* Status Modal */}
            {showStatusModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center">
                <div className="fixed inset-0 bg-black opacity-50"></div>
                <div className="relative z-50 bg-white rounded-lg p-8 max-w-md w-full mx-4">
                  <div
                    className={`text-center ${
                      statusMessage.type === "success"
                        ? "text-green-600"
                        : "text-red-600"
                    }`}
                  >
                    {statusMessage.type === "success" ? (
                      <svg
                        className="mx-auto h-12 w-12"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="mx-auto h-12 w-12"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    )}
                    <h3 className="mt-4 text-lg font-medium">
                      {statusMessage.type === "success" ? "Success!" : "Error"}
                    </h3>
                    <p className="mt-2 text-gray-600">
                      {statusMessage.message}
                    </p>
                    <button
                      onClick={() => {
                        setShowStatusModal(false);
                        if (statusMessage.type === "success") {
                          resetForm();
                          window.location.reload();
                        }
                      }}
                      className={`mt-6 px-4 py-2 text-white rounded ${
                        statusMessage.type === "success"
                          ? "bg-green-600 hover:bg-green-700"
                          : "bg-red-600 hover:bg-red-700"
                      }`}
                    >
                      {statusMessage.type === "success"
                        ? "Continue"
                        : "Try Again"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
