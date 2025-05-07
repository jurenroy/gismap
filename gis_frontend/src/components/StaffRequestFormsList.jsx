import React, { useEffect, useState } from 'react';
import axios from 'axios';

import { API_URL } from '../constants';

const StaffRequestFormsList = ({ filter, token }) => {
  // All hooks must be at the top level
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedForm, setSelectedForm] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    let roleId = null;
    let currentUserId = null;
    try {
      const tokenParts = token.split('.');
      if (tokenParts.length === 3) {
        const payload = JSON.parse(atob(tokenParts[1]));
        roleId = payload.role_id;
        currentUserId = payload.user_id;
      }
    } catch (e) {}
    // Staff always use the staff endpoint for all statuses
    const endpoint = `${API_URL}/staff/request-forms/`;
    axios.get(endpoint, {
      headers: {
        Authorization: `JWT ${token}`,
      },
      params: {
        status: filter.toLowerCase().replace(' ', '_'),
      },
    })
      .then((response) => {
        // Accept array, {results: [...]}, {data: [...]}, {request_forms: [...]}
        let formsArray = [];
        if (Array.isArray(response.data)) {
          formsArray = response.data;
        } else if (response.data && Array.isArray(response.data.results)) {
          formsArray = response.data.results;
        } else if (response.data && Array.isArray(response.data.data)) {
          formsArray = response.data.data;
        } else if (response.data && Array.isArray(response.data.request_forms)) {
          formsArray = response.data.request_forms;
        }
        setForms(formsArray);
        setLoading(false);
      })
      .catch((err) => {
        setError('Failed to fetch request forms.');
        setLoading(false);
      });
  }, [filter, token]);

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="error">{error}</div>;

  // Filter forms by status and search
  const statusFiltered = forms.filter(
    (form) =>
      form.status === filter.toLowerCase().replace(" ", "_") || filter === "All"
  );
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
      (form.user_name || "").toLowerCase().includes(query) ||
      (form.user_email || "").toLowerCase().includes(query) ||
      (form.index_code || "").toLowerCase().includes(query) ||
      (form.transaction_type || "").toLowerCase().includes(query) ||
      createdAtString.includes(query) ||
      isoDateString.includes(query)
    );
  });

  const handleViewDetails = (form) => {
    setSelectedForm(form);
    setIsPopupOpen(true);
  };
  const closePopup = () => {
    setIsPopupOpen(false);
    setSelectedForm(null);
  };

  // Helper for status badge
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "pending":
        return "bg-yellow-200 text-yellow-800";
      case "on_review":
        return "bg-blue-200 text-blue-800";
      case "approved":
        return "bg-green-200 text-green-800";
      case "rejected":
        return "bg-red-200 text-red-800";
      default:
        return "bg-gray-200 text-gray-800";
    }
  };
  const getStatusDisplay = (form) => {
    switch (form.status) {
      case "pending": return "Pending";
      case "on_review": return "Under Review";
      case "approved": return "Released";
      case "rejected": return "Rejected";
      default: return form.status;
    }
  };

  return (
    <div className="relative mx-auto px-4 py-8">
      <div className="flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-2">
            <h2 className="text-xl sm:text-2xl font-semibold text-[#213555]">
              Request Forms
            </h2>
          </div>
          <div className="flex items-center space-x-4">
            <div className="relative transition-all duration-300">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, index code, transaction type, or date"
                className="w-96 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
              />
            </div>
          </div>
        </div>
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <span className="animate-spin text-4xl text-[#213555]">⏳</span>
          </div>
        ) : error ? (
          <div className="bg-red-100 text-red-700 p-4 rounded-md">{error}</div>
        ) : searchFiltered.length === 0 ? (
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
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Index Code</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Client Name</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Transaction Type</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Date Submitted</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Status Changed</th>
                    <th className="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {searchFiltered.map((form) => (
                    <tr
                      key={form.id}
                      onClick={() => handleViewDetails(form)}
                      className={`border-b hover:bg-gray-50 cursor-pointer`}
                    >
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(form.status)}`}>
                          {getStatusDisplay(form)}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">{form.index_code}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">{form.user_name || "Unknown User"}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">{form.user_email || "Not specified"}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">{form.transaction_type || "Not specified"}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">{new Date(form.created_at).toLocaleString("en-US", { year: "numeric", month: "long", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">{
                        form.status === "pending"
                          ? "-"
                          : new Date(
                              form.status === "on_review"
                                ? form.review_date
                                : form.status === "approved"
                                ? form.approved_at
                                : form.status === "rejected"
                                ? form.rejected_date
                                : form.created_at
                            ).toLocaleString("en-US", { year: "numeric", month: "long", day: "2-digit", hour: "2-digit", minute: "2-digit" })
                      }</td>
                      <td className="px-5 py-4 whitespace-nowrap text-center">
                        <button
                          className="text-blue-600 hover:underline"
                          onClick={e => { e.stopPropagation(); handleViewDetails(form); }}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      {/* Details Popup Placeholder */}
      {/* You can add a modal or popup here for selectedForm if needed */}
    </div>
  );
};

export default StaffRequestFormsList;
