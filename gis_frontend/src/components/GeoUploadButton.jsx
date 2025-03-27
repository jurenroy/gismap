// GeoUploadButton Component
// Provides a button for uploading geospatial files (SHP, KML, GPX, GeoJSON).

import React, { useState } from "react";
import { IoCloudUpload } from "react-icons/io5";

const GeoUploadButton = () => {
  const [statusMessage, setStatusMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Handle the geospatial file upload event
  const handleGeoFileUpload = async (event) => {
    const files = Array.from(event.target.files);
    if (!files.length) return;

    // Reset states
    setIsError(false);
    setIsLoading(true);
    setIsSuccess(false);

    // Get the main file (first file)
    const mainFile = files[0];
    const fileExtension = mainFile.name.split(".").pop().toLowerCase();

    try {
      // Show appropriate message based on file type
      let fileTypeMessage = "";
      switch (fileExtension) {
        case "shp":
          fileTypeMessage = "Shapefile";
          break;
        case "kml":
        case "kmz":
          fileTypeMessage = "KML file";
          break;
        case "gpx":
          fileTypeMessage = "GPX file";
          break;
        case "geojson":
        case "json":
          fileTypeMessage = "GeoJSON file";
          break;
        case "zip":
          fileTypeMessage = "ZIP archive";
          break;
        default:
          fileTypeMessage = "geospatial file";
      }

      setStatusMessage(`Uploading ${fileTypeMessage} (${mainFile.name})...`);

      // Create a FormData object to send the files
      const formData = new FormData();

      // For shapefiles, check if we have all required files
      if (fileExtension === "shp") {
        // Check if we have the required companion files (.shx, .dbf, .prj)
        const requiredExtensions = ["shx", "dbf", "prj"];
        const uploadedExtensions = files.map((f) =>
          f.name.split(".").pop().toLowerCase()
        );
        const missingExtensions = requiredExtensions.filter(
          (ext) => !uploadedExtensions.includes(ext)
        );

        if (missingExtensions.length > 0) {
          console.warn(
            `Missing companion files for shapefile: ${missingExtensions.join(
              ", "
            )}`
          );
          setStatusMessage(
            `Warning: Missing recommended files (${missingExtensions.join(
              ", "
            )}). Upload may still work but might have issues.`
          );
          // Continue with upload anyway, as the backend will try to handle it
        }

        // Add the main file
        formData.append("geofile", mainFile);

        // Add all other files as additional_files
        files.slice(1).forEach((file) => {
          formData.append("additional_files", file);
        });
      } else {
        // For non-shapefile formats, just upload the main file
        formData.append("geofile", mainFile);
      }

      // Send the file(s) to the backend
      const response = await fetch(
        `${
          import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
        }/api/upload-geo/`,
        {
          method: "POST",
          body: formData,
          headers: {
            // Don't set Content-Type header as it's automatically set with the correct boundary for FormData
            // Include authentication token if available
            ...(localStorage.getItem("access_token") && {
              Authorization: `JWT ${localStorage.getItem("access_token")}`,
            }),
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Upload error response:", errorData);

        // Set error flag
        setIsError(true);

        // Provide a helpful error message based on the error
        if (errorData.detail) {
          if (errorData.detail.includes("shapefile")) {
            throw new Error(`Failed to process shapefile: ${errorData.detail}`);
          } else if (
            errorData.detail.includes("CRS") ||
            errorData.detail.includes("crs")
          ) {
            throw new Error(
              `Coordinate system error: ${errorData.detail}. The file may be missing projection information.`
            );
          } else if (errorData.detail.includes("No features found")) {
            throw new Error(
              `The uploaded file contains no valid geographic features.`
            );
          } else if (errorData.detail.includes("companion files")) {
            throw new Error(`Missing files: ${errorData.detail}`);
          } else if (
            errorData.detail.includes("os") ||
            errorData.detail.includes("variable")
          ) {
            // Server-side error
            throw new Error(
              `Server error: Please contact the administrator. Technical details: ${errorData.detail}`
            );
          } else if (errorData.detail.includes("valid geometry")) {
            throw new Error(
              `Invalid geometry: The file doesn't contain valid geometry data. Please check if your shapefile is correctly formatted.`
            );
          } else {
            throw new Error(
              `Failed to process ${fileTypeMessage}: ${errorData.detail}`
            );
          }
        } else {
          throw new Error(
            `Failed to upload file: ${response.statusText} - ${JSON.stringify(
              errorData
            )}`
          );
        }
      }

      // Parse the response
      const data = await response.json();
      console.log("Upload response:", data);

      // Check if this is a shapefile saved for admin review
      if (data.message && data.message.includes("admin review")) {
        // Show success message with note about admin review
        setStatusMessage(
          <div
            className={`mt-2 ml-2 p-2 rounded-lg text-sm bg-green-100 text-green-800`}
          >
            File uploaded successfully! The shapefile has been saved for admin
            review (ID: ${data.upload_id}).
          </div>
        );
        setIsLoading(false);
        setIsSuccess(true);
      } else {
        console.log("Geospatial file uploaded successfully:", data);

        // Set localStorage flag for PolygonSubmitButton to detect
        localStorage.setItem("geo_file_uploaded", "true");

        // Dispatch a custom event to notify DrawingTools to load the uploaded data
        const uploadEvent = new CustomEvent("geoFileUploaded", {
          detail: data,
        });
        document.dispatchEvent(uploadEvent);

        setStatusMessage(
          <div className={`p-2 rounded-lg text-sm bg-green-100 text-green-800`}>
            {fileTypeMessage} uploaded successfully!
          </div>
        );
        setIsLoading(false);
        setIsSuccess(true);
      }

      // Clear message after 5 seconds
      setTimeout(() => {
        setStatusMessage("");
      }, 5000);
    } catch (error) {
      console.error("Error uploading file:", error);
      setIsError(true);
      setStatusMessage(
        <div className="p-4 rounded-lg text-sm bg-red-100 text-red-800 w-[30%] overflow-wrap break-word word-wrap">
          {`Error: ${error.message}`}
        </div>
      );

      // Keep error message visible longer (10 seconds)
      setTimeout(() => {
        setStatusMessage("");
        setIsError(false);
      }, 10000);
    } finally {
      setIsLoading(false);
      // Reset the file input
      event.target.value = "";
    }
  };

  return (
    <div className="absolute bottom-20 left-5 z-[1000]">
      <input
        type="file"
        accept=".shp,.shx,.dbf,.prj,.zip,.kml,.kmz,.gpx,.geojson,.json"
        onChange={handleGeoFileUpload}
        className="hidden"
        id="geo-upload"
        multiple
      />
      <div className="relative group">
        {/* Success/Error Message */}
        {statusMessage && (
          <div className="mb-4 rounded-lg text-sm w-full overflow-wrap break-word">
            {statusMessage}
          </div>
        )}

        <div className="flex items-center">
          <label
            htmlFor="geo-upload"
            className={`flex items-center gap-2 bg-white text-[#213555] px-4 py-2 rounded-lg shadow-md cursor-pointer hover:bg-gray-50 transition-colors ${
              isLoading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-[#213555]"></div>
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <IoCloudUpload className="text-xl" />
                <span>Upload Geo File</span>
              </>
            )}
          </label>
        </div>

        {/* Tooltip */}
        <div className="absolute bottom-full left-3/4 transform -translate-x-1/2 mb-2 mx-6 hidden group-hover:block bg-black text-white text-xs px-2 py-1 rounded-md whitespace-nowrap">
          <p>
            <strong>Tip:</strong> For shapefiles, select <strong>all</strong>{" "}
            companion files:
          </p>
          <ul className="list-disc pl-4">
            <li>
              <strong>.shp</strong> - Main shapefile (required)
            </li>
            <li>
              <strong>.shx</strong> - Shape index file (required)
            </li>
            <li>
              <strong>.dbf</strong> - Attribute database (required)
            </li>
            <li>
              <strong>.prj</strong> - Projection file (recommended)
            </li>
          </ul>
          <p className="mt-1">
            Or upload them as a single .zip, .kmz, or .gpx file.
          </p>
        </div>
      </div>
    </div>
  );
};

export default GeoUploadButton;
