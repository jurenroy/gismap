import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
// --- Map dependencies ---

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
  FaTimesCircle,
  FaUpload,
  FaEllipsisV,
  FaEnvelope,
  FaEnvelopeOpen,
  FaUser,
} from "react-icons/fa";
import ShapefileDetailPopup from "./ShapefileDetailPopup";
import { toast, Toaster } from "react-hot-toast";
import ConfirmationModal from "./ConfirmationModal";
import StaffReassignmentModal from "./StaffReassignmentModal";
import Switch from "react-switch";

const RequestFormsList = ({
  showSuccessModal,
  setShowSuccessModal,
  successMessage,
  setSuccessMessage,
  activityLogs,
  setActivityLogs,
  addActivityLog,
  onStatusChange,
}) => {
  // --- Staff reassignment handler ---
  const handleReassignStaff = async (formId, staffId) => {
    try {
      // Ensure staffId is properly formatted (as a number if needed)
      const staffIdValue = parseInt(staffId, 10);
      
      if (!staffIdValue || isNaN(staffIdValue)) {
        toast.error("Invalid staff ID");
        return;
      }
      
      console.log("Sending reassignment request with:", { formId, staff_id: staffIdValue });
      
      const token = localStorage.getItem("adminAccessToken");
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${formId}/assign-staff/`,
        { staff_id: staffIdValue },
        { headers: { Authorization: `JWT ${token}` } }
      );
      
      console.log("Reassignment response:", response.data);
      toast.success("Staff reassigned successfully");
      await fetchRequestForms(); // refresh list
      setShowReassignModal(false);
    } catch (error) {
      console.error("Error reassigning staff:", error.response?.data || error.message || error);
      toast.error(`Failed to reassign staff: ${error.response?.data?.error || error.message || "Unknown error"}`);
    }
  };

  // --- Existing state and logic follows here ---
  const [filter, setFilter] = useState("Pending");
  // Mapping from tab display name to backend status value
  const filterToStatus = {
    "Pending": "pending",
    "Under Review": "on_review",
    "Approved": "approved",
    "Disapproved": "rejected",
    "All": null
  };

  const [requestForms, setRequestForms] = useState([]);
  const [filteredForms, setFilteredForms] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  // State for selected form and popup visibility
  const [selectedForm, setSelectedForm] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);

  // Open ShapefileDetailPopup for a given form and mark as read if needed
  const handleViewDetails = async (form) => {
    setSelectedForm(form);
    setIsPopupOpen(true);

    // If the form is not read, mark it as read
    if (!form.is_read) {
      try {
        const response = await axios.post(
          `${API_URL}/unread-forms/${form.id}/`,
          {},
          {
            headers: {
              Authorization: `Bearer ${
                localStorage.getItem("staffAccessToken") ||
                localStorage.getItem("adminAccessToken")
              }`,
            },
          }
        );

        if (response.status === 200) {
          // Update the form's read status in the local state
          setRequestForms((prevForms) =>
            prevForms.map((f) =>
              f.id === form.id ? { ...f, is_read: true } : f
            )
          );
        }
      } catch (error) {}
    }
  };

  // Close the popup and clear selected form
  const closePopup = () => {
    setIsPopupOpen(false);
    setSelectedForm(null);
  };

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [reassignFormId, setReassignFormId] = useState(null);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    action: null,
    showTextInput: false,
    textInputLabel: "",
    showFileUpload: false,
    staffDropdown: false,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfModalConfig, setPdfModalConfig] = useState({
    title: "",
    message: "",
    type: "success",
  });
  const [rejectionMessage, setRejectionMessage] = useState("");
  const dropdownPosition = useRef({ x: 0, y: 0 });

  const getCurrentUserId = () => {
    const token =
      localStorage.getItem("staffAccessToken") ||
      localStorage.getItem("adminAccessToken");
    if (!token) return null;
    try {
      const tokenParts = token.split(".");
      if (tokenParts.length !== 3) return null;
      const payload = JSON.parse(atob(tokenParts[1]));
      return payload.user_id;
    } catch (error) {
      return null;
    }
  };

  const currentUserId = getCurrentUserId();

  useEffect(() => {
    const token =
      localStorage.getItem("staffAccessToken") ||
      localStorage.getItem("adminAccessToken");
    if (!token) {
      setError("No access token found");
      return;
    }

    fetchRequestForms();
  }, []);

  useEffect(() => {
    // First filter by status
    const statusValue = filterToStatus[filter];
    const statusFiltered = requestForms.filter(
      (form) =>
        (statusValue ? form.status === statusValue : true) ||
        filter === "All"
    );

    // Then filter by search query
    const searchFiltered = statusFiltered.filter((form) => {
      const query = searchQuery.toLowerCase();

      // Format the created_at field similarly to how it's displayed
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

      // Also allow searching by ISO date string (e.g., 2025-04-28)
      const isoDateString = createdAt.toISOString().slice(0, 10); // "YYYY-MM-DD"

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
      if (!token) {
        setError("No access token found");
        setLoading(false);
        return;
      }
      // Decode JWT to get role_id
      let roleId = null;
      let currentUserId = null;
      try {
        const tokenParts = token.split(".");
        if (tokenParts.length === 3) {
          const payload = JSON.parse(atob(tokenParts[1]));
          roleId = payload.role_id;
          currentUserId = payload.user_id; // Save user_id for filtering
        }
      } catch (e) {}
      // Always use admin endpoint for Pending
      let endpoint;
      const status = filter.toLowerCase().replace(" ", "_");
      // Admin RequestFormsList: always use admin endpoint for all statuses
      endpoint = `${API_URL}/admin/request-forms/`;
      const response = await axios.get(endpoint, {
        headers: {
          Authorization: `JWT ${token}`,
        },
      });

      // Map the response data to include read status based on read_by array
      const mappedForms = response.data.request_forms.map((form) => {
        // Process certificates
        const processedCertificates =
          form.geo_hazard_certificates?.map((cert) => {
            const savedState = localStorage.getItem(`cert_${cert.id}_enabled`);
            return {
              ...cert,
              is_enabled:
                savedState !== null
                  ? savedState === "true"
                  : cert.is_enabled === true,
            };
          }) || [];

        // Check if current user is in read_by array
        const isRead =
          Array.isArray(form.read_by) &&
          currentUserId &&
          form.read_by.includes(currentUserId);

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
                  name: form.rejected_by_name,
                  username: form.rejected_by_username,
                }
              : null,
          geo_hazard_certificates: processedCertificates,
          review_documents: processedCertificates,
          is_read: isRead,
          read_by: form.read_by || [],
          status_just_changed: false,
        };
      });

      console.log("Current user ID:", currentUserId);
      console.log(
        "Mapped forms:",
        mappedForms.map((f) => ({
          id: f.id,
          reviewing_staff_id: f.reviewing_staff_id,
          status: f.status,
        }))
      );
      // Filter for staff: only show forms assigned to this staff (reviewing_staff_id)
      let filteredForms = mappedForms;
      if (roleId === 2 && currentUserId) {
        filteredForms = mappedForms.filter(
          (form) => String(form.reviewing_staff_id) === String(currentUserId)
        );
      }
      setRequestForms(filteredForms);
    } catch (error) {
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
                "",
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
      case "reassign": {
        // Only admins can reassign staff
        const token =
          localStorage.getItem("adminAccessToken") ||
          localStorage.getItem("staffAccessToken");
        axios
          .get(`${API_URL}/staff/list/`, {
            headers: { Authorization: `JWT ${token}` },
          })
          .then((res) => {
            const staffArr = Array.isArray(res.data)
              ? res.data
              : res.data.staff || [];
            const filteredStaff = staffArr.filter((user) => user.role_id === 2);
            setStaffList(filteredStaff);
            setSelectedStaffId("");
            setReassignFormId(formId);
            setShowReassignModal(true);
          })
          .catch(() => {
            setStaffList([]);
            toast.error("Failed to fetch staff list. Please try again.");
          });
        break;
      }
      default:
        break;
    }
  };

  const handleOpenReassignModal = async (formId) => {
    try {
      const token =
        localStorage.getItem("adminAccessToken") ||
        localStorage.getItem("staffAccessToken");
      
      const response = await axios.get(`${API_URL}/staff/list/`, {
        headers: { Authorization: `JWT ${token}` },
      });
      
      const staffArr = Array.isArray(response.data)
        ? response.data
        : response.data.staff || [];
      const filteredStaff = staffArr.filter((user) => user.role_id === 2);
      
      setStaffList(filteredStaff);
      setReassignFormId(formId);
      setShowReassignModal(true);
    } catch (error) {
      console.error("Error fetching staff list:", error);
      toast.error("Failed to fetch staff list");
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
      showFileUpload: false,
      confirmButtonLabel: "Confirm",
    });
  };

  const handleReview = async (requestId, staffId) => {
    console.log("Selected staffId for assignment:", staffId);
    if (!staffId) {
      toast.error("Please select a staff member to assign.");
      return;
    }
    setProcessingId(requestId);
    try {
      const token =
        localStorage.getItem("adminAccessToken") ||
        localStorage.getItem("staffAccessToken");
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/review/`,
        { reviewing_staff_id: staffId },
        { headers: { Authorization: `JWT ${token}` } }
      );
      if (response.status === 200) {
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? { ...form, status_just_changed: true }
              : form
          )
        );
        fetchRequestForms();
        handleActionSuccess("Request assigned to staff for review.");
        // Call onStatusChange multiple times to ensure counts update
        if (onStatusChange) {
          await onStatusChange();
          setTimeout(async () => {
            await onStatusChange();
          }, 500);
        }
        setShowConfirmModal(false);
      }
    } catch (error) {
      toast.error("Failed to review request form. Please try again.");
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
        // First mark the form as having just changed status
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? { ...form, status_just_changed: true }
              : form
          )
        );

        // Then refresh the request forms to get updated read status
        const updatedForms = await axios.get(
          `${API_URL}/admin/request-forms/`,
          {
            headers: { Authorization: `JWT ${token}` },
          }
        );

        // Map the response data and preserve status_just_changed
        const mappedForms = updatedForms.data.request_forms.map((form) => ({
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
          review_documents: form.geo_hazard_certificates || [],
          is_read: form.is_read || false,
          read_by: form.read_by || [],
          status_just_changed: form.id === requestId ? true : false,
        }));

        console.log("Current user ID:", currentUserId);
        console.log(
          "Mapped forms:",
          mappedForms.map((f) => ({
            id: f.id,
            reviewing_staff_id: f.reviewing_staff_id,
            status: f.status,
          }))
        );
        // Filter for staff: only show forms assigned to this staff (reviewing_staff_id)
        let filteredForms = mappedForms;
        if (roleId === 2 && currentUserId) {
          filteredForms = mappedForms.filter(
            (form) => String(form.reviewing_staff_id) === String(currentUserId)
          );
        }
        setRequestForms(filteredForms);

        handleActionSuccess("Request form approved successfully");

        // Call onStatusChange multiple times to ensure counts update
        if (onStatusChange) {
          await onStatusChange();
          // Call again after a short delay to ensure backend has updated
          setTimeout(async () => {
            await onStatusChange();
          }, 500);
        }
      }
    } catch (error) {
      toast.error("Failed to approve request form");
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
      const response = await axios.post(
        `${API_URL}/admin/request-forms/${requestId}/reject/`,
        { rejection_message: message },
        { headers: { Authorization: `JWT ${token}` } }
      );

      if (response.status === 200) {
        // First mark the form as having just changed status
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === requestId
              ? { ...form, status_just_changed: true }
              : form
          )
        );

        // Then refresh the request forms to get updated read status
        const updatedForms = await axios.get(
          `${API_URL}/admin/request-forms/`,
          {
            headers: { Authorization: `JWT ${token}` },
          }
        );

        // Map the response data and preserve status_just_changed
        const mappedForms = updatedForms.data.request_forms.map((form) => ({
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
          review_documents: form.geo_hazard_certificates || [],
          is_read: form.is_read || false,
          read_by: form.read_by || [],
          status_just_changed: form.id === requestId ? true : false,
        }));

        console.log("Current user ID:", currentUserId);
        console.log(
          "Mapped forms:",
          mappedForms.map((f) => ({
            id: f.id,
            reviewing_staff_id: f.reviewing_staff_id,
            status: f.status,
          }))
        );
        // Filter for staff: only show forms assigned to this staff (reviewing_staff_id)
        let filteredForms = mappedForms;
        if (roleId === 2 && currentUserId) {
          filteredForms = mappedForms.filter(
            (form) => String(form.reviewing_staff_id) === String(currentUserId)
          );
        }
        setRequestForms(filteredForms);

        handleActionSuccess("Request form rejected successfully");
        handleCloseModal();

        // Call onStatusChange multiple times to ensure counts update
        if (onStatusChange) {
          await onStatusChange();
          // Call again after a short delay to ensure backend has updated
          setTimeout(async () => {
            await onStatusChange();
          }, 500);
        }
      }
    } catch (error) {
      if (error.response?.status === 401) {
        toast.error("Your session has expired. Please log in again.");
      } else {
        toast.error(
          error.response?.data?.error ||
            error.response?.data?.detail ||
            "Failed to reject request form"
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
    } catch (error) {}
  };

  const handlePdfDownload = async (documentId) => {
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      const response = await axios.get(
        `${API_URL}/geohazard-certificates/${documentId}/download/`,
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

      // Clean up the URL
      window.URL.revokeObjectURL(url);

      // Refresh the request forms data to get updated opened_at status
      fetchRequestForms();
    } catch (error) {
      toast.error(
        error.response?.data?.detail ||
          "Failed to download PDF. Please try again."
      );
    }
  };

  // Returns a user-friendly display string for the form's status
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
        return `Disapproved (By: ${form.rejected_by?.name || "Unknown Staff"})`;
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
        return "Disapproved";
      case "on_review":
        return "On Review";
      default:
        return "Pending";
    }
  };

  const handleActionClick = async (formId, action) => {
    handleAction(action, formId);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleReadUnread = async (formId, currentReadStatus) => {
    try {
      const response = await axios.post(
        `${API_URL}/unread-forms/${formId}/`,
        {},
        {
          headers: {
            Authorization: `JWT ${
              localStorage.getItem("staffAccessToken") ||
              localStorage.getItem("adminAccessToken")
            }`,
          },
        }
      );

      if (response.status === 200) {
        // Update the form's read status in the local state
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === formId
              ? {
                  ...form,
                  is_read: !currentReadStatus,
                  read_by: !currentReadStatus
                    ? [...(form.read_by || []), currentUserId]
                    : (form.read_by || []).filter((id) => id !== currentUserId),
                }
              : form
          )
        );

        toast.success(
          currentReadStatus ? "Marked as unread" : "Marked as read"
        );
      }
    } catch (error) {
      toast.error("Failed to update read status");
    }
  };

  const handlePdfDownloadToggle = async (formId) => {
    try {
      setProcessingId(formId);
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");

      console.log("Toggling PDF Download for form", formId, "to", true);

      const response = await axios.post(
        `${API_URL}/admin/request-forms/${formId}/toggle-pdf-download/`,
        { pdf_download_enabled: true }, // Always send true
        {
          headers: {
            Authorization: `JWT ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.status === 200) {
        setRequestForms((prevForms) =>
          prevForms.map((form) =>
            form.id === formId ? { ...form, pdf_download_enabled: true } : form
          )
        );
        toast.success("PDF download enabled for this request");
      }
    } catch (error) {
      console.error("Error toggling PDF download status:", error);
      toast.error("Failed to update PDF download status");
    } finally {
      setProcessingId(null);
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

  return (
    <div>
      <Toaster position="top-right" />
      <div className="flex justify-between items-center mt-20 mb-4">
        <div className="flex items-center space-x-2">
          <FaFileAlt className="text-2xl text-[#213555]" />
          <h2 className="text-2xl font-bold text-[#213555]">Request Forms</h2>
        </div>
        <div className="flex flex-wrap gap-4">
          {["Pending", "Under Review", "Approved", "Disapproved", "All"].map((status) => {
            let count = 0;
            if (status === "All") {
              count = requestForms.filter((f) => !f.is_read).length;
            } else {
              const statusValue = filterToStatus[status];
              count = requestForms.filter(
                (f) => f.status === statusValue && !f.is_read
              ).length;
            }
            return (
              <div key={status} className="relative">
                <button
                  onClick={() => setFilter(status)}
                  className={`px-4 py-2 rounded-lg transition-all duration-300 ${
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

        <div className="relative transition-all duration-300">
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search by name, email, index code, transaction type, municipality, or date"
            className="w-80 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
          />
          <FaSearch className="absolute right-3 top-3 text-gray-400 transition-all duration-300" />
        </div>
      </div>
      {activeDropdown !== null && (
        <div
          className="fixed z-80"
          style={{
            top: dropdownPosition.current.y,
            left: dropdownPosition.current.x,
          }}
        >
          <div className="dropdown-menu bg-white rounded-md shadow-lg py-1 w-48">
            <button
              onClick={(e) => {
                e.stopPropagation();
                const form = filteredForms.find((f) => f.id === activeDropdown);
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
            {/* Staff reassignment dropdown for admins */}
            {localStorage.getItem("adminAccessToken") && 
              filteredForms.find((f) => f.id === activeDropdown)?.status &&
              ["pending", "on_review"].includes(filteredForms.find((f) => f.id === activeDropdown)?.status) && (
              <div className="border-t border-gray-100 my-1"></div>
            )}
            {localStorage.getItem("adminAccessToken") && 
              filteredForms.find((f) => f.id === activeDropdown)?.status &&
              ["pending", "on_review"].includes(filteredForms.find((f) => f.id === activeDropdown)?.status) && (
              <button
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveDropdown(null);
                  handleOpenReassignModal(activeDropdown);
                }}
              >
                <FaUser className="mr-2" />
                Re-assign Staff
              </button>
            )}
          </div>
        </div>
      )}
      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={handleCloseModal}
        onConfirm={modalConfig.action}
        title={modalConfig.title}
        message={modalConfig.message}
        showTextInput={modalConfig.showTextInput}
        textInputLabel={modalConfig.textInputLabel}
        showFileUpload={modalConfig.showFileUpload}
        confirmButtonLabel={modalConfig.confirmButtonLabel || "Confirm"}
        staffDropdown={!!modalConfig.staffDropdown}
        staffList={staffList}
        selectedStaffId={selectedStaffId}
        setSelectedStaffId={setSelectedStaffId}
      />

      {/* Staff Reassignment Modal */}
      <StaffReassignmentModal
        isOpen={showReassignModal}
        onClose={() => setShowReassignModal(false)}
        onConfirm={handleReassignStaff}
        staffList={staffList}
        formId={reassignFormId}
      />

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 flex items-center justify-center z-[60]">
          <div className="fixed inset-0 bg-black opacity-30"></div>{" "}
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

      {/* Content */}
      <div>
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
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <div className="overflow-y-auto max-h-[365px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-[#213555] sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Index Code
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Client Name
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Email
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Municipality
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Transaction Type
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Date Submitted
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Status Changed
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Actions
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider"></th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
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
                              {getStatusDisplay(form)}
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
                            {form.status === "pending" && (
                              <button
                                key={`review-${form.id}`}
                                onClick={(e) => {
                                  e.stopPropagation(); // Prevent row click event
                                  handleActionClick(form.id, "review");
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
                                    handleActionClick(form.id, "approve");
                                  }}
                                  disabled={processingId === form.id}
                                  className="text-green-600 hover:text-green-900 disabled:opacity-50 cursor-pointer"
                                  title="Approve"
                                ></button>
                                <button
                                  key={`reject-${form.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation(); // Prevent row click event
                                    handleActionClick(form.id, "reject");
                                  }}
                                  disabled={processingId === form.id}
                                  className="text-red-600 hover:text-red-900 disabled:opacity-50"
                                  title="Reject"
                                ></button>
                              </>
                            )}

                            {form.status === "approved" && (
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
                            )}

                            {form.status === "on_review" && (
                              <div className="mt-2">
                                <p className="text-sm text-gray-400 font-semibold">
                                  Under Review
                                </p>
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
                              ></div>
                            )}
                            {/* IDK UNSA NI NGA CODE BELOW BUT I-COMMENT SA NAKO SINCE WAKO KABALO SA FUNCTION ANI */}
                            {/* <div className="flex space-x-2">
                              {form.review_documents?.map((doc) => (
                                <button
                                  key={`download-${doc.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handlePdfDownload(doc.id);
                                  }}
                                  className=""
                                  title={`Download ${
                                    doc.document_type === "geohazard_certificate"
                                      ? "Geohazard Certificate"
                                      : "Rejection"
                                  } PDF`}
                                ></button>
                              ))}
                            </div> */}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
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
          </div>
        )}

        {/* Popups */}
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

        <ShapefileDetailPopup
          isOpen={isPopupOpen}
          onClose={closePopup}
          requestFormId={selectedForm?.id}
          onDownload={handleDownload}
        />
      </div>
    </div>
  );
};

