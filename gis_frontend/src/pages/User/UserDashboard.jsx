import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../../constants";
import api from "../../api";
import { IoLogOut, IoChevronDown, IoChevronUp, IoMenu } from "react-icons/io5";
import UserRequestFormsList from "../../components/UserRequestFormsList";
import {
  provinces,
  getMunicipalitiesForProvince,
} from "../../data/philippineLocations";

export default function UserDashboard() {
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
  const [fileUpload, setFileUpload] = useState([]);
  const [proponent, setProponent] = useState("");
  const [type, setType] = useState("");
  const [usingDrawnPolygon, setUsingDrawnPolygon] = useState(false);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [success, setSuccess] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [submissions, setSubmissions] = useState([]);
  const [showDrawingInstructions, setShowDrawingInstructions] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: "", message: "" });
  const [drawnPolygons, setDrawnPolygons] = useState([]);
  const [polygonStatus, setPolygonStatus] = useState({
    isComplete: false,
    polygonCount: 0,
    hasGeoFile: false,
  });
  const [polygonGeometry, setPolygonGeometry] = useState("");
  const [shapeArea, setShapeArea] = useState("");
  const [shapeLength, setShapeLength] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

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
      } catch (e) {
        console.error("Error parsing drawn polygons:", e);
      }
    }

    // Get coordinates from localStorage
    const coordinatesStr = localStorage.getItem("coordinates");
    let hasCoordinates = false;

    if (coordinatesStr) {
      try {
        const coordinates = JSON.parse(coordinatesStr);
        hasCoordinates = Array.isArray(coordinates) && coordinates.length > 0;
        console.log("Coordinates found:", hasCoordinates);
      } catch (e) {
        console.error("Error parsing coordinates:", e);
      }
    }

    // Check if we have the required data
    const hasLatitude = localStorage.getItem("latitude") !== null;
    const hasLongitude = localStorage.getItem("longitude") !== null;
    const hasArea = localStorage.getItem("shape_area") !== null;
    const hasLength = localStorage.getItem("shape_length") !== null;

    // Check if a geo file has been uploaded
    const geoFileUploaded =
      localStorage.getItem("geo_file_uploaded") === "true";

    // Determine if polygon is complete based on all checks
    const polygonComplete =
      (polygonReady && hasCoordinates && hasLatitude && hasLongitude) ||
      drawnPolygons.length > 0 ||
      geoFileUploaded;

    console.log("Polygon status:", {
      polygonReady,
      hasCoordinates,
      hasLatitude,
      hasLongitude,
      hasArea,
      hasLength,
      drawnPolygonsCount: drawnPolygons.length,
      geoFileUploaded,
      polygonComplete,
    });

    // Update state based on the checks
    setPolygonStatus({
      isComplete: polygonComplete,
      polygonCount: drawnPolygons.length || (polygonComplete ? 1 : 0),
      hasGeoFile: geoFileUploaded,
    });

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
        if (Array.isArray(parsedPolygons) && parsedPolygons.length > 0) {
          setDrawnPolygons(parsedPolygons);
          console.log(
            `Loaded ${parsedPolygons.length} drawn polygons from localStorage`
          );
        }
      } catch (e) {
        console.error("Error parsing drawn polygons:", e);
        setDrawnPolygons([]);
      }
    }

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

    // Fetch user data
    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem(ACCESS_TOKEN);
        if (!token) {
          navigate("/");
          return;
        }

        const response = await axios.get(`${API_URL}/users/me/`, {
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
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem("userData");
    navigate("/");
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

  const resetForm = () => {
    setType("");
    setSitio("");
    setBarangay("");
    setMunicipality("");
    setProvince("");
    setProponent("");
    setFileUpload([]);
    setPolygonReady("false");
    setPolygonGeometry("");
    setShapeArea("");
    setShapeLength("");
    setLatitude("");
    setLongitude("");
    setDrawnPolygons([]);
    setPolygonStatus({ isComplete: false, polygonCount: 0, hasGeoFile: false });

    // Clear polygon data from localStorage
    localStorage.removeItem("polygon_ready");
    localStorage.removeItem("polygon_geometry");
    localStorage.removeItem("coordinates");
    localStorage.removeItem("shape_area");
    localStorage.removeItem("shape_length");
    localStorage.removeItem("latitude");
    localStorage.removeItem("longitude");
    localStorage.removeItem("drawn_polygons");
    localStorage.removeItem("formatted_area");
    localStorage.removeItem("formatted_length");

    console.log("Reset form and cleared polygon data");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSubmitting) {
      console.log("Already submitting, please wait...");
      return;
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
      const response = await api.post("/api/request-forms/", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
        },
      });

      console.log("Request form created:", response.data);

      // Get the request form ID
      const requestFormId = response.data.id;
      console.log("Request form ID:", requestFormId);

      // Check if we have polygon data to submit
      const polygonReadyStr = localStorage.getItem("polygon_ready");
      const polygonReady = polygonReadyStr === "true";

      console.log("=== POLYGON SUBMISSION PROCESS STARTED ===");
      console.log("Polygon ready:", polygonReady);
      console.log("Checking drawn_polygons in localStorage...");

      const drawnPolygonsStr = localStorage.getItem("drawn_polygons");
      console.log(
        "drawn_polygons string:",
        drawnPolygonsStr
          ? `Found (${drawnPolygonsStr.length} chars)`
          : "Not found"
      );

      let polygonSubmissionSuccess = false;

      if (polygonReady && drawnPolygonsStr) {
        try {
          const drawnPolygons = JSON.parse(drawnPolygonsStr);
          console.log(
            `Found ${drawnPolygons.length} polygons to submit:`,
            drawnPolygons
          );

          // Submit each polygon
          for (let i = 0; i < drawnPolygons.length; i++) {
            const polygon = drawnPolygons[i];
            console.log(`Submitting polygon ${i + 1}:`, polygon);

            try {
              // Ensure we have numeric values for the backend
              const polygonData = {
                geometry: polygon.geometry,
                shape_area:
                  typeof polygon.shape_area === "string"
                    ? parseFloat(polygon.shape_area)
                    : polygon.shape_area,
                shape_length:
                  typeof polygon.shape_length === "string"
                    ? parseFloat(polygon.shape_length)
                    : polygon.shape_length,
                latitude:
                  typeof polygon.latitude === "string"
                    ? parseFloat(polygon.latitude)
                    : polygon.latitude,
                longitude:
                  typeof polygon.longitude === "string"
                    ? parseFloat(polygon.longitude)
                    : polygon.longitude,
              };

              console.log(
                `Processed polygon data for submission:`,
                polygonData
              );
              console.log(
                `Submitting to endpoint: /api/request-forms/${requestFormId}/polygons/`
              );

              const polygonResponse = await api.post(
                `/api/request-forms/${requestFormId}/polygons/`,
                polygonData,
                {
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Token ${localStorage.getItem(
                      ACCESS_TOKEN
                    )}`,
                  },
                }
              );

              console.log(
                `Polygon ${i + 1} submitted successfully:`,
                polygonResponse.data
              );
              polygonSubmissionSuccess = true;
            } catch (polygonError) {
              console.error(`Error submitting polygon ${i + 1}:`, polygonError);
              console.error(
                `Error details:`,
                polygonError.response
                  ? polygonError.response.data
                  : "No response data"
              );
              setError(
                `Error submitting polygon ${i + 1}: ${polygonError.message}`
              );
            }
          }

          if (polygonSubmissionSuccess) {
            console.log("At least one polygon submitted successfully");
          } else {
            console.error("Failed to submit any polygons");
          }
        } catch (parseError) {
          console.error("Error parsing drawn polygons:", parseError);
          setError(`Error parsing drawn polygons: ${parseError.message}`);
        }
      } else {
        if (!polygonReady) {
          console.log("No polygon data to submit - polygon_ready is not true");
        }
        if (!drawnPolygonsStr) {
          console.log(
            "No polygon data to submit - drawn_polygons not found in localStorage"
          );
        }
      }

      // Clear localStorage only if polygon submission was successful or no polygon was ready
      if (polygonSubmissionSuccess || !polygonReady) {
        console.log("Clearing localStorage polygon data");
        localStorage.removeItem("polygon_ready");
        localStorage.removeItem("polygon_geometry");
        localStorage.removeItem("coordinates");
        localStorage.removeItem("shape_area");
        localStorage.removeItem("shape_length");
        localStorage.removeItem("latitude");
        localStorage.removeItem("longitude");
        localStorage.removeItem("drawn_polygons");
        localStorage.removeItem("formatted_area");
        localStorage.removeItem("formatted_length");
      } else {
        console.log("Keeping polygon data in localStorage for retry");
      }

      // Show success message
      setStatusMessage({
        type: "success",
        message: "Form submitted successfully!",
      });
      setShowStatusModal(true);

      // Test polygon submission directly
      try {
        console.log("=== TESTING DIRECT POLYGON SUBMISSION ===");
        const drawnPolygonsStr = localStorage.getItem("drawn_polygons");
        if (drawnPolygonsStr) {
          const drawnPolygons = JSON.parse(drawnPolygonsStr);
          console.log(
            `Found ${drawnPolygons.length} polygons to submit directly:`,
            drawnPolygons
          );

          // Submit the first polygon directly
          if (drawnPolygons.length > 0) {
            const polygon = drawnPolygons[0];
            console.log(`Submitting polygon directly:`, polygon);

            // Ensure we have numeric values for the backend
            const polygonData = {
              geometry: polygon.geometry,
              shape_area:
                typeof polygon.shape_area === "string"
                  ? parseFloat(polygon.shape_area)
                  : polygon.shape_area,
              shape_length:
                typeof polygon.shape_length === "string"
                  ? parseFloat(polygon.shape_length)
                  : polygon.shape_length,
              latitude:
                typeof polygon.latitude === "string"
                  ? parseFloat(polygon.latitude)
                  : polygon.latitude,
              longitude:
                typeof polygon.longitude === "string"
                  ? parseFloat(polygon.longitude)
                  : polygon.longitude,
            };

            console.log(
              `Processed polygon data for direct submission:`,
              polygonData
            );

            const directPolygonResponse = await api.post(
              `/api/request-forms/${requestFormId}/polygons/`,
              polygonData,
              {
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Token ${localStorage.getItem(ACCESS_TOKEN)}`,
                },
              }
            );

            console.log(
              `Direct polygon submission response:`,
              directPolygonResponse.data
            );
          }
        } else {
          console.log("No drawn polygons found for direct submission");
        }
      } catch (directError) {
        console.error("Error in direct polygon submission:", directError);
      }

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

      console.log("Cleared all polygon data from localStorage");

      // Reset state variables
      setPolygonReady("false");
      setPolygonStatus({
        isComplete: false,
        polygonCount: 0,
        hasGeoFile: false,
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
    } catch (error) {
      console.error("Error resetting polygon:", error);
    }
  };

  const PolygonSubmissionStatus = () => {
    return (
      <div className="flex items-center mt-2 md:mt-0 md:ml-4">
        <div className="flex items-center">
          <div
            className={`w-5 h-5 mr-2 rounded-full flex items-center justify-center ${
              polygonStatus.isComplete ? "bg-green-500" : "bg-red-500"
            }`}
          ></div>
          <span className="font-medium text-sm md:text-base">
            {polygonStatus.polygonCount} polygon(s) ready for submission
          </span>
        </div>
      </div>
    );
  };

  const PolygonDetails = () => {
    if (!polygonStatus.isComplete || drawnPolygons.length === 0) {
      return null;
    }

    return (
      <div className="mt-4 p-4 bg-gray-100 rounded-md">
        <h3 className="text-lg font-semibold mb-2">Polygon Details</h3>

        {drawnPolygons.map((polygon, index) => (
          <div key={index} className="mb-4 p-3 bg-white rounded shadow">
            <h4 className="font-medium">Polygon {index + 1}</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
              <div>
                <p className="text-sm text-gray-600">Area:</p>
                <p className="font-medium">
                  {polygon.formatted_area ||
                    `${polygon.shape_area.toFixed(2)} sq. meters`}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Perimeter:</p>
                <p className="font-medium">
                  {polygon.formatted_length ||
                    `${polygon.shape_length.toFixed(2)} meters`}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Latitude:</p>
                <p className="font-medium">{polygon.latitude.toFixed(6)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Longitude:</p>
                <p className="font-medium">{polygon.longitude.toFixed(6)}</p>
              </div>
            </div>
          </div>
        ))}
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

      {/* Right Panel with Table and Form */}
      <div
        className={`flex-1 flex flex-col p-6 overflow-y-auto bg-white transition-all duration-300 ${
          isSidebarOpen ? "md:ml-0" : "md:ml-0"
        }`}
      >
        <h1 className="text-4xl font-bold mx-10 mt-5 text-[#213555]">
          Dashboard
        </h1>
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
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !sitio
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="sitio"
                  name="sitio"
                  value={sitio}
                  onChange={(e) => setSitio(e.target.value)}
                  placeholder="Sitio"
                  required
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
                  placeholder="Proponent"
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
                  formSubmitted && !locationRemark
                    ? "border-red-500"
                    : "border-gray-300"
                } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
              >
                <textarea
                  id="locationRemark"
                  name="locationRemark"
                  rows="4"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !locationRemark
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  value={locationRemark}
                  onChange={(e) => setLocationRemark(e.target.value)}
                  placeholder="Other Remarks"
                  disabled={!isDropdownOpen}
                />
              </div>
              <div className="flex flex-col md:flex-row items-start md:items-center w-full mx-2 text-[#213555] space-y-2 md:space-y-0">
                <label htmlFor="fileUpload" className="whitespace-nowrap md:mr-4">Upload File Attachments:</label>
                <input
                  type="file"
                  id="fileUpload"
                  name="fileUpload"
                  className={`w-full border ${
                    formSubmitted && !fileUpload.length
                      ? "border-red-500"
                      : "border-gray-300"
                  } rounded-lg p-2 bg-gray-50 text-gray-700 outline-none cursor-pointer`}
                  multiple
                  required={!usingDrawnPolygon}
                  onChange={(e) => setFileUpload(e.target.files)}
                />
                <p className="text-sm text-gray-500 mt-1">
                  Note: Please upload PDF or image files. Max size: 5GB.
                </p>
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
                <PolygonSubmissionStatus />
              </div>
            </div>
            <PolygonDetails />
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
                  isSubmitting ? "bg-blue-400" : "bg-blue-600 hover:bg-blue-700"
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
