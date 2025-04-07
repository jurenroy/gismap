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
  FaFilePdf,
} from "react-icons/fa";
import ShapefileDetailPopup from "./ShapefileDetailPopup";
import ConfirmationModal from "./ConfirmationModal";
import { toast, Toaster } from "react-hot-toast";

const RequestFormsList = ({
  filter = "Pending",
  showSuccessModal,
  setShowSuccessModal,
  successMessage,
  setSuccessMessage,
  activityLogs,
  setActivityLogs,
  addActivityLog,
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
    showTextInput: false,
    textInputLabel: "",
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadingPdf, setUploadingPdf] = useState(null);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfModalConfig, setPdfModalConfig] = useState({
    title: "",
    message: "",
    type: "success",
  });
  const [rejectionMessage, setRejectionMessage] = useState("");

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
    // First filter by status
    const statusFiltered = requestForms.filter(
      (form) =>
        form.status === filter.toLowerCase().replace(" ", "_") ||
        filter === "All"
    );

    // Then filter by search query
    const searchFiltered = statusFiltered.filter(
      (form) =>
        form.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        form.user_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        form.index_code?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    setFilteredForms(searchFiltered);
  }, [searchQuery, requestForms, filter]);

  useEffect(() => {
    setShowSuccessModal(false);
    setSuccessMessage("");
  }, [filter]);

  const fetchRequestForms = async () => {
    setLoading(true);
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");

      const response = await axios.get(`${API_URL}/admin/request-forms/`, {
        headers: {
          Authorization: `JWT ${token}`,
        },
      });

      console.log("Fetch response:", response.data); // Debug log

      // Map the response data to include review_documents and read status
      const mappedForms = response.data.request_forms.map((form) => ({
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
        review_documents: form.geo_hazard_certificates || [], // Use geo_hazard_certificates as review_documents
        is_read: form.is_read || false, // Use is_read from backend
        read_by: form.read_by || [], // Use read_by from backend
      }));

      setRequestForms(mappedForms);
      console.log("Mapped forms:", mappedForms); // Debug log
    } catch (error) {
      console.error("Error fetching request forms:", error);
      toast.error("Failed to fetch request forms");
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
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/review/`,
        {},
        { headers: { Authorization: `JWT ${token}` } }
      );
      if (response.status === 200) {
        const reviewer = response.data.reviewer;
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? { ...form, status: "on_review", reviewer }
              : form
          )
        );
        handleActionSuccess("Request form marked for review successfully");
      }
    } catch (error) {
      console.error("Error reviewing request form:", error);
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
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/approve/`,
        {},
        { headers: { Authorization: `JWT ${token}` } }
      );
      if (response.status === 200) {
        const approver = response.data.approver;
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? { ...form, status: "approved", approver }
              : form
          )
        );
        handleActionSuccess("Request form approved successfully");
      }
    } catch (error) {
      console.error("Error approving request form:", error);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId, message) => {
    if (!message?.trim()) {
      toast.error("Please provide a rejection message");
      return;
    }

    setProcessingId(requestId);
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      if (!token) {
        toast.error("Authentication token not found");
        return;
      }

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/reject/`,
        { rejection_message: message },
        { headers: { Authorization: `JWT ${token}` } }
      );

      if (response.status === 200) {
        const rejecter = response.data.rejecter;
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? {
                  ...form,
                  status: "rejected",
                  rejected_by: rejecter,
                  rejection_message: message,
                }
              : form
          )
        );
        handleActionSuccess("Request form rejected successfully");
        handleCloseModal(); // Close the modal after successful rejection
        await fetchRequestForms(); // Refresh the list to get updated data
      }
    } catch (error) {
      console.error("Error rejecting request form:", error);
      if (error.response?.status === 401) {
        toast.error("Your session has expired. Please log in again.");
      } else {
        toast.error(
          error.response?.data?.error || "Failed to reject request form"
        );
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

  const handleViewDetails = async (form) => {
    try {
      // Mark form as read
      const token = localStorage.getItem("staffAccessToken") || localStorage.getItem("adminAccessToken");
      await axios.post(
        `${API_URL}/unread-forms/${form.id}/`,  
        {},  
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Update local state
      setRequestForms((prevForms) =>
        prevForms.map((f) =>
          f.id === form.id
            ? {
                ...f,
                read_by: [
                  ...(f.read_by || []),
                  localStorage.getItem("staffUserId") || localStorage.getItem("adminUserId"),  
                ],
              }
            : f
        )
      );

      // Show form details
      setSelectedForm(form);
      setIsPopupOpen(true);
    } catch (error) {
      console.error("Error marking form as read:", error);
      // Still show the form even if marking as read fails
      setSelectedForm(form);
      setIsPopupOpen(true);
    }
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
        return `Approved (By: ${
          form.approved_by?.name || form.approved_by_name || "Unknown Staff"
        })`;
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
          message: "Are you sure you want to review this request?",
          action: () => handleReview(formId),
          showTextInput: false,
        });
        setShowConfirmModal(true);
        break;
      case "approve":
        setModalConfig({
          title: "Confirm Approval",
          message: "Are you sure you want to approve this request?",
          action: () => handleApprove(formId),
          showTextInput: false,
        });
        setShowConfirmModal(true);
        break;
      case "reject":
        setModalConfig({
          title: "Confirm Rejection",
          message: "Please provide a reason for rejection:",
          action: (message) => handleReject(formId, message),
          showTextInput: true,
          textInputLabel: "Rejection Message",
        });
        setShowConfirmModal(true);
        break;
      default:
        break;
    }
  };

  const handleCloseModal = () => {
    setShowConfirmModal(false);
    setModalConfig({
      title: "",
      message: "",
      action: null,
      showTextInput: false,
      textInputLabel: "",
    });
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handlePdfUpload = async (event, formId) => {
    event.stopPropagation();
    const file = event.target.files[0];

    if (!file) {
      toast.error("Please select a PDF file to upload");
      return;
    }

    if (file.type !== "application/pdf") {
      toast.error("Only PDF files are allowed");
      return;
    }

    setUploadingPdf(formId);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("document_type", "geohazard_certificate");

    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      const response = await axios.post(
        `${API_URL}/request-forms/${formId}/review-document/`,
        formData,
        {
          headers: {
            Authorization: `JWT ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      console.log("Upload response:", response.data); // Debug log

      if (response.status === 201) {
        toast.success(`Geohazard Certificate PDF uploaded successfully`);

        // Fetch all forms to ensure we have the latest data
        await fetchRequestForms();

        // Double check if the document was properly attached
        const updatedForm = requestForms.find((f) => f.id === formId);
        console.log("Updated form after fetch:", updatedForm);
        if (updatedForm?.review_documents?.length > 0) {
          console.log(
            "Review documents after update:",
            updatedForm.review_documents
          );
        } else {
          console.log("No review documents found after update");
        }
      }
    } catch (error) {
      console.error("Error uploading PDF:", error);
      console.error("Error response:", error.response?.data); // Debug log
      let errorMessage = "Failed to upload PDF";

      if (error.response) {
        if (error.response.data && error.response.data.error) {
          errorMessage = error.response.data.error;
        } else if (error.response.status === 404) {
          errorMessage = "Request form not found";
        } else if (error.response.status === 403) {
          errorMessage = "You don't have permission to upload PDFs";
        }
      } else if (error.request) {
        errorMessage = "Server is not responding. Please try again later";
      }

      toast.error(errorMessage);
    } finally {
      setUploadingPdf(null);
      event.target.value = "";
    }
  };

  const handlePdfDownload = async (documentId) => {
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      const response = await axios.get(
        `${API_URL}/review-documents/${documentId}/download/`,
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
          responseType: "blob",
        }
      );

      // Create blob link to download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "geohazard-certificate.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();

      // Refresh the request forms data to get updated opened_at status
      fetchRequestForms();
    } catch (error) {
      console.error("Error downloading PDF:", error);
      toast.error("Failed to download PDF. Please try again.");
    }
  };

  return (
    <div className="relative">
      <Toaster position="top-right" />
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

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={handleCloseModal}
        onConfirm={(inputValue) => {
          if (modalConfig.action) {
            modalConfig.action(inputValue);
          }
          handleCloseModal();
        }}
        title={modalConfig.title}
        message={modalConfig.message}
        showTextInput={modalConfig.showTextInput}
        textInputLabel={modalConfig.textInputLabel}
      />

      {/* Success Modal */}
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
                  <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredForms.map((form) => (
                  <tr
                    key={form.id}
                    className={`hover:bg-gray-50 cursor-pointer transition-colors duration-150 ${
                      !form.read_by?.includes(
                        localStorage.getItem("adminUserId")
                      )
                        ? "bg-blue-50 font-medium"
                        : "bg-white"
                    }`}
                    onClick={() => handleViewDetails(form)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <span
                          className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(
                            form.status
                          )}`}
                        >
                          {getStatusDisplay(form)}
                        </span>
                        {!form.read_by?.includes(
                          localStorage.getItem("adminUserId")
                        ) && (
                          <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold text-white bg-red-500 rounded-full">
                            New
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div
                        className={`text-sm ${
                          !form.read_by?.includes(
                            localStorage.getItem("adminUserId")
                          )
                            ? "text-blue-700"
                            : "text-gray-900"
                        }`}
                      >
                        {form.index_code}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div
                        className={`text-sm ${
                          !form.read_by?.includes(
                            localStorage.getItem("adminUserId")
                          )
                            ? "text-blue-700"
                            : "text-gray-900"
                        }`}
                      >
                        {form.user_name || "Unknown User"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div
                        className={`text-sm ${
                          !form.read_by?.includes(
                            localStorage.getItem("adminUserId")
                          )
                            ? "text-blue-700"
                            : "text-gray-900"
                        }`}
                      >
                        {form.user_email || "Not specified"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div
                        className={`text-sm ${
                          !form.read_by?.includes(
                            localStorage.getItem("adminUserId")
                          )
                            ? "text-blue-700"
                            : "text-gray-900"
                        }`}
                      >
                        {form.transaction_type || "Not specified"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div
                        className={`text-sm ${
                          !form.read_by?.includes(
                            localStorage.getItem("adminUserId")
                          )
                            ? "text-blue-700"
                            : "text-gray-900"
                        }`}
                      >
                        {new Date(form.created_at).toLocaleString("en-US", {
                          year: "numeric",
                          month: "long",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className="flex justify-center space-x-2">
                        {form.status === "pending" && (
                          <button
                            key={`review-${form.id}`}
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
                          <>
                            <button
                              key={`approve-${form.id}`}
                              onClick={(e) => {
                                e.stopPropagation(); // Prevent row click event
                                console.log("Form data:", form); // Debug log
                                console.log(
                                  "Geo hazard certificates:",
                                  form.geo_hazard_certificates
                                ); // Debug log
                                const hasGeohazardCert =
                                  form.geo_hazard_certificates &&
                                  form.geo_hazard_certificates.length > 0;
                                console.log(
                                  "Has geohazard certificate:",
                                  hasGeohazardCert
                                ); // Debug log
                                if (!hasGeohazardCert) {
                                  toast.error(
                                    "Please upload the Geohazard Certificate PDF before approving"
                                  );
                                  return;
                                }
                                handleActionClick("approve", form.id);
                              }}
                              disabled={
                                !form.geo_hazard_certificates ||
                                form.geo_hazard_certificates.length === 0 ||
                                processingId === form.id
                              }
                              className={`${
                                form.geo_hazard_certificates &&
                                form.geo_hazard_certificates.length > 0
                                  ? "text-green-600 hover:text-green-900"
                                  : "text-gray-400"
                              } disabled:opacity-50 cursor-pointer`}
                              title={
                                form.geo_hazard_certificates &&
                                form.geo_hazard_certificates.length > 0
                                  ? "Approve"
                                  : "Upload Geohazard Certificate PDF first"
                              }
                            >
                              {processingId === form.id ? (
                                <FaSpinner className="animate-spin" />
                              ) : (
                                <FaCheck />
                              )}
                            </button>
                            <button
                              key={`reject-${form.id}`}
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
                          </>
                        )}

                        {form.status === "approved" && (
                          <span className="text-gray-400">
                            {form.geo_hazard_certificates?.length > 0
                              ? form.geo_hazard_certificates[0].opened_at
                                ? `Opened: ${new Date(
                                    form.geo_hazard_certificates[0].opened_at
                                  ).toLocaleString("en-US", {
                                    year: "numeric",
                                    month: "long",
                                    day: "2-digit",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}`
                                : "Not Yet Opened"
                              : "Pending Certificate"}
                          </span>
                        )}

                        {form.status === "rejected" && (
                          <div className="mt-2">
                            <p className="text-sm text-red-500 font-semibold">
                              Rejected
                            </p>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className="flex justify-center space-x-2">
                        {form.status === "on_review" && (
                          <label
                            className="cursor-pointer mx-1"
                            title="Upload Review PDF"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="file"
                              accept=".pdf"
                              className="hidden"
                              onChange={(e) => handlePdfUpload(e, form.id)}
                            />
                            {uploadingPdf === form.id ? (
                              <FaSpinner className="animate-spin text-blue-500" />
                            ) : (
                              <p className="text-blue-500 hover:text-blue-700">
                                Upload PDF
                              </p>
                            )}
                          </label>
                        )}
                        {form.review_documents?.map((doc) => (
                          <button
                            key={`download-${doc.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePdfDownload(doc.id);
                            }}
                            className="mx-1"
                            title={`Download ${
                              doc.document_type === "geohazard_certificate"
                                ? "Geohazard Certificate"
                                : "Rejection"
                            } PDF`}
                          >
                            {/* button unta para sa review file for staff side to see if sakto ba ang file na upload <FaDownload className={`${doc.document_type === 'geohazard_certificate' ? 'text-blue-500' : 'text-red-500'} hover:opacity-80`} /> */}
                          </button>
                        ))}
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
