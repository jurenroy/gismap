import React, { useState, useEffect } from "react";
import api from "../api";
import { FaDownload, FaEye, FaTrash, FaSpinner } from "react-icons/fa";

const ShapefileSubmissionList = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedFormat, setSelectedFormat] = useState({});

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      // Fetch submissions data from API
      const response = await api.get("/api/polygon-submissions/");

      // Process the data to match the format we need
      const processedSubmissions = response.data.map((submission) => {
        return {
          id: submission.session_id,
          certificate_id: `CERT-${String(submission.session_id).padStart(
            2,
            "0"
          )}`,
          user_details: {
            first_name: submission.user.first_name,
            last_name: submission.user.last_name,
          },
          proponent: submission.proponent || "Not specified",
          submission_date: submission.created_at,
          available_formats: ["geojson", "shp", "kml"],
          file_path: submission.file_path,
        };
      });

      // Group submissions by session_id if needed
      const groupedSubmissions = [];
      const sessionMap = {};

      processedSubmissions.forEach((submission) => {
        if (!sessionMap[submission.id]) {
          sessionMap[submission.id] = true;
          groupedSubmissions.push(submission);
        }
      });

      setSubmissions(groupedSubmissions);
    } catch (error) {
      console.error("Error fetching submissions:", error);
      setError("Failed to load submissions. Please try again.");
    } finally {
      setLoading(false);
    }

    // Mock data for testing styles
    // const mockSubmissions = [
    //   {
    //     id: 1,
    //     certificate_id: "CERT-01",
    //     user_details: { username: "Jun Gabriel" },
    //     proponent: "Housing",
    //     submission_date: "2025-01-01",
    //     available_formats: ["geojson", "shp", "kml"],
    //   },
    //   {
    //     id: 2,
    //     certificate_id: "CERT-02",
    //     user_details: { username: "Go Jumpy" },
    //     proponent: "Mining",
    //     submission_date: "2025-02-18",
    //     available_formats: ["geojson", "shp", "kml"],
    //   },
    //   {
    //     id: 3,
    //     certificate_id: "CERT-03",
    //     user_details: { username: "Jay Justine Rojo" },
    //     proponent: "Sand and Gravel",
    //     submission_date: "2025-03-22",
    //     available_formats: ["geojson", "shp", "kml"],
    //   },
    // ];
    // setSubmissions(mockSubmissions);
    // setLoading(false);
  };

  const handleFormatChange = (submissionId, value) => {
    // Call the download function with the selected format
    handleDownload(submissionId, value);

    // Update the selected format in state
    setSelectedFormat({
      ...selectedFormat,
      [submissionId]: value,
    });
  };

  const handleDownload = async (submissionId, format) => {
    try {
      // Get the file path from the submission ID
      const submissionPath = submissions.find(
        (s) => s.id === submissionId
      )?.file_path;
      if (!submissionPath) {
        throw new Error("Submission path not found");
      }

      // Extract the UUID from the file path
      const pathParts = submissionPath.split("/");
      const uuid = pathParts[pathParts.length - 1];

      // Create download URL
      const downloadUrl = `${
        import.meta.env.VITE_API_URL
      }/api/export-polygons/${uuid}/${format}/`;

      // Trigger download
      window.open(downloadUrl, "_blank");
    } catch (err) {
      console.error("Error downloading file:", err);
      alert("Failed to download file. Please try again.");
    }
  };

  const handleViewOnMap = (submissionId) => {
    // This would be implemented to show the shapefile on the map
    alert("View on map functionality will be implemented in a future update.");
  };

  const handleDelete = async (submissionId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this submission? This action cannot be undone."
      )
    ) {
      return;
    }

    try {
      await api.delete(`/shapefile-submissions/${submissionId}/`, {
        headers: {
          Authorization: `JWT ${
            localStorage.getItem("staffAccessToken") ||
            localStorage.getItem("adminAccessToken")
          }`,
        },
      });

      // Remove from state
      setSubmissions((prev) => prev.filter((sub) => sub.id !== submissionId));
    } catch (err) {
      console.error("Error deleting submission:", err);
      alert("Failed to delete submission. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <FaSpinner className="animate-spin text-4xl text-[#213555]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-100 text-red-700 p-4 rounded-md">{error}</div>
    );
  }

  if (submissions.length === 0) {
    return (
      <div className="bg-gray-100 p-6 rounded-md text-center">
        <p className="text-gray-600">No shapefile submissions found.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                ID
              </th>
              <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                Client
              </th>
              <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                Proponent
              </th>
              <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                Download
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {submissions.map((submission) => (
              <tr key={submission.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                    For Review
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    {submission.certificate_id ||
                      `CERT-${String(submission.id).padStart(2, "0")}`}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">
                    {submission.user_details?.first_name
                      ? `${submission.user_details.first_name} ${submission.user_details.last_name}`
                      : "Unknown User"}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">
                    {submission.proponent || "Not specified"}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">
                    {new Date(submission.submission_date).toLocaleDateString()}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <select
                    value={selectedFormat[submission.id] || ""}
                    onChange={(e) =>
                      handleFormatChange(submission.id, e.target.value)
                    }
                    className="inline-block w-auto px-3 py-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-[#213555] focus:border-[#213555] sm:text-sm"
                  >
                    <option value="" disabled>
                      Download
                    </option>
                    {(
                      submission.available_formats || ["geojson", "shp", "kml"]
                    ).map((format) => (
                      <option key={format} value={format}>
                        {format === "shp"
                          ? "Shapefile (.zip)"
                          : format === "geojson"
                          ? "GeoJSON"
                          : format === "kml"
                          ? "KML"
                          : "GPX"}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ShapefileSubmissionList;
