import api from "../../api";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { IoLogOut, IoChevronDown, IoChevronUp } from "react-icons/io5";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";

export default function UserDashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const [sitio, setSitio] = useState("");
  const [barangay, setBarangay] = useState("");
  const [province, setProvince] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [locationRemark, setLocationRemark] = useState("");
  const [fileUpload, setFileUpload] = useState("");
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [proponent, setProponent] = useState("");
  const [indexCode, setIndexCode] = useState("");
  const [type, setType] = useState("");
  const [usingDrawnPolygon, setUsingDrawnPolygon] = useState(false);

  useEffect(() => {
    // Load user data from localStorage
    const storedUserData = localStorage.getItem("userData");
    if (storedUserData) {
      try {
        setUserData(JSON.parse(storedUserData));
      } catch (e) {
        console.error("Error parsing stored user data:", e);
      }
    }

    // Check if we have polygon data from the map
    const hasPolygonData = localStorage.getItem("polygonCompleted") === "true";
    if (hasPolygonData) {
      setUsingDrawnPolygon(true);
    }

    // Fetch user data from API
    const fetchUserData = async () => {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        navigate("/");
        return;
      }

      try {
        const response = await api.get("/auth/users/me/");
        const newUserData = response.data;
        setUserData(newUserData);
        localStorage.setItem("userData", JSON.stringify(newUserData));
      } catch (error) {
        console.error("Error fetching user data:", error);
        if (error.response?.status === 401) {
          localStorage.removeItem("userData");
          localStorage.removeItem(ACCESS_TOKEN);
          localStorage.removeItem(REFRESH_TOKEN);
          navigate("/user/login");
        }
      }
    };
    fetchUserData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
    navigate("/");
  };

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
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

    if (!validateForm()) return;

    try {
      // Check if we have polygon data from the map
      const hasPolygonData =
        localStorage.getItem("polygonCompleted") === "true";
      const coordinates = localStorage.getItem("coordinates");
      const shapeArea = localStorage.getItem("shape_area");
      const shapeLength = localStorage.getItem("shape_length");
      const latitude = localStorage.getItem("latitude");
      const longitude = localStorage.getItem("longitude");
      const geometryType = localStorage.getItem("geometry_type") || "Polygon";

      // Create the request form data
      const requestFormData = {
        sitio: sitio,
        barangay: barangay,
        municipality: municipality,
        province: province,
        location_remark: locationRemark,
        proponent: proponent,
        index_code: indexCode,
        type: type,
      };

      // Submit the request form first
      const requestFormResponse = await api.post(
        "/api/v1/request-forms/",
        requestFormData
      );

      if (
        requestFormResponse.status === 201 ||
        requestFormResponse.status === 200
      ) {
        const requestFormId = requestFormResponse.data.id;

        // Store the request form ID in localStorage for future use
        localStorage.setItem("request_form_id", requestFormId);

        // If we have polygon data, submit it as well
        if (
          hasPolygonData &&
          coordinates &&
          shapeArea &&
          shapeLength &&
          latitude &&
          longitude
        ) {
          // Parse the coordinates from localStorage
          const parsedCoordinates = JSON.parse(coordinates);

          // Convert to WKT format for Django GeoDjango
          const geometryWKT = `${geometryType.toUpperCase()}((${parsedCoordinates
            .map((coord) => `${coord[0]} ${coord[1]}`)
            .join(", ")}))`;

          // Create the polygon data object
          const polygonData = {
            geometry: geometryWKT,
            shape_area: parseFloat(shapeArea),
            shape_length: parseFloat(shapeLength),
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
            transaction_id: requestFormId,
            // Include additional fields from the form
            sitio: sitio,
            barangay: barangay,
            municipal: municipality,
            province: province,
            proponent: proponent,
            type: type,
            index_code: indexCode,
          };

          // Submit the polygon data
          const polygonResponse = await api.post(
            `/api/v1/request-forms/${requestFormId}/polygons/`,
            polygonData
          );

          if (
            polygonResponse.status === 201 ||
            polygonResponse.status === 200
          ) {
            // Successfully saved polygon
            alert("Request form and polygon data submitted successfully!");

            // Clear the localStorage polygon data
            localStorage.removeItem("polygonCompleted");
            localStorage.removeItem("coordinates");
            localStorage.removeItem("shape_area");
            localStorage.removeItem("shape_length");
            localStorage.removeItem("latitude");
            localStorage.removeItem("longitude");
            localStorage.removeItem("geometry_type");

            // Reset form
            resetForm();
          } else {
            alert(
              "Request form created but there was an error saving the polygon data."
            );
          }
        } else {
          // Handle file upload if no polygon data
          if (fileUpload) {
            // Create a FormData object for file upload
            const formData = new FormData();
            formData.append("request_form_id", requestFormId);

            // Append each file to the FormData
            for (let i = 0; i < fileUpload.files.length; i++) {
              formData.append("files", fileUpload.files[i]);
            }

            // Upload the files
            const fileResponse = await api.post(
              "/api/v1/file-uploads/",
              formData,
              {
                headers: {
                  "Content-Type": "multipart/form-data",
                },
              }
            );

            if (fileResponse.status === 201 || fileResponse.status === 200) {
              alert("Request form and files submitted successfully!");
              resetForm();
            } else {
              alert(
                "Request form created but there was an error uploading the files."
              );
            }
          } else {
            alert("Request form submitted successfully!");
            resetForm();
          }
        }
      } else {
        alert("Error creating request form. Please try again.");
      }
    } catch (error) {
      console.error("Error submitting form:", error);
      alert(`Error: ${error.message || "Unknown error occurred"}`);
    }
  };

  // Add a resetForm function to clear the form after submission
  const resetForm = () => {
    setSitio("");
    setBarangay("");
    setMunicipality("");
    setProvince("");
    setLocationRemark("");
    setFileUpload("");
    setProponent("");
    setIndexCode("");
    setType("");
    setFormSubmitted(false);
    setIsDropdownOpen(false);
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside
        className={`bg-[#213555] w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] transition-transform ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-64"
        } md:translate-x-0 fixed md:relative h-full md:w-64`} // Updated for responsiveness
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
      <div className="flex-1 flex flex-col p-6 overflow-y-auto bg-white">
        <h1 className="text-4xl font-bold mx-10 mt-5 text-[#213555]">
          Dashboard
        </h1>
        <div className="mt-5 mx-10">
          {" "}
          {/* Set your desired height here, e.g., h-96 for 24rem */}
          <table className="h-full w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Assessor
                </th>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              <tr className="hover:bg-gray-50">
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                    Approved
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    CERT-01
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">John Doe</div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <a
                    href={``} // Replace with the actual path to the PDF
                    className="text-sm text-blue-600 hover:underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download PDF
                  </a>
                  <span className="m-4 text-gray-500">
                    (Last Opened: 2025-03-12 10:00 AM)
                  </span>
                </td>
              </tr>
              {/* Add more sample rows as needed */}
              <tr className="hover:bg-gray-50">
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                    On Process
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    CERT-02
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">Jane Smith</div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <span className="text-sm text-gray-400">Waiting</span>
                </td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                    For Review
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    CERT-02
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">Jane Smith</div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <span className="text-sm text-gray-400">Reviewing</span>
                </td>
              </tr>
            </tbody>
          </table>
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
                    disabled={!isDropdownOpen} // Disable when dropdown is closed
                  >
                    <option value="" className="text-gray-500">
                      Select type of request
                    </option>
                    <option value="CRT">CRT</option>
                    <option value="GIR">GIR</option>
                    <option value="SLF">SLF</option>
                  </select>
                </div>

                <div
                  className={`border ${
                    formSubmitted && !newFieldValue
                      ? "border-red-500"
                      : "border-gray-300"
                  } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition flex-1`}
                >
                  <input
                    type="text"
                    className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                      formSubmitted && !newFieldValue
                        ? "placeholder-red-400"
                        : "placeholder-gray-400"
                    }`}
                    id="indexCode"
                    name="indexCode"
                    value={indexCode}
                    onChange={(e) => setIndexCode(e.target.value)}
                    placeholder="Index Code"
                    required
                    disabled={!isDropdownOpen}
                  />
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
                  disabled={!isDropdownOpen} // Disable when dropdown is closed
                />
              </div>
              <div className="flex items-center w-full mx-2 text-[#213555]">
                <label htmlFor="fileUpload">Upload File Attachments:</label>
                <input
                  type="file"
                  id="fileUpload"
                  name="fileUpload"
                  className={`mt-2 ml-4 mb-2 border ${
                    formSubmitted && !fileUpload
                      ? "border-red-500"
                      : "border-gray-300"
                  } rounded-lg p-2 bg-gray-50 text-gray-700 outline-none`}
                  multiple
                  required={!usingDrawnPolygon}
                  disabled={!isDropdownOpen || usingDrawnPolygon}
                  onChange={(e) => setFileUpload(e.target)}
                />
                <p className="text-sm text-gray-500 ml-5 mt-1">
                  Note: Please upload only PDF or image files (max size: 5MB).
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
              </p>
              <button
                type="button"
                className="mt-2 bg-green-500 text-white rounded-lg px-4 py-2 hover:bg-green-600 transition-all duration-200"
                onClick={() => {
                  if (!fileUpload) {
                    // Redirect to the map page
                    window.location.href = "/user/map";
                  }
                }}
              >
                Go to Map Page
              </button>
            </div>
            <div className="flex items-center justify-end">
              <button
                type="submit"
                className="mt-8 bg-blue-500 text-white rounded-lg px-4 py-2 hover:bg-blue-600 transition-all duration-200"
              >
                Submit
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
