import React, { useState, useEffect } from "react";
import axios from "axios";
import { toast, Toaster } from "react-hot-toast";
import {
  FaFileAlt,
  FaSearch,
  FaSpinner,
  FaCheckCircle,
  FaCheck,
  FaTimes,
  FaEnvelope,
  FaEnvelopeOpen,
  FaEllipsisV,
} from "react-icons/fa";
import { API_URL } from "../constants";
import ShapefileDetailPopup from "./ShapefileDetailPopup";
import ConfirmationModal from "./ConfirmationModal";
import Switch from "react-switch";

const StaffRequestFormsList = () => {
  // State management
  const [requestForms, setRequestForms] = useState([]);
  const [filteredForms, setFilteredForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("Under Review");
  const [rejectionReason, setRejectionReason] = useState("");

  // UI state
  const [processingId, setProcessingId] = useState(null);
  const [selectedForm, setSelectedForm] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const dropdownPosition = React.useRef({ x: 0, y: 0 });

  // Modal configuration
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    action: null,
    showTextInput: false,
    textInputLabel: "",
    confirmButtonLabel: "Confirm",
  });

  // --- Helper Functions ---
  const getCurrentUserId = () => {
    const token = localStorage.getItem("staffAccessToken");
    if (!token) return null;
    try {
      const tokenParts = token.split(".");
      if (tokenParts.length !== 3) return null;
      const payload = JSON.parse(atob(tokenParts[1]));
      return payload.user_id;
    } catch {
      return null;
    }
  };

  // --- Data Fetching ---
  const fetchRequestForms = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("staffAccessToken");
      if (!token) {
        setError("No access token found");
        return;
      }

      const response = await axios.get(`${API_URL}/staff/request-forms/`, {
        headers: { Authorization: `JWT ${token}` },
      });

      const forms = response.data.request_forms || response.data || [];
      const currentUserId = getCurrentUserId();
      const mappedForms = forms.map((form) => ({
        ...form,
        is_read:
          Array.isArray(form.read_by) &&
          currentUserId &&
          form.read_by.includes(currentUserId),
      }));

      setRequestForms(mappedForms);
      setError(null);
    } catch (error) {
      setError("Failed to fetch request forms");
      toast.error("Failed to fetch request forms");
    } finally {
      setLoading(false);
    }
  };

  // --- Effects ---
  useEffect(() => {
    fetchRequestForms();
  }, []);

  // --- Status Helpers ---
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

  const getStatusDisplay = (status) => {
    switch (status) {
      case "on_review":
        return "Under Review";
      case "approved":
        return "Approved";
      case "rejected":
        return "Disapproved";
      default:
        return status;
    }
  };

  useEffect(() => {
    // Filter by status then by search
    let statusFiltered = requestForms;
    const statusMap = {
      "Under Review": "on_review",
      "Approved": "approved",
      "Disapproved": "rejected",
    };
    if (filter !== "All") {
      statusFiltered = requestForms.filter(
        (form) => form.status === statusMap[filter]
      );
    }

    const searchFiltered = statusFiltered.filter((form) => {
      const query = searchQuery.toLowerCase();
      const createdAt = new Date(form.created_at);
      const createdAtString = createdAt
        .toLocaleString("en-US", {
          year: "numeric",
          month: "long",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
        .toLowerCase();
      const isoDateString = createdAt.toISOString().slice(0, 10);

      return (
        form.user_name?.toLowerCase().includes(query) ||
        form.user_email?.toLowerCase().includes(query) ||
        form.index_code?.toLowerCase().includes(query) ||
        form.transaction_type?.toLowerCase().includes(query) ||
        form.municipal?.toLowerCase().includes(query) ||
        createdAtString.includes(query) ||
        isoDateString.includes(query)
      );
    });

    setFilteredForms(searchFiltered);
  }, [searchQuery, requestForms, filter]);

  const handleAction = async (action, formId) => {
    switch (action) {
      case "review": {
        // Only admins can assign staff
        const token =
          localStorage.getItem("adminAccessToken") ||
          localStorage.getItem("staffAccessToken");
        axios
          .get(`${API_URL}/staff/list/`, {
            headers: { Authorization: `JWT ${token}` },
          })
          .then((res) => {
            // The backend may return either an array or an object with .staff
            const staffArr = Array.isArray(res.data)
              ? res.data
              : res.data.staff || [];
            const filteredStaff = staffArr.filter((user) => user.role_id === 2);
            setStaffList(filteredStaff);
            setSelectedStaffId("");
            setModalConfig({
              title: "Assign Staff Reviewer",
              message:
                "Select a staff member to assign this request for review:",
              action: (staffId) => handleReview(formId, staffId),
              showTextInput: false,
              staffDropdown: true,
            });
            setShowConfirmModal(true);
          })
          .catch(() => {
            setStaffList([]);
            setModalConfig({
              title: "Assign Staff Reviewer",
              message: "Failed to fetch staff list. Please try again.",
              action: null,
              showTextInput: false,
              staffDropdown: false,
            });
            setShowConfirmModal(true);
          });
        break;
      }
      case "approve":
        setModalConfig({
          title: "Upload Geohazard Certificate",
          message:
            "Please select the Geohazard Certificate PDF files to approve this request.",
          action: async (_, files) => {
            if (!files || files.length === 0) {
              toast.error("Please select at least one PDF file");
              return;
            }

            try {
              setProcessingId(formId);
              const token =
                localStorage.getItem("staffAccessToken") ||
                localStorage.getItem("adminAccessToken");

              // Upload all selected PDFs
              const formData = new FormData();
              for (const file of files) {
                formData.append("files[]", file);
              }
              formData.append("document_type", "geohazard_certificate");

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

              // Then approve the request
              await handleApprove(formId);
              toast.success(
                `Successfully uploaded ${files.length} file(s) and approved request`
              );
              setShowConfirmModal(false); // Close the modal after success

              // Refresh the request forms to show new certificates
              fetchRequestForms();
            } catch (error) {
              const errorMessage =
                error.response?.data?.error ||
                error.response?.data?.detail ||
                "Failed to upload PDF. Please try again.";
              toast.error(errorMessage);
            } finally {
              setProcessingId(null);
            }
          },
          showTextInput: false,
          showFileUpload: true,
          confirmButtonLabel: "Upload & Approve",
        });
        setShowConfirmModal(true);
        break;
      
      case "replace_certificate":
        setModalConfig({
          title: "Replace Geohazard Certificate",
          message:
            "Please select the new Geohazard Certificate PDF files to replace the existing ones.",
          action: async (_, files) => {
            if (!files || files.length === 0) {
              toast.error("Please select at least one PDF file");
              return;
            }

            try {
              setProcessingId(formId);
              const token =
                localStorage.getItem("staffAccessToken") ||
                localStorage.getItem("adminAccessToken");

              // Upload all selected PDFs with replace flag
              const formData = new FormData();
              for (const file of files) {
                formData.append("files[]", file);
              }
              formData.append("document_type", "geohazard_certificate");
              formData.append("replace_existing", "true"); // Add flag to replace existing certificates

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

              toast.success(
                `Successfully replaced certificate with ${files.length} new file(s)`
              );
              setShowConfirmModal(false); // Close the modal after success

              // Refresh the request forms to show new certificates
              fetchRequestForms();
            } catch (error) {
              const errorMessage =
                error.response?.data?.error ||
                error.response?.data?.detail ||
                "Failed to replace PDF. Please try again.";
              toast.error(errorMessage);
            } finally {
              setProcessingId(null);
            }
          },
          showTextInput: false,
          showFileUpload: true,
          confirmButtonLabel: "Replace Certificate",
        });
        setShowConfirmModal(true);
        break;
      case "reject":
        setModalConfig({
          title: "Confirm Disapproval",
          message: "Please provide a reason for disapproval:",
          action: (message) => handleReject(formId, message),
          showTextInput: true,
          textInputLabel: "Disapproval Message",
        });
        setShowConfirmModal(true);
        break;
      default:
        break;
    }
  };

  const handleCertificateToggle = async (documentId) => {
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");

      // Get current state from localStorage or default to false
      const currentState =
        localStorage.getItem(`certificate_${documentId}_enabled`) === "true";

      // New state is opposite of current
      const newState = !currentState;

      // Update localStorage and UI immediately
      localStorage.setItem(`certificate_${documentId}_enabled`, newState);

      const updateFormState = (prevForms) =>
        prevForms.map((form) =>
          form.geo_hazard_certificates?.some((cert) => cert.id === documentId)
            ? {
                ...form,
                geo_hazard_certificates: form.geo_hazard_certificates.map(
                  (cert) =>
                    cert.id === documentId
                      ? { ...cert, is_enabled: newState }
                      : cert
                ),
              }
            : form
        );

      setRequestForms((prev) => updateFormState(prev));
      setFilteredForms((prev) => updateFormState(prev));

      // Show optimistic toast
      toast.success(newState ? "Certificate enabled" : "Certificate disabled");

      // Make the API call
      const response = await axios.post(
        `${API_URL}/geohazard-certificates/${documentId}/toggle/`,
        {},
        {
          headers: {
            Authorization: `JWT ${token}`,
          },
        }
      );

      if (response.status === 200) {
        const updatedCertificate = response.data;

        // If server state doesn't match our local state, revert
        if (updatedCertificate.is_enabled !== newState) {
          // Update localStorage and UI to match server
          localStorage.setItem(
            `certificate_${documentId}_enabled`,
            updatedCertificate.is_enabled
          );

          const revertFormState = (prevForms) =>
            prevForms.map((form) =>
              form.geo_hazard_certificates?.some(
                (cert) => cert.id === documentId
              )
                ? {
                    ...form,
                    geo_hazard_certificates: form.geo_hazard_certificates.map(
                      (cert) =>
                        cert.id === documentId
                          ? {
                              ...cert,
                              is_enabled: updatedCertificate.is_enabled,
                            }
                          : cert
                    ),
                  }
                : form
            );

          setRequestForms((prev) => revertFormState(prev));
          setFilteredForms((prev) => revertFormState(prev));

          // Show revert toast
          toast.info("Reverting to server state");
        }
      }
    } catch (error) {
      toast.error("Failed to update certificate status");
    }
  };

  const handleActionClick = async (formId, action) => {
    handleAction(action, formId);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleApprove = async (requestId) => {
    setProcessingId(requestId);
    try {
      const token = localStorage.getItem("staffAccessToken");
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/approve/`,
        {},
        { headers: { Authorization: `JWT ${token}` } }
      );
      if (response.status === 200) {
        setSuccessMessage("Request form approved successfully");
        setShowSuccessModal(true);
        fetchRequestForms();
      }
    } catch (error) {
      toast.error("Failed to approve request form");
    } finally {
      setProcessingId(null);
      setShowConfirmModal(false);
    }
  };

  const handleReject = async (requestId, message) => {
    if (!message?.trim()) {
      toast.error("Please provide a disapproval reason");
      return;
    }
    try {
      setProcessingId(requestId);
      const token = localStorage.getItem("staffAccessToken");

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/reject/`,
        { rejection_message: message },
        {
          headers: {
            Authorization: `JWT ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        }
      );

      if (response.status === 200) {
        await fetchRequestForms();
        setSuccessMessage("Request form rejected successfully");
        setShowSuccessModal(true);
        setShowConfirmModal(false);
      }
    } catch (error) {
      console.error("Reject error:", error);
      toast.error(
        error.response?.data?.error ||
          error.response?.data?.detail ||
          "Failed to disapprove request form"
      );
    } finally {
      setProcessingId(null);
    }
  };

  // --- UI Handlers ---
  const handleViewDetails = async (form) => {
    setSelectedForm(form);
    setIsPopupOpen(true);

    if (!form.is_read) {
      try {
        const token = localStorage.getItem("staffAccessToken");
        await axios.post(
          `${API_URL}/unread-forms/${form.id}/`,
          {},
          { headers: { Authorization: `JWT ${token}` } }
        );
        setRequestForms((prevForms) =>
          prevForms.map((f) => (f.id === form.id ? { ...f, is_read: true } : f))
        );
      } catch (error) {
        console.error("Failed to mark form as read:", error);
      }
    }
  };

  const handleDropdownClick = (formId, event) => {
    const rect = event.target.getBoundingClientRect();
    dropdownPosition.current = {
      x: rect.left - 192, // Position to the left (w-48 = 12rem = 192px)
      y: rect.top + rect.height,
    };
    setActiveDropdown(activeDropdown === formId ? null : formId);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        !event.target.closest(".dropdown-menu") &&
        !event.target.closest(".dropdown-trigger")
      ) {
        setActiveDropdown(null);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const handleReadUnread = (formId, isRead) => {
    try {
      const token = localStorage.getItem("staffAccessToken");
      axios.post(
        `${API_URL}/unread-forms/${formId}/`,
        {},
        { headers: { Authorization: `JWT ${token}` } }
      );
      setRequestForms((prevForms) =>
        prevForms.map((f) => (f.id === formId ? { ...f, is_read: !isRead } : f))
      );
    } catch (error) {
      console.error("Failed to mark form as read/unread:", error);
    }
  };

  // --- Popup Close Handler ---
  const handleClosePopup = () => {
    setIsPopupOpen(false);
    setSelectedForm(null);
  };

  const handleCloseModal = () => {
    setShowConfirmModal(false);
    setModalConfig({
      title: "",
      message: "",
      action: null,
      showTextInput: false,
      textInputLabel: "",
      showFileUpload: false,
      confirmButtonLabel: "Confirm",
    });
  };

  // Close success modal after a delay
  useEffect(() => {
    if (showSuccessModal) {
      const timer = setTimeout(() => {
        setShowSuccessModal(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [showSuccessModal]);

  return (
    <div className="relative mx-auto py-8">
      <Toaster position="top-right" />
      <div className="mb-6 flex justify-center">
        <div className="flex flex-wrap gap-4 p-4">
          {["Under Review", "Approved", "Disapproved", "All"].map((status) => {
            const statusMap = {
              "Under Review": "on_review",
              "Approved": "approved",
              "Disapproved": "rejected",
            };
            let count = 0;
            if (status === "All") {
              count = requestForms.filter((f) => !f.is_read).length;
            } else {
              count = requestForms.filter(
                (f) => f.status === statusMap[status] && !f.is_read
              ).length;
            }
            return (
              <div key={status} className="relative">
                <button
                  onClick={() => setFilter(status)}
                  className={`px-6 py-2 rounded-lg transition-all duration-300 ${
                    filter === status
                      ? "bg-[#213555] text-white shadow-md"
                      : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {status}
                  {count > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full z-10 min-w-[24px] text-center">
                      {count}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-2">
            <FaFileAlt className="text-xl sm:text-2xl text-[#213555]" />
            <h2 className="text-xl sm:text-2xl font-semibold text-[#213555]">
              Request Forms
            </h2>
          </div>
          <div className="flex items-center space-x-4">
            <div className="relative transition-all duration-300">
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search by name, email, index code, municipality, or date and time"
                className="w-96 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
              />
              <FaSearch className="absolute right-3 top-3 text-gray-400 transition-all duration-300" />
            </div>
          </div>
        </div>
        {activeDropdown !== null && (
          <div
            className="fixed z-50"
            style={{
              top: dropdownPosition.current.y,
              left: dropdownPosition.current.x,
            }}
          >
            <div className="dropdown-menu bg-white rounded-md shadow-lg py-1 w-48">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const form = filteredForms.find(
                    (f) => f.id === activeDropdown
                  );
                  if (form) {
                    handleReadUnread(form.id, form.is_read);
                  }
                  setActiveDropdown(null);
                }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center"
              >
                {filteredForms.find((f) => f.id === activeDropdown)?.is_read ? (
                  <>
                    <FaEnvelope className="mr-2" />
                    Mark as Unread
                  </>
                ) : (
                  <>
                    <FaEnvelopeOpen className="mr-2" />
                    Mark as Read
                  </>
                )}
              </button>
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
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Index Code
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Client Name
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Email
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Municipality
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Transaction Type
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Date Submitted
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Status Changed
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider"></th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredForms.map((form) => (
                    <tr
                      key={form.id}
                      onClick={() => handleViewDetails(form)}
                      className={`border-b hover:bg-gray-50 cursor-pointer ${
                        form.is_read ? "" : "font-semibold bg-gray-100"
                      } ${selectedForm?.id === form.id ? "bg-gray-200" : ""}`}
                    >
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <span
                            className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(
                              form.status
                            )}`}
                          >
                            {getStatusDisplay(form.status)}
                          </span>
                          {!form.is_read && (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold text-white bg-red-500 rounded-full">
                              New
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
                          }`}
                        >
                          {form.index_code}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
                          }`}
                        >
                          {form.user_name || "Unknown User"}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
                          }`}
                        >
                          {form.user_email || "Not specified"}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
                          }`}
                        >
                          {form.municipal || "Not specified"}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
                          }`}
                        >
                          {form.transaction_type || "Not specified"}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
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
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div
                          className={`text-sm ${
                            !form.is_read ? "text-black-700" : "text-gray-900"
                          }`}
                        >
                          {form.status === "pending"
                            ? "-"
                            : new Date(
                                form.status === "on_review"
                                  ? form.review_date
                                  : form.status === "approved"
                                  ? form.approved_at
                                  : form.status === "rejected"
                                  ? form.rejected_date
                                  : form.created_at
                              ).toLocaleString("en-US", {
                                year: "numeric",
                                month: "long",
                                day: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div className="flex justify-center space-x-2">
                          {form.status === "on_review" && (
                            <>
                              <button
                                key={`approve-${form.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleActionClick(form.id, "approve");
                                }}
                                disabled={processingId === form.id}
                                className="text-green-600 hover:text-green-900 disabled:opacity-50 cursor-pointer"
                                title="Approve"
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
                                  e.stopPropagation();
                                  handleActionClick(form.id, "reject");
                                }}
                                disabled={processingId === form.id}
                                className="text-red-600 hover:text-red-900 disabled:opacity-50"
                                title="Disapprove"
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
                            <div className="flex flex-col space-y-2">
                              <div className="flex items-center space-x-2">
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
                              </div>
                              
                              {/* Display certificate file names with replace button */}
                              {form.geo_hazard_certificates?.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  {form.geo_hazard_certificates.map((cert) => (
                                    <div key={cert.id} className="flex items-center space-x-2">
                                      <span className="text-xs text-gray-500 truncate max-w-[150px]" title={cert.file ? cert.file.split('/').pop() : 'Certificate'}>
                                        {cert.file ? cert.file.split('/').pop() : 'Certificate'}
                                      </span>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleActionClick(form.id, "replace_certificate");
                                        }}
                                        className="text-blue-600 hover:text-blue-900 text-xs bg-blue-100 px-2 py-1 rounded"
                                        title="Replace Certificate"
                                      >
                                        Replace
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {form.status === "rejected" && (
                            <div className="mt-2">
                              <p className="text-sm text-red-500 font-semibold">
                                Disapproved
                              </p>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-center">
                        <div className="flex justify-center items-center">
                          {form.geo_hazard_certificates?.length > 0 && (
                            <div
                              className="flex"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Switch
                                checked={
                                  localStorage.getItem(
                                    `certificate_${form.geo_hazard_certificates[0]?.id}_enabled`
                                  ) === "true"
                                }
                                onChange={() =>
                                  handleCertificateToggle(
                                    form.geo_hazard_certificates[0].id
                                  )
                                }
                                onColor="#34C759"
                                offColor="#dc3545"
                                handleDiameter={15}
                                width={35}
                                height={20}
                                className="react-switch"
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <div className="flex justify-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDropdownClick(form.id, e);
                            }}
                            className="dropdown-trigger text-gray-600 hover:text-gray-800 p-1 rounded-full hover:bg-gray-100"
                          >
                            <FaEllipsisV size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {/* Shapefile Detail Popup */}
        <ShapefileDetailPopup
          isOpen={isPopupOpen}
          onClose={handleClosePopup}
          requestFormId={selectedForm?.id}
        />

        {/* Confirmation Modal for Approve/Reject */}
        <ConfirmationModal
          isOpen={showConfirmModal}
          onClose={handleCloseModal}
          onConfirm={modalConfig.action}
          title={modalConfig.title}
          message={modalConfig.message}
          showTextInput={modalConfig.showTextInput}
          textInputLabel={modalConfig.textInputLabel}
          showFileUpload={modalConfig.showFileUpload}
          confirmButtonLabel={modalConfig.confirmButtonLabel}
        />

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
      </div>
    </div>
  );
};

export default StaffRequestFormsList;
