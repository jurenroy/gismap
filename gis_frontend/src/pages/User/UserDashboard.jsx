import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../../constants";
import api from "../../api";
import { IoLogOut, IoChevronDown, IoChevronUp, IoMenu } from "react-icons/io5";
import UserRequestFormsList from "../../components/UserRequestFormsList";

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
  const [locationRemark, setLocationRemark] = useState("");
  const [fileUpload, setFileUpload] = useState("");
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

  // Function to check polygon status
  const checkPolygonStatus = () => {
    const polygonReady = localStorage.getItem("polygon_ready") === "true";
    const hasPolygonGeometry = !!localStorage.getItem("polygon_geometry");

    console.log("Checking polygon status:");
    console.log("- polygon_ready:", localStorage.getItem("polygon_ready"));
    console.log("- polygon_geometry exists:", hasPolygonGeometry);
    console.log(
      "- polygon_geometry value:",
      localStorage.getItem("polygon_geometry")?.substring(0, 50) + "..."
    );

    if (polygonReady && hasPolygonGeometry) {
      console.log(
        "Polygon is ready and geometry exists, setting polygonReady to true"
      );
      setPolygonReady(true);
      setPolygonSubmitted(true);
      setUsingDrawnPolygon(true);
    } else {
      console.log(
        "Polygon is not ready or geometry doesn't exist, setting polygonReady to false"
      );
      setPolygonReady(false);
    }
  };

  useEffect(() => {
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

    // Check if polygon is ready
    checkPolygonStatus();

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
    checkPolygonStatus();

    // Set up storage event listener to detect changes in localStorage
    const handleStorageChange = (e) => {
      console.log("Storage changed:", e);
      if (e.key === "polygon_ready" || e.key === "polygon_geometry") {
        console.log(
          `Storage change detected for ${e.key}, rechecking polygon status`
        );
        checkPolygonStatus();
      }
    };

    // Try to set up a BroadcastChannel for cross-tab communication
    let bc;
    try {
      bc = new BroadcastChannel("polygon_data_channel");
      bc.onmessage = (event) => {
        console.log("Received message from BroadcastChannel:", event.data);
        if (event.data.type === "polygon_ready") {
          console.log(
            "Polygon ready message received, rechecking polygon status"
          );
          checkPolygonStatus();
        }
      };
    } catch (e) {
      console.log(
        "BroadcastChannel not supported, falling back to storage event only"
      );
    }

    window.addEventListener("storage", handleStorageChange);

    // Check polygon status every second for the first 10 seconds
    const intervalId = setInterval(checkPolygonStatus, 1000);
    const timeoutId = setTimeout(() => {
      clearInterval(intervalId);
    }, 10000);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      if (bc) bc.close();
      clearInterval(intervalId);
      clearTimeout(timeoutId);
    };
  }, []);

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
    let isValid = true;
    const errorMessages = [];

    if (!sitio) {
      errorMessages.push("Please enter Sitio.");
      isValid = false;
    }
    if (!barangay) {
      errorMessages.push("Please enter Barangay.");
      isValid = false;
    }
    if (!province) {
      errorMessages.push("Please enter Province.");
      isValid = false;
    }
    if (!municipality) {
      errorMessages.push("Please enter Municipality.");
      isValid = false;
    }
    if (!locationRemark) {
      errorMessages.push("Please enter Location Remark.");
      isValid = false;
    }
    if (!fileUpload) {
      errorMessages.push("Please upload a file.");
      isValid = false;
    }

    if (!isValid) {
      alert(errorMessages.join("\n"));
    }

    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      // Check if user is authenticated
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        setError(
          "You must be logged in to submit a form. Please log in and try again."
        );
        setIsSubmitting(false);
        return;
      }

      // Create the request form data using FormData
      const formData = new FormData();
      formData.append("transaction_type", type);
      formData.append("sitio", sitio || "");
      formData.append("barangay", barangay || "");
      formData.append("municipal", municipality || "");
      formData.append("province", province || "");
      formData.append("proponent", proponent || "");

      console.log(
        "Submitting request form data:",
        Object.fromEntries(formData)
      );

      // Submit the request form to create it in the database
      const requestFormResponse = await api.post(
        "/api/request-forms/",
        formData
      );

      if (
        requestFormResponse.status !== 201 &&
        requestFormResponse.status !== 200
      ) {
        console.error("Error creating request form:", requestFormResponse);
        setError("Error creating request form. Please try again.");
        setIsSubmitting(false);
        return;
      }

      // Get the request form ID from the response
      const requestFormId = requestFormResponse.data.id;
      console.log("Request form created with ID:", requestFormId);

      // Store the request form ID in localStorage
      localStorage.setItem("request_form_id", requestFormId);

      // Get coordinates and other data from localStorage
      const shapeArea = localStorage.getItem("shape_area");
      const shapeLength = localStorage.getItem("shape_length");
      const latitude = localStorage.getItem("latitude");
      const longitude = localStorage.getItem("longitude");
      const polygonGeometry = localStorage.getItem("polygon_geometry");
      const polygonReady = localStorage.getItem("polygon_ready");

      // Debug: Log the values retrieved from localStorage
      console.log("Retrieved from localStorage:");
      console.log("- shape_area:", shapeArea);
      console.log("- shape_length:", shapeLength);
      console.log("- latitude:", latitude);
      console.log("- longitude:", longitude);
      console.log("- polygon_geometry:", polygonGeometry);
      console.log("- polygon_ready:", polygonReady);

      // Submit the polygon data
      const polygonFormData = new FormData();

      // Check if we have polygon data and it's ready
      if (polygonGeometry && polygonReady === "true") {
        console.log("Polygon is ready, submitting with actual data");
        polygonFormData.append("geometry", polygonGeometry);
        polygonFormData.append("shape_area", shapeArea || 0);
        polygonFormData.append("shape_length", shapeLength || 0);
        polygonFormData.append("latitude", latitude || 0);
        polygonFormData.append("longitude", longitude || 0);
      } else {
        console.log("No polygon data or not ready, using placeholder");
        // Use placeholder data if no polygon was drawn
        polygonFormData.append(
          "geometry",
          "POLYGON((0 0, 0 1, 1 1, 1 0, 0 0))"
        );
        polygonFormData.append("shape_area", 0);
        polygonFormData.append("shape_length", 0);
        polygonFormData.append("latitude", 0);
        polygonFormData.append("longitude", 0);
      }

      console.log(
        "Submitting polygon data:",
        Object.fromEntries(polygonFormData)
      );

      // Submit the polygon data
      try {
        const polygonResponse = await api.post(
          `/api/request-forms/${requestFormId}/polygons/`,
          polygonFormData,
          {
            headers: {
              "Content-Type": "multipart/form-data",
            },
          }
        );

        console.log("Polygon submission response:", polygonResponse);

        if (polygonResponse.status !== 201 && polygonResponse.status !== 200) {
          console.error("Error submitting polygon data:", polygonResponse);
          setError("Error submitting polygon data. Please try again.");
          setStatusMessage({
            type: "error",
            message: "Error submitting polygon data. Please try again.",
          });
          setShowStatusModal(true);
          setIsSubmitting(false);
          return;
        }

        console.log("Polygon data submitted successfully");
      } catch (error) {
        console.error("Exception submitting polygon data:", error);
        setError("Error submitting polygon data. Please try again.");
        setStatusMessage({
          type: "error",
          message: `Error submitting polygon data: ${error.message}`,
        });
        setShowStatusModal(true);
        setIsSubmitting(false);
        return;
      }

      // Upload files if any are selected
      if (fileUpload && fileUpload.length > 0) {
        console.log("Uploading files:", fileUpload);

        // Upload each file
        for (let i = 0; i < fileUpload.length; i++) {
          const file = fileUpload[i];
          const fileFormData = new FormData();
          fileFormData.append("file", file);

          // Determine file type based on file extension
          const fileExtension = file.name.split(".").pop().toLowerCase();
          let fileType = "pdf"; // Default file type

          if (["jpg", "jpeg", "png"].includes(fileExtension)) {
            fileType = fileExtension === "png" ? "png" : "jpeg";
          } else if (["shp", "kml", "gpx"].includes(fileExtension)) {
            fileType = fileExtension;
          }

          fileFormData.append("file_type", fileType);

          console.log(
            `Uploading file ${i + 1}/${fileUpload.length}: ${
              file.name
            } (${fileType})`
          );

          try {
            const fileResponse = await api.post(
              `/api/request-forms/${requestFormId}/upload/`,
              fileFormData,
              {
                headers: {
                  "Content-Type": "multipart/form-data",
                  Authorization: `JWT ${token}`,
                },
              }
            );

            console.log(
              `File ${i + 1} uploaded successfully:`,
              fileResponse.data
            );
          } catch (fileError) {
            console.error(`Error uploading file ${i + 1}:`, fileError);
            // Continue with other files even if one fails
          }
        }
      }

      // Clear form data
      setType("");
      setSitio("");
      setBarangay("");
      setMunicipality("");
      setProvince("");
      setProponent("");
      setFormSubmitted(false);
      setPolygonSubmitted(true);

      // Clear localStorage
      localStorage.removeItem("polygon_geometry");
      localStorage.removeItem("polygon_ready");
      localStorage.removeItem("shape_area");
      localStorage.removeItem("shape_length");
      localStorage.removeItem("latitude");
      localStorage.removeItem("longitude");
      localStorage.removeItem("request_form_id");

      // Show success message
      setStatusMessage({
        type: "success",
        message: "Form submitted successfully!",
      });
      setShowStatusModal(true);
      setIsSubmitting(false);
    } catch (error) {
      console.error("Error submitting form:", error);

      // Extract and display the specific error message from the backend
      let errorMessage = "Error submitting form. Please try again.";
      if (error.response && error.response.data) {
        if (error.response.data.error) {
          errorMessage = error.response.data.error;
        } else if (error.response.data.detail) {
          errorMessage = error.response.data.detail;
        } else if (typeof error.response.data === "string") {
          errorMessage = error.response.data;
        }
      }

      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSitio("");
    setBarangay("");
    setMunicipality("");
    setProvince("");
    setLocationRemark("");
    setFileUpload("");
    setProponent("");
    setType("");
    setFormSubmitted(false);
    setIsDropdownOpen(false);
    setUsingDrawnPolygon(false);
    setPolygonSubmitted(false);
    setError(null);
    setIsSubmitting(false);

    // Clear localStorage items
    localStorage.removeItem("polygon_ready");
    localStorage.removeItem("polygon_geometry");
    localStorage.removeItem("coordinates");
    localStorage.removeItem("shape_area");
    localStorage.removeItem("shape_length");
    localStorage.removeItem("latitude");
    localStorage.removeItem("longitude");
    localStorage.removeItem("request_form_id");
    localStorage.removeItem("polygonCompleted");
  };

  const handleCancel = () => {
    setActiveTab("dashboard");
    setIsDropdownOpen(false);
    resetForm();
  };

  const PolygonSubmissionStatus = () => {
    return (
      <div className="flex items-center mt-2 md:mt-0 md:ml-4">
        <div className="flex items-center">
          <div
            className={`w-5 h-5 mr-2 rounded-full flex items-center justify-center ${
              polygonReady
                ? "bg-green-500 text-white"
                : "border-2 border-gray-400"
            }`}
          >
            {polygonReady && <span>✓</span>}
          </div>
          <span
            className={`font-medium text-sm md:text-base ${
              polygonReady ? "text-green-600" : "text-gray-700"
            }`}
          >
            Polygon Status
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
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !municipality
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="municipality"
                  name="municipality"
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  placeholder="Municipality"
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
                <input
                  type="text"
                  className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                    formSubmitted && !province
                      ? "placeholder-red-400"
                      : "placeholder-gray-400"
                  }`}
                  id="province"
                  name="province"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="Province"
                  required
                  disabled={!isDropdownOpen}
                />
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
                <div className="flex flex-col w-full space-y-2">
                  <input
                    type="file"
                    id="fileUpload"
                    name="fileUpload"
                    className={`w-full border ${
                      formSubmitted && !fileUpload
                        ? "border-red-500"
                        : "border-gray-300"
                    } rounded-lg p-2 bg-gray-50 text-gray-700 outline-none cursor-pointer`}
                    multiple
                    required={!usingDrawnPolygon}
                    onChange={(e) => setFileUpload(e.target.files)}
                  />
                  <p className="text-sm text-gray-500">
                    Note: Please upload PDF or image files. Max size: 5GB.
                  </p>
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
                  onClick={() => {
                    // Clear polygon data
                    localStorage.removeItem("polygon_ready");
                    localStorage.removeItem("polygon_geometry");
                    localStorage.removeItem("coordinates");
                    localStorage.removeItem("shape_area");
                    localStorage.removeItem("shape_length");
                    localStorage.removeItem("latitude");
                    localStorage.removeItem("longitude");
                    localStorage.removeItem("geometry_type");
                    console.log("Manually cleared polygon data");
                  }}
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
