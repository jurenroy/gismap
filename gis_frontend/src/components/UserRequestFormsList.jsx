import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../constants";
import { FaDownload, FaSpinner, FaExclamationCircle, FaFilePdf } from "react-icons/fa";
import UserShapefileDetailPopup from "./UserShapefileDetailPopup";
import { usePermissions } from "../context/PermissionContext";
import { toast } from "react-hot-toast";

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

        console.log('Raw forms data:', JSON.stringify(response.data.request_forms[0], null, 2));

        // Process forms and initialize localStorage for certificates
        const processedForms = response.data.request_forms.map(form => {
          if (form.geo_hazard_certificates?.length > 0) {
            const cert = form.geo_hazard_certificates[form.geo_hazard_certificates.length - 1];
            console.log('Full certificate data:', cert);
            // Store the raw is_enabled value from the server
            localStorage.setItem(`certificate_${cert.id}_enabled`, String(cert.is_enabled));
          }
          return form;
        });

        setRequestForms(processedForms);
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

  const handlePdfDownload = async (requestForm) => {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        toast.error("Please log in to download PDFs");
        return;
      }

      // Get the latest geohazard certificate document
      const geohazardDocs = requestForm.geo_hazard_certificates || [];
      const latestDoc = geohazardDocs[geohazardDocs.length - 1];
      
      if (!latestDoc) {
        toast.error("No geohazard certificate found");
        return;
      }

      // Check localStorage for enabled state
      const isEnabled = localStorage.getItem(`certificate_${latestDoc.id}_enabled`) === 'true';
      if (!isEnabled) {
        toast.error("This certificate is currently disabled");
        return;
      }

      const response = await axios.get(
        `${API_URL}/review-documents/${latestDoc.id}/download/`,
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
          responseType: 'blob',
        }
      );

      // Get the filename from the Content-Disposition header if available
      let filename;
      if (latestDoc.file) {
        // Extract just the filename from the URL/path
        filename = latestDoc.file.split('/').pop().replace(/^http___[^_]+_/, '');
      } else {
        filename = `${requestForm.index_code}.pdf`;
      }
      
      const contentDisposition = response.headers['content-disposition'];
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (filenameMatch && filenameMatch[1]) {
          // Clean up the filename by removing quotes and get just the filename
          filename = filenameMatch[1].replace(/['"]/g, '').split('/').pop();
        }
      }

      // Create a URL for the blob and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();

      // Clean up the URL
      window.URL.revokeObjectURL(url);

      // Refresh the request forms data to get updated opened_at status
      fetchRequestForms();
      
    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast.error("Failed to download PDF. Please try again.");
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
      on_review: "Under Review",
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
                    {form.reviewing_staff_name || form.approved_by_name || "--"}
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

                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 flex items-center justify-center">
                  {form.status === "approved" ? (
                    form.geo_hazard_certificates?.length > 0 ? (
                      (() => {
                        const cert = form.geo_hazard_certificates[form.geo_hazard_certificates.length - 1];
                        console.log('Certificate data:', cert);
                        console.log('Raw is_enabled value:', cert.is_enabled);
                        console.log('typeof is_enabled:', typeof cert.is_enabled);
                        // Handle all possible truthy values
                        const isEnabled = cert.is_enabled === true || 
                                        cert.is_enabled === 'true' || 
                                        cert.is_enabled === 1 || 
                                        cert.is_enabled === '1';
                        console.log('Final isEnabled value:', isEnabled);
                        return isEnabled ? (
                          <button
                            onClick={() => handlePdfDownload(form)}
                            className="text-blue-600 hover:text-blue-900 flex items-center"
                            title="Download Geohazard Certificate"
                          >
                            <FaFilePdf className="mr-1" /> Download PDF
                          </button>
                        ) : (
                          <span className="text-gray-400">Pending Certificate</span>
                        );
                      })()
                    ) : (
                      <span className="text-gray-400">Pending Certificate</span>
                    )
                  ) : (
                    <span className="text-gray-400">
                      {form.status === "pending"
                        ? "Waiting for Review"
                        : form.status === "rejected"
                        ? "Rejected"
                        : form.status === "on_review"
                        ? "Under Review"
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