// --- Map Section JSX ---
const renderMapSection = () => (
  <div
    style={{
      margin: "2rem 0",
      padding: "1rem",
      background: "#f9f9f9",
      borderRadius: 8,
    }}
  >
    <h2 style={{ marginBottom: 8 }}>Open Map</h2>
    <button
      onClick={handleShowDrawings}
      style={{
        marginBottom: 12,
        padding: "6px 16px",
        background: "#1976d2",
        color: "white",
        border: "none",
        borderRadius: 4,
        cursor: "pointer",
      }}
    >
      {showDrawings ? "Hide All Drawings" : "Show All Drawings"}
    </button>
    {mapLoading && <div>Loading polygons...</div>}
    {mapError && <div style={{ color: "red" }}>{mapError}</div>}
    <div style={{ height: 400, width: "100%", marginTop: 12 }}>
      <MapContainer
        center={[13.41, 122.56]} // Default center, adjust as needed
        zoom={7}
        scrollWheelZoom={true}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {showDrawings && allPolygons && (
          <GeoJSON
            data={allPolygons}
            style={{ color: "#e53935", weight: 2, fillOpacity: 0.2 }}
          />
        )}
      </MapContainer>
    </div>
  </div>
);

// --- Insert map section button and conditional rendering into main JSX ---
// Find a logical spot in the main return (e.g., above the forms list):
// ...
// <button onClick={handleShowMapSection}>Open Map</button>
// {showMapSection && renderMapSection()}

export default RequestFormsList;
