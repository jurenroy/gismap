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
  FaCheckCircle,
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
    title: "",
    message: "",
    action: null,
  });
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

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
  }, [filter]);

  useEffect(() => {
    if (filter === "All") {
      setFilteredForms(requestForms);
    } else {
      const status = filter.toLowerCase().replace(" ", "_");
      setFilteredForms(requestForms.filter((form) => form.status === status));
    }
  }, [requestForms]);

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

      console.log("Raw response data:", response.data.request_forms);

      // Transform the data to include reviewer and approver information
      const formsWithInfo = response.data.request_forms.map((form) => {
        console.log("Form data:", form);
        console.log(`Form ${form.id} approval info:`, {
          status: form.status,
          approved_by: form.approved_by,
          approved_by_id: form.approved_by_id,
          approved_by_name: form.approved_by_name,
          approved_by_username: form.approved_by_username,
          reviewed_by: form.reviewed_by,
          reviewing_staff_id: form.reviewing_staff_id,
          reviewing_staff_name: form.reviewing_staff_name,
          reviewing_staff_username: form.reviewing_staff_username,
          rejected_by: form.rejected_by,
          rejected_by_id: form.rejected_by_id,
          rejected_by_name: form.rejected_by_name,
          rejected_by_username: form.rejected_by_username,
        });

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

      console.log("Transformed forms:", formsWithInfo);
      setRequestForms(formsWithInfo);
    } catch (error) {
      console.error("Error fetching request forms:", error);
      if (error.response) {
        console.log("Error response:", error.response);
        console.log("Error status:", error.response.status);
        console.log("Error data:", error.response.data);
      }
      setError("Failed to load request forms. Please try again.");
    } finally {
      setLoading(false);
    }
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

      console.log("Sending review request:", {
        url: `${API_URL}/admin/request-forms/${requestId}/review/`,
      });

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/review/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      console.log("Review response:", response.data);

      if (response.status === 200) {
        const reviewer = response.data.reviewer;
        console.log("Setting reviewer info:", reviewer);

        // Update the local state with the reviewer information from the response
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
        setSuccessMessage("Request form marked for review successfully");
        setShowSuccessModal(true);
      }
    } catch (error) {
      console.error("Error marking request for review:", error);
      if (error.response?.data) {
        console.log("Error details:", error.response.data);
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

      console.log("Sending approval request for form:", requestId);
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/approve/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      console.log("Approval response:", response.data);

      if (response.status === 200) {
        const approver = response.data.approver;
        console.log("Setting approver info:", approver);

        // Update the local state with the approver information from the response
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
        setSuccessMessage("Request form approved successfully");
        setShowSuccessModal(true);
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

      console.log("Sending approval request for form:", requestId);
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/reject/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      console.log("Reject response:", response.data);

      if (response.status === 200) {
        const rejecter = response.data.rejecter;
        console.log("Setting rejecter info:", rejecter);

        // Update the local state with the rejecter information from the response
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
                  rejected_by_id: rejecter.staff_id,
                  rejected_by_name: rejecter.staff_name,
                  rejected_by_username: rejecter.staff_username,
                }
              : form
          )
        );
        setSuccessMessage("Request form rejected successfully");
        setShowSuccessModal(true);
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
        <p className="text-gray-600">
          No {filter.toLowerCase()} request forms found.
        </p>
      </div>
    );
  }

  return (
    <>
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 transition-opacity duration-300 ease-in-out">
          <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4 shadow-lg transform transition-all duration-300 ease-in-out relative">
            <button
              onClick={() => {
                setShowSuccessModal(false);
                setSuccessMessage("");
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-500 transition-colors"
            >
              <FaTimes className="text-xl" />
            </button>
            <div className="mb-4">
              <FaCheckCircle className="text-green-500 text-6xl mx-auto" />
            </div>
            <div className="">
              <p className="text-center text-gray-700 font-medium text-lg leading-relaxed">
                {successMessage}
              </p>
            </div>
          </div>
        </div>
      )}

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

                        {(form.status === "pending" ||
                          form.status === "on_review") && (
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
                          <span className="text-gray-400">
                            Approved
                          </span>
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
