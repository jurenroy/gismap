import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_URL, ACCESS_TOKEN } from "../constants";
import { FaDownload, FaSpinner, FaExclamationCircle } from "react-icons/fa";
import UserShapefileDetailPopup from "./UserShapefileDetailPopup";

const UserRequestFormsList = ({ userId }) => {
  const [requestForms, setRequestForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedFormId, setSelectedFormId] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);

  useEffect(() => {
    fetchRequestForms();
  }, [userId]);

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
        console.log("Number of user request forms:", response.data.request_forms.length);
        setRequestForms(response.data.request_forms);
      } else {
        console.error("Unexpected response format:", response.data);
        setRequestForms([]);
      }
    } catch (error) {
      console.error("Error fetching user request forms:", error);
      setError("Failed to load request forms. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (requestId) => {
    try {
      const token = localStorage.getItem(ACCESS_TOKEN);
      window.open(`${API_URL}/admin/request-forms/${requestId}/download/`, '_blank');
    } catch (error) {
      console.error("Error downloading request form:", error);
      alert("Failed to download request form. Please try again.");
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

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <FaSpinner className="animate-spin text-3xl text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col justify-center items-center h-64 text-red-500">
        <FaExclamationCircle className="text-3xl mb-2" />
        <p>{error}</p>
      </div>
    );
  }

  if (requestForms.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <p className="text-gray-500 text-lg">No request forms submitted yet.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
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
            <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
              
            </th>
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
                  {form.assessor || "Not assigned"}
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-center">
                <div className="text-sm text-gray-900">
                  {form.date_submitted || (form.created_at ? new Date(form.created_at).toLocaleString() : 'N/A')}
                </div>
              </td>


              {/* If approved na sa admin, mahimo dapat ni siya og download PDF */}
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                {form.status === "approved" && form.pdf_file ? (
                  <button
                    onClick={() => handleDownload(form.id)}
                    className="text-blue-600 hover:text-blue-900 mr-3 flex items-center"
                  >
                    <FaDownload className="mr-1" /> Download
                  </button>
                ) : (
                  <span className="text-gray-400">
                    {form.status === "pending" ? "Waiting for Review" : "Processing"}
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

      <UserShapefileDetailPopup
        isOpen={isPopupOpen}
        onClose={closePopup}
        requestFormId={selectedFormId}
      />
    </div>
  );
};

export default UserRequestFormsList;
