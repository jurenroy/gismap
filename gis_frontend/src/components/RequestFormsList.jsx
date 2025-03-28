import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../constants";
import {
  FaDownload,
  FaFileAlt,
  FaCheck,
  FaTimes,
  FaSpinner,
  FaEye,
  FaSearchPlus,
  FaCheckCircle,
  FaSearch,
} from "react-icons/fa";
import ShapefileDetailPopup from "./ShapefileDetailPopup";
import ConfirmationModal from "./ConfirmationModal";

const RequestFormsList = ({
  filter = "Pending",
  showSuccessModal,
  setShowSuccessModal,
  successMessage,
  setSuccessMessage,
}) => {
  const [requestForms, setRequestForms] = useState([]);
  const [filteredForms, setFilteredForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [selectedForm, setSelectedForm] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    action: null,
  });
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const token =
      localStorage.getItem("staffAccessToken") ||
      localStorage.getItem("adminAccessToken");
    if (!token) {
      setError("No staff/admin authentication token found");
      setLoading(false);
      return;
    }

    fetchRequestForms();
  }, []);

  useEffect(() => {
    if (filter === "All") {
      setFilteredForms(requestForms);
    } else {
      const status = filter.toLowerCase().replace(" ", "_");
      setFilteredForms(requestForms.filter((form) => form.status === status));
    }
  }, [filter, requestForms]);

  useEffect(() => {
    setShowSuccessModal(false);
    setSuccessMessage("");
  }, [filter]);

  useEffect(() => {
    const filtered = requestForms.filter(
      (form) =>
        form.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        form.user_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        form.index_code?.toLowerCase().includes(searchQuery.toLowerCase())
    );
    setFilteredForms(filtered);
  }, [searchQuery, requestForms]);

  const fetchRequestForms = async () => {
    setLoading(true);
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      if (!token) {
        throw new Error("No staff/admin authentication token found");
      }

      const response = await axios.get(`${API_URL}/admin/request-forms/`, {
        headers: {
          Authorization: `JWT ${token}`,
        },
      });

      const formsWithInfo = response.data.request_forms.map((form) => {
        return {
          ...form,
          reviewer:
            form.status === "on_review"
              ? {
                  id: form.reviewing_staff_id,
                  name: form.reviewing_staff_name || "Unknown Staff",
                  username: form.reviewing_staff_username,
                }
              : null,
          approver:
            form.status === "approved"
              ? {
                  id: form.approved_by_id,
                  name: form.approved_by_name || "Unknown Staff",
                  username: form.approved_by_username,
                }
              : null,
          rejected_by:
            form.status === "rejected"
              ? {
                  id: form.rejected_by_id,
                  name: form.rejected_by_name || "Unknown Staff",
                  username: form.rejected_by_username,
                }
              : null,
        };
      });

      setRequestForms(formsWithInfo);
    } catch (error) {
      console.error("Error fetching request forms:", error);
      if (error.response) {
        console.error("Error response:", error.response.data);
      }
      setError("Failed to load request forms. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleActionSuccess = (message) => {
    setSuccessMessage(message);
    setShowSuccessModal(true);
    setTimeout(() => {
      setShowSuccessModal(false);
      setSuccessMessage("");
    }, 2000);
  };

  const handleReview = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      if (!token) {
        throw new Error("No staff/admin authentication token found");
      }

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/review/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      if (response.status === 200) {
        const reviewer = response.data.reviewer;
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? {
                  ...form,
                  status: "on_review",
                  reviewer: {
                    id: reviewer.staff_id,
                    name: reviewer.staff_name,
                    username: reviewer.staff_username,
                  },
                }
              : form
          )
        );
        handleActionSuccess("Request form marked for review successfully");
      }
    } catch (error) {
      console.error("Error reviewing request form:", error);
      if (error.response) {
        console.error("Error response:", error.response.data);
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleApprove = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      if (!token) {
        throw new Error("No staff/admin authentication token found");
      }

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/approve/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      if (response.status === 200) {
        const approver = response.data.approver;
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? {
                  ...form,
                  status: "approved",
                  approver: {
                    id: approver.staff_id,
                    name: approver.staff_name,
                    username: approver.staff_username,
                  },
                }
              : form
          )
        );
        handleActionSuccess("Request form approved successfully");
      }
    } catch (error) {
      console.error("Error approving request form:", error);
      if (error.response) {
        console.error("Error response:", error.response.data);
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      if (!token) {
        throw new Error("No staff/admin authentication token found");
      }

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/reject/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      if (response.status === 200) {
        const rejecter = response.data.rejecter;
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? {
                  ...form,
                  status: "rejected",
                  rejected_by: {
                    id: rejecter.staff_id,
                    name: rejecter.staff_name,
                    username: rejecter.staff_username,
                  },
                }
              : form
          )
        );
        handleActionSuccess("Request form rejected successfully");
      }
    } catch (error) {
      console.error("Error rejecting request form:", error);
      if (error.response) {
        console.error("Error response:", error.response.data);
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleDownload = async (requestId) => {
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      if (!token) {
        throw new Error("Authentication token not found");
      }

      window.open(
        `${API_URL}/admin/request-forms/${requestId}/download/`,
        "_blank"
      );
    } catch (error) {
      console.error("Error downloading request form:", error);
    }
  };

  const handleViewDetails = (form) => {
    setSelectedForm(form);
    setIsPopupOpen(true);
  };

  const closePopup = () => {
    setIsPopupOpen(false);
  };

  const getStatusDisplay = (form) => {
    switch (form.status) {
      case "pending":
        return "Pending";
      case "on_review":
        return `On Review (By: ${form.reviewer?.name || "Unknown"})`;
      case "approved":
        return `Approved (By: ${form.approver?.name || "Unknown Staff"})`;
      case "rejected":
        return `Rejected (By: ${form.rejected_by?.name || "Unknown Staff"})`;
      default:
        return form.status;
    }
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
      case "review":
        setModalConfig({
          title: "Confirm Review",
          message: "Are you sure you want to mark this request for review?",
          action: () => handleReview(formId),
        });
        break;
      case "approve":
        setModalConfig({
          title: "Confirm Approval",
          message: "Are you sure you want to approve this request?",
          action: () => handleApprove(formId),
        });
        break;
      case "reject":
        setModalConfig({
          title: "Confirm Rejection",
          message: "Are you sure you want to reject this request?",
          action: () => handleReject(formId),
        });
        break;
      default:
        return;
    }
    setShowConfirmModal(true);
  };

  const confirmAction = async () => {
    if (modalConfig.action) {
      await modalConfig.action();
    }
    setShowConfirmModal(false);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  return (
    <div className="relative">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center space-x-2">
          <FaFileAlt className="text-xl sm:text-2xl text-[#213555]" />
          <h2 className="text-xl sm:text-2xl font-semibold text-[#213555]">
            Request Forms
          </h2>
        </div>
        <div className="relative transition-all duration-300">
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search by name, email, or index code"
            className="w-80 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
          />
          <FaSearch className="absolute right-3 top-3 text-gray-400 transition-all duration-300" />
        </div>
      </div>

      {showSuccessModal && (
        <div className="fixed inset-0 flex items-center justify-center z-[60]">
          <div className="fixed inset-0 bg-black opacity-30"></div>
          <div className="bg-white rounded-lg p-6 relative z-[70] max-w-md w-full mx-4">
            <div className="flex items-center justify-center mb-4 text-green-600">
              <FaCheckCircle className="text-4xl" />
            </div>
            <h3 className="text-lg font-medium text-center mb-4">
              {successMessage}
            </h3>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={confirmAction}
        title={modalConfig.title}
        message={modalConfig.message}
      />

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <FaSpinner className="animate-spin text-4xl text-[#213555]" />
        </div>
      ) : error ? (
        <div className="bg-red-100 text-red-700 p-4 rounded-md">{error}</div>
      ) : filteredForms.length === 0 ? (
        <div className="bg-gray-100 p-6 rounded-md text-center">
          <p className="text-gray-600">
            No {filter.toLowerCase()} request forms found.
          </p>
        </div>
      ) : (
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
                        {getStatusDisplay(form)}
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
                              handleActionClick("review", form.id);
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
                              handleActionClick("approve", form.id);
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

                        {form.status === "on_review" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation(); // Prevent row click event
                              handleActionClick("reject", form.id);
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
                          <span className="text-gray-400">Approved</span>
                        )}

                        {form.status === "rejected" && (
                          <span className="text-gray-400">Rejected</span>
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
      )}
    </div>
  );
};

export default RequestFormsList;
