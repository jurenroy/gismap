import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../constants";
import {
  FaDownload,
  FaCheck,
  FaTimes,
  FaSpinner,
  FaEye,
  FaSearchPlus,
} from "react-icons/fa";
import ShapefileDetailPopup from "./ShapefileDetailPopup";
import ConfirmationModal from "./ConfirmationModal";

const RequestFormsList = ({ filter = "Pending" }) => {
  const [requestForms, setRequestForms] = useState([]);
  const [filteredForms, setFilteredForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [selectedForm, setSelectedForm] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: '',
    message: '',
    action: null
  });

  useEffect(() => {
    fetchRequestForms();
  }, []);

  useEffect(() => {
    if (filter === "All") {
      setFilteredForms(requestForms);
    } else {
      const status = filter.toLowerCase().replace(" ", "_");
      setFilteredForms(requestForms.filter(form => form.status === status));
    }
  }, [filter, requestForms]);

  const fetchRequestForms = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        throw new Error("Authentication token not found");
      }

      const response = await axios.get(`${API_URL}/admin/request-forms/`, {
        headers: {
          Authorization: `JWT ${token}`,
        },
      });

      setRequestForms(response.data.request_forms);
    } catch (error) {
      console.error("Error fetching request forms:", error);
      setError("Failed to load request forms. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/review/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      // Update the local state
      setRequestForms((prevForms) =>
        prevForms.map((form) =>
          form.id === requestId ? { ...form, status: "on_review" } : form
        )
      );

      alert("Request marked for review successfully!");
    } catch (error) {
      console.error("Error marking request for review:", error);
      alert("Failed to mark request for review. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleApprove = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/approve/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      // Update the local state
      setRequestForms((prevForms) =>
        prevForms.map((form) =>
          form.id === requestId
            ? {
                ...form,
                status: "approved",
                approved_by:
                  JSON.parse(localStorage.getItem("userData"))?.username ||
                  "Admin",
              }
            : form
        )
      );

      alert("Request approved successfully!");
    } catch (error) {
      console.error("Error approving request:", error);
      alert("Failed to approve request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/reject/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      // Update the local state
      setRequestForms((prevForms) =>
        prevForms.map((form) =>
          form.id === requestId ? { ...form, status: "rejected" } : form
        )
      );

      alert("Request rejected successfully!");
    } catch (error) {
      console.error("Error rejecting request:", error);
      alert("Failed to reject request. Please try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDownload = async (requestId) => {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      window.open(
        `${API_URL}/admin/request-forms/${requestId}/download/`,
        "_blank"
      );
    } catch (error) {
      console.error("Error downloading request form:", error);
      alert("Failed to download request form. Please try again.");
    }
  };

  const handleViewDetails = (form) => {
    setSelectedForm(form);
    setIsPopupOpen(true);
  };

  const closePopup = () => {
    setIsPopupOpen(false);
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "approved":
        return "bg-green-100 text-green-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      case "on_review":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-yellow-100 text-yellow-800";
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case "approved":
        return "Approved";
      case "rejected":
        return "Rejected";
      case "on_review":
        return "On Review";
      default:
        return "Pending";
    }
  };

  const handleActionClick = (action, formId) => {
    switch (action) {
      case 'review':
        setModalConfig({
          title: 'Confirm Review',
          message: 'Are you sure you want to mark this request for review?',
          action: () => handleReview(formId)
        });
        break;
      case 'approve':
        setModalConfig({
          title: 'Confirm Approval',
          message: 'Are you sure you want to approve this request?',
          action: () => handleApprove(formId)
        });
        break;
      case 'reject':
        setModalConfig({
          title: 'Confirm Rejection',
          message: 'Are you sure you want to reject this request?',
          action: () => handleReject(formId)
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

  if (filteredForms.length === 0) {
    return (
      <div className="bg-gray-100 p-6 rounded-md text-center">
        <p className="text-gray-600">No {filter.toLowerCase()} request forms found.</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Index Code
                </th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Client Name
                </th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Transaction Type
                </th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Date Submitted
                </th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredForms.map((form) => (
                <tr
                  key={form.id}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => handleViewDetails(form)}
                >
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
                      {form.user_name || "Unknown User"}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="text-sm text-gray-900">
                      {form.user_email || "Not specified"}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="text-sm text-gray-900">
                      {form.transaction_type || "Not specified"}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="text-sm text-gray-900">
                      {new Date(form.created_at).toLocaleDateString()}{" "}
                      {new Date(form.created_at).toLocaleTimeString()}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex justify-center space-x-2">
                      {form.status === "pending" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent row click event
                            handleActionClick('review', form.id);
                          }}
                          disabled={processingId === form.id}
                          className="text-blue-600 hover:text-blue-900 disabled:opacity-50"
                          title="Mark for Review"
                        >
                          {processingId === form.id ? (
                            <FaSpinner className="animate-spin" />
                          ) : (
                            <FaSearchPlus />
                          )}
                        </button>
                      )}

                      {form.status === "on_review" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent row click event
                            handleActionClick('approve', form.id);
                          }}
                          disabled={processingId === form.id}
                          className="text-green-600 hover:text-green-900 disabled:opacity-50"
                          title="Approve"
                        >
                          {processingId === form.id ? (
                            <FaSpinner className="animate-spin" />
                          ) : (
                            <FaCheck />
                          )}
                        </button>
                      )}

                      {(form.status === "pending" ||
                        form.status === "on_review") && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent row click event
                            handleActionClick('reject', form.id);
                          }}
                          disabled={processingId === form.id}
                          className="text-red-600 hover:text-red-900 disabled:opacity-50"
                          title="Reject"
                        >
                          {processingId === form.id ? (
                            <FaSpinner className="animate-spin" />
                          ) : (
                            <FaTimes />
                          )}
                        </button>
                      )}

                      {form.status === "approved" && (
                        <span className="text-gray-400">
                          Approved by: {form.approved_by || "Admin"}
                        </span>
                      )}

                      {form.status === "rejected" && (
                        <span className="text-gray-400">Rejected</span>
                      )}

                      {form.status === "approved" && form.pdf_file && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent row click event
                            handleDownload(form.id);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                          title="Download PDF"
                        >
                          <FaDownload />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Shapefile Detail Popup */}
        <ShapefileDetailPopup
          isOpen={isPopupOpen}
          onClose={closePopup}
          requestFormId={selectedForm?.id}
          onDownload={handleDownload}
        />
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={confirmAction}
        title={modalConfig.title}
        message={modalConfig.message}
      />
    </>
  );
};

export default RequestFormsList;
