import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../constants";
import { FaDownload, FaSpinner, FaExclamationCircle } from "react-icons/fa";
import UserShapefileDetailPopup from "./UserShapefileDetailPopup";
import { usePermissions } from "../context/PermissionContext";

const UserRequestFormsList = ({ userId }) => {
  const [requestForms, setRequestForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedFormId, setSelectedFormId] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const { hasPermission, isAdmin, isStaff } = usePermissions();

  useEffect(() => {
    if (hasPermission("view_requests")) {
      fetchRequestForms();
    } else {
      setError("You don't have permission to view request forms");
      setLoading(false);
    }
  }, [userId, hasPermission]);

  const fetchRequestForms = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        throw new Error("Authentication token not found");
      }

      // If userId is provided, use the new endpoint for fetching forms by user ID
      const endpoint = userId
        ? `${API_URL}/user/request-forms/by-user/${userId}/`
        : `${API_URL}/user/request-forms/`;

      console.log(`Fetching request forms from endpoint: ${endpoint}`);

      const response = await axios.get(endpoint, {
        headers: {
          Authorization: `JWT ${token}`,
        },
      });

      console.log("User Request Forms API Response:", response.data);

      if (response.data && response.data.request_forms) {
        console.log(
          "Number of user request forms:",
          response.data.request_forms.length
        );
        setRequestForms(response.data.request_forms);
      } else {
        console.warn("No request_forms field in API response:", response.data);
        setRequestForms([]);
      }
    } catch (error) {
      console.error("Error fetching request forms:", error);
      setError("Failed to load request forms. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (requestId) => {
    if (!hasPermission("approve_requests") && !isAdmin) {
      alert("You don't have permission to download request forms");
      return;
    }

    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        throw new Error("Authentication token not found");
      }

      const response = await axios.get(
        `${API_URL}/export-polygons/${requestId}/shapefile/`,
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
          responseType: "blob",
        }
      );

      // Create a blob URL for the downloaded file
      const blob = new Blob([response.data], { type: "application/zip" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `request_form_${requestId}_polygons.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading shapefile:", error);
      alert("Failed to download shapefile. Please try again.");
    }
  };

  const handleViewDetails = (form) => {
    setSelectedFormId(form.id);
    setIsPopupOpen(true);
  };

  const closePopup = () => {
    setIsPopupOpen(false);
    setSelectedFormId(null);
  };

  const getStatusText = (status) => {
    const statusMap = {
      pending: "Pending",
      approved: "Approved",
      rejected: "Rejected",
      on_review: "On Review",
    };
    return statusMap[status] || status;
  };

  // Helper function to get status badge class
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "approved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "on_review":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <FaSpinner className="animate-spin text-4xl text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-64 text-red-500">
        <FaExclamationCircle className="mr-2" />
        {error}
      </div>
    );
  }

  if (!requestForms.length) {
    return (
      <div className="text-center text-gray-500 py-8">
        No request forms found.
      </div>
    );
  }

  console.log(
    "Form data for rejected forms:",
    requestForms.filter((form) => form.status === "rejected")
  );
  console.log(
    "Detailed rejected form:",
    requestForms.find((form) => form.status === "rejected")
  );

  return (
    <div className="overflow-x-auto">
      <div className="overflow-y-auto max-h-[330px]">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Index Code
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Assessor
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date Submitted
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"></th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {requestForms.map((form) => (
              <tr key={form.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div
                    className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(
                      form.status
                    )}`}
                  >
                    {getStatusText(form.status)}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    {form.index_code}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">
                    {form.reviewing_staff_name ||
                      form.reviewer?.staff_name ||
                      "--"}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  {form.date_submitted ? (
                    <>
                      {new Date(form.date_submitted).toLocaleString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </>
                  ) : (
                    <div className="text-sm text-gray-900">N/A</div>
                  )}
                </td>

                {/* If approved na sa admin, mahimo dapat ni siya og download PDF */}
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 flex items-center justify-center">
                  {form.status === "approved" && form.pdf_file ? (
                    <button
                      onClick={() => handleDownload(form.id)}
                      className="text-blue-600 hover:text-blue-900 flex items-center"
                    >
                      <FaDownload className="mr-1" /> Download
                    </button>
                  ) : (
                    <span className="text-gray-400">
                      {form.status === "pending"
                        ? "Waiting for Review"
                        : form.status === "rejected"
                        ? "Rejected"
                        : "Processing"}
                    </span>
                  )}
                </td>

                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                  <div className="flex justify-center space-x-4 items-center">
                    <button
                      onClick={() => handleViewDetails(form)}
                      className="text-blue-600 hover:text-blue-900 hover:underline"
                    >
                      See Details
                    </button>

                    {form.status === "approved" && (
                      <button
                        onClick={() => handleDownload(form.id)}
                        className="text-blue-600 hover:text-blue-900"
                        title="Download"
                      ></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isPopupOpen && selectedFormId && (
        <UserShapefileDetailPopup
          isOpen={isPopupOpen}
          requestFormId={selectedFormId}
          onClose={closePopup}
        />
      )}
    </div>
  );
};

export default UserRequestFormsList;
