import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FaPlus, FaTimes } from "react-icons/fa";
import { IoLogOut, IoMenu } from "react-icons/io5";
import { BASE_URL } from "../../../constants";

// Add custom scrollbar styles
import "./scrollbar.css";

export default function StaffGuestOrders() {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendStatus, setSendStatus] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [orders, setOrders] = useState([]);
  const [selectedTemplates, setSelectedTemplates] = useState({});
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showFailModal, setShowFailModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [showSendConfirmModal, setShowSendConfirmModal] = useState(false);
  const [orderToSend, setOrderToSend] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState({});
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [notifMessage, setNotifMessage] = useState("");
  const [notifType, setNotifType] = useState(""); // 'success' or 'error'
  const [activeTab, setActiveTab] = useState("active"); // "active" or "done"

  const fetchOrderDetails = async (orderId) => {
    try {
      const response = await fetch(
        `${BASE_URL}/api/guest-orders/${orderId}/details/`,
        {
          headers: {
            Authorization: `JWT ${localStorage.getItem("adminAccessToken") || localStorage.getItem("staffAccessToken")}`,
          },
        }
      );
      if (!response.ok) throw new Error("Failed to fetch order details");
      const data = await response.json();
      console.log("Order details:", data); // Debug the response data
      
      // Check if data is wrapped in properties (from GeoJSON format)
      if (data && data.properties) {
        setOrderDetails(data.properties);
        console.log("Using data.properties:", data.properties);
      } else {
        setOrderDetails(data);
        console.log("Using direct data:", data);
      }
      
      // More detailed debugging for EULA field
      console.log("EULA field in data:", data.eula);
      if (data.properties) {
        console.log("EULA field in properties:", data.properties.eula);
      }
    } catch (err) {
      alert("Error fetching order details: " + err.message);
    }
  };

  const openModal = (order) => {
    setSelectedOrder(order);
    fetchOrderDetails(order.id);
  };

  const closeModal = () => {
    setSelectedOrder(null);
    setOrderDetails(null);
    setSelectedTemplates({}); // Reset selected templates
  };

  useEffect(() => {
    const handleEscapeKey = (e) => {
      if (e.key === "Escape" && selectedOrder) {
        closeModal();
      }
    };

    document.addEventListener("keydown", handleEscapeKey);
    return () => {
      document.removeEventListener("keydown", handleEscapeKey);
    };
  }, [selectedOrder]);

  // Move fetchOrders above handleSendFiles so it is in scope
  const fetchOrders = async () => {
    try {
      const response = await fetch(`${BASE_URL}/api/guest-orders/`, {
        headers: {
          Authorization: `JWT ${ localStorage.getItem("adminAccessToken") || localStorage.getItem("staffAccessToken")}`,
        },
      });
      if (!response.ok) throw new Error("Failed to fetch guest orders");
      const data = await response.json();

      setOrders(data.results || data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendFiles = async (orderId) => {
    setSending((prev) => ({ ...prev, [orderId]: true }));
    try {
      // Filter only selected templates
      const selectedTemplateIds = orderDetails.templates
        .filter((template) => selectedTemplates[template.id])
        .map((template) => template.id);

      if (selectedTemplateIds.length === 0) {
        setModalMessage("Please select at least one template to send");
        setShowFailModal(true);
        setSending((prev) => ({ ...prev, [orderId]: false }));
        return;
      }

      // Send the files
      const res = await fetch(
        `${BASE_URL}/api/guest-orders/${orderId}/send_email/`,
        {
          method: "POST",
          headers: {
            Authorization: `JWT ${localStorage.getItem("staffAccessToken")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            template_ids: selectedTemplateIds,
          }),
        }
      );

      let data;
      try {
        data = await res.json();
      } catch {
        setModalMessage("Unexpected server response");
        setShowFailModal(true);
        return;
      }

      if (data.success) {
        // Mark the order as done
        await fetch(`${BASE_URL}/api/guest-orders/${orderId}/`, {
          method: "PATCH",
          headers: {
            Authorization: `JWT ${ localStorage.getItem("adminAccessToken") || localStorage.getItem("staffAccessToken")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            is_done: true,
          }),
        });

        setModalMessage(data.message || "Files sent successfully!");
        setShowSuccessModal(true);
        fetchOrders();
        closeModal();
      } else {
        setModalMessage(data.message || "Failed to send files");
        setShowFailModal(true);
      }
    } catch (error) {
      setModalMessage("Failed to send files. Please try again.");
      setShowFailModal(true);
    } finally {
      setSending((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // Filter and search orders
  const displayedOrders = orders
    .filter((order) => {
      const shouldShow =
        activeTab === "done" ? order.is_done === true : order.is_done === false;
      return shouldShow;
    })
    .filter((order) => {
      const query = searchQuery.toLowerCase();

      // Format the created_at date for searching
      let dateMatches = false;
      if (order.created_at) {
        const createdAt = new Date(order.created_at);
        const createdAtString = createdAt
          .toLocaleString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
          .toLowerCase();
        const isoDateString = createdAt.toISOString().slice(0, 10);
        dateMatches =
          createdAtString.includes(query) || isoDateString.includes(query);
      }

      return (
        order.first_name?.toLowerCase().includes(query) ||
        order.last_name?.toLowerCase().includes(query) ||
        order.email?.toLowerCase().includes(query) ||
        dateMatches
      );
    });

  const cancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  const confirmLogout = () => {
    localStorage.removeItem("adminAccessToken");
    localStorage.removeItem("adminRefreshToken");
    localStorage.removeItem("adminUsername");
    localStorage.removeItem("isAdmin");
    navigate("/");
  };

  return (
    <div className="relative">
      <div className="flex h-screen bg-gray-100">
        {/* Mobile toggle button */}
        <button
          className={`fixed top-4 left-4 z-50 p-2 rounded-lg md:hidden transition-all duration-300 ${
            isSidebarOpen
              ? "bg-white text-[#213555] shadow-lg"
              : "bg-[#213555] text-white"
          }`}
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        >
          <IoMenu size={24} />
        </button>

        {/* Sidebar */}
        <aside
          className={`bg-[#D8C4B6] w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] fixed md:relative h-full z-40 transition-transform duration-300 ease-in-out ${
            isSidebarOpen
              ? "translate-x-0"
              : "-translate-x-full md:translate-x-0"
          }`}
        >
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center">
              <img
                src="../src/assets/logofinal.png"
                alt="DENR Logo"
                className="h-[50px] w-auto"
              />
            </div>
          </div>
          <div className="w-full h-[2px] bg-white mt-2 border-b border-white"></div>
          <div className="mt-2 h-[calc(100vh-200px)] overflow-y-auto custom-scrollbar pr-2">
            <div className="text-base font-semibold uppercase">
              <button
                onClick={() => navigate("/staff/homepage")}
                className="flex items-center gap-3 w-full p-3 text-[#213555] hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
              >
                Homepage
              </button>
              <button
                onClick={() => navigate("/staff/map-templates")}
                className="flex items-center gap-3 w-full p-3 text-[#213555] hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
              >
                Maps
              </button>
              <button
                onClick={() => navigate("/staff/guest-orders")}
                className="flex items-center gap-3 w-full p-3 text-[#213555] hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
              >
                Orders
              </button>
            </div>
          </div>
          {/* Logout Button */}
          <div className="absolute bottom-5 left-5 right-5">
            <button
              className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-white text-[#213555] rounded-lg hover:bg-gray-800 hover:text-white transition-colors font-medium"
              onClick={() => setShowLogoutConfirm(true)}
            >
              <IoLogOut className="text-xl" />
              LOGOUT
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Bar */}
          <header className="bg-white shadow-sm">
            <div className="flex items-center justify-between p-4">
              <h1 className="text-xl font-semibold text-[#213555]">
                Guest Orders
              </h1>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by name, email, or date and time..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-64 px-4 py-2 pl-4 pr-10 text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#213555] focus:ring-1 focus:ring-[#213555]"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                    <svg
                      className="w-5 h-5 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 overflow-auto mt-1 p-10 pb-16">
            {loading && (
              <div className="text-center py-8 text-gray-500">
                Loading orders...
              </div>
            )}
            {error && (
              <div className="text-center py-8 text-red-500">{error}</div>
            )}
            {!loading && !error && (
              <div>
                {/* Tabs for Active/Done Orders */}
                <div className="flex gap-2 mb-4">
                  <button
                    className={`px-4 py-2 rounded-t-lg font-semibold border-b-2 transition-colors duration-200 ${
                      activeTab === "active"
                        ? "border-[#213555] text-[#213555] bg-white"
                        : "border-transparent text-gray-500 bg-gray-100"
                    }`}
                    onClick={() => setActiveTab("active")}
                  >
                    Active Orders
                  </button>
                  <button
                    className={`px-4 py-2 rounded-t-lg font-semibold border-b-2 transition-colors duration-200 ${
                      activeTab === "done"
                        ? "border-[#213555] text-[#213555] bg-white"
                        : "border-transparent text-gray-500 bg-gray-100"
                    }`}
                    onClick={() => setActiveTab("done")}
                  >
                    Done Orders
                  </button>
                </div>

                {/* Main Orders Table */}
                <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-[#213555]">
                      <tr>
                        <th className="px-6 py-4 text-center text-xs font-medium text-white uppercase tracking-wider">
                          Customer
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-medium text-white uppercase tracking-wider">
                          Title
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-medium text-white uppercase tracking-wider">
                          Total
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-medium text-white uppercase tracking-wider">
                          Payment
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-medium text-white uppercase tracking-wider">
                          Date
                        </th>
                        <th className="px-6 py-4 text-center text-xs font-medium text-white uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {displayedOrders.length === 0 ? (
                        <tr>
                          <td
                            className="px-6 py-6 text-center text-gray-400 text-lg"
                            colSpan={6}
                          >
                            No orders found.
                          </td>
                        </tr>
                      ) : (
                        displayedOrders.map((order) => (
                          <tr
                            key={order.id}
                            className={`hover:bg-gray-50 transition-colors ${
                              order.is_done ? "bg-gray-100" : "bg-white"
                            }`}
                          >
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <div
                                className={`text-sm font-medium ${
                                  order.is_done
                                    ? "text-gray-500"
                                    : "text-gray-900"
                                }`}
                              >
                                {order.first_name} {order.last_name}
                              </div>
                              <div
                                className={`text-sm ${
                                  order.is_done
                                    ? "text-gray-400"
                                    : "text-gray-500"
                                }`}
                              >
                                {order.email}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-center">
                              <span
                                className={
                                  order.is_done
                                    ? "text-gray-500"
                                    : "text-gray-900"
                                }
                              >
                                {order.title}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-center">
                              <span
                                className={
                                  order.is_done
                                    ? "text-gray-500"
                                    : "text-green-600"
                                }
                              >
                                ₱{Number(order.order_total).toLocaleString()}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <div
                                className={`text-sm font-medium ${
                                  order.is_done
                                    ? "text-gray-500"
                                    : "text-gray-900"
                                }`}
                              >
                                {order.payment_method}
                              </div>
                              <div
                                className={`text-sm ${
                                  order.is_done
                                    ? "text-gray-400"
                                    : "text-gray-500"
                                }`}
                              >
                                {order.payment_reference}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                              <span
                                className={
                                  order.is_done
                                    ? "text-gray-400"
                                    : "text-gray-500"
                                }
                              >
                                {order.created_at &&
                                  new Date(order.created_at).toLocaleString(
                                    "en-US",
                                    {
                                      month: "long",
                                      day: "numeric",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      hour12: true,
                                    }
                                  )}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <div className="flex items-center justify-center space-x-2">
                                <button
                                  onClick={() => openModal(order)}
                                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md bg-[#213555] text-white hover:bg-[#213555]/80 transition-colors duration-200"
                                >
                                  View Details
                                </button>
                              </div>
                            </td>
                          </tr>
                        )))
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </main>

          {/* Footer */}
          <footer className="py-4 mt-auto">
            <p className="text-center text-gray-500 text-xs">
              &copy; {new Date().getFullYear()} GeoHub | J.G Lacar | J.J Cumpio
            </p>
          </footer>

          {selectedOrder && (
            <div className="fixed inset-0 z-50 overflow-hidden">
              <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
                <div
                  className="fixed inset-0 transition-opacity"
                  aria-hidden="true"
                >
                  <div
                    className="absolute inset-0 bg-gray-500 opacity-75"
                    onClick={closeModal}
                  ></div>
                </div>

                <div className="inline-block align-middle bg-white rounded-xl text-left overflow-hidden shadow-2xl transform transition-all sm:my-8 sm:max-w-4xl sm:w-full max-h-[90vh] flex flex-col relative">
                  <div className="relative bg-white px-6 pt-6 pb-4 sm:p-8 flex-shrink-0">
                    {orderDetails ? (
                      <div className="space-y-8 overflow-y-auto max-h-[calc(90vh-12rem)] pr-3 custom-scrollbar">
                        <div>
                          <div className="bg-[#213555] px-4 py-3 rounded-[5px] mb-6 flex items-center justify-between sticky top-0 z-10">
                            <h3 className="text-xl font-semibold text-white flex items-center">
                              Order Details{" "}
                              <span className="bg-white/20 text-white px-2 py-1 rounded ml-2 text-sm">
                                #{selectedOrder.id}
                              </span>
                            </h3>
                          </div>

                          {/* Customer Info */}
                          <div className="bg-gray-50 p-6 rounded-xl mb-6 hover:bg-gray-100 transition-colors duration-200">
                            <h4 className="text-lg font-semibold mb-4 text-gray-800 flex items-center">
                              <span className="bg-indigo-100 p-2 rounded-lg mr-3">
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-5 w-5 text-indigo-600"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                  />
                                </svg>
                              </span>
                              Customer Information
                            </h4>
                            <div className="grid grid-cols-2 gap-6">
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Name
                                </p>
                                <p className="font-semibold text-gray-800">
                                  {orderDetails.first_name}{" "}
                                  {orderDetails.last_name}
                                </p>
                              </div>
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Email
                                </p>
                                <p className="font-semibold text-gray-800 break-all">
                                  {orderDetails.email}
                                </p>
                              </div>
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Phone
                                </p>
                                <p className="font-semibold text-gray-800">
                                  {orderDetails.phone}
                                </p>
                              </div>
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Company
                                </p>
                                <p className="font-semibold text-gray-800">
                                  {orderDetails.company || "N/A"}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* EULA Document */}
                          {orderDetails && (
                            <div className="bg-gray-50 p-6 rounded-xl mb-6 hover:bg-gray-100 transition-colors duration-200">
                              <h4 className="text-lg font-semibold mb-4 text-gray-800 flex items-center">
                                <span className="bg-amber-100 p-2 rounded-lg mr-3">
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-5 w-5 text-amber-600"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                    />
                                  </svg>
                                </span>
                                EULA Document
                              </h4>
                              {console.log('EULA in render:', orderDetails.eula)}
                              {orderDetails.eula && orderDetails.eula !== 'null' ? (
                                <div className="bg-white p-4 rounded-lg shadow-sm">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-sm font-medium text-gray-500 mb-1">
                                        Uploaded File
                                      </p>
                                      <p className="font-semibold text-gray-800">
                                        {orderDetails.eula.split('/').pop()}
                                      </p>
                                    </div>
                                    <a
                                      href={orderDetails.eula}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="bg-[#213555] text-white px-4 py-2 rounded-md hover:bg-[#1a2a43] transition-colors duration-200 flex items-center"
                                      download
                                    >
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-4 w-4 mr-2"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                                        />
                                      </svg>
                                      Download
                                    </a>
                                  </div>
                                </div>
                              ) : (
                                <div className="bg-white p-4 rounded-lg shadow-sm">
                                  <p className="text-gray-500 italic">No EULA document was uploaded for this order.</p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Payment Info */}
                          <div className="bg-gray-50 p-6 rounded-xl mb-6 hover:bg-gray-100 transition-colors duration-200">
                            <h4 className="text-lg font-semibold mb-4 text-gray-800 flex items-center">
                              <span className="bg-green-100 p-2 rounded-lg mr-3">
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-5 w-5 text-green-600"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                                  />
                                </svg>
                              </span>
                              Payment Information
                            </h4>
                            <div className="grid grid-cols-2 gap-6">
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Method
                                </p>
                                <p className="font-semibold text-gray-800 uppercase">
                                  {orderDetails.payment_method}
                                </p>
                              </div>
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Reference
                                </p>
                                <p className="font-semibold text-gray-800">
                                  {orderDetails.payment_reference}
                                </p>
                              </div>
                              <div className="bg-white p-4 rounded-lg shadow-sm">
                                <p className="text-sm font-medium text-gray-500 mb-1">
                                  Total Amount
                                </p>
                                <p className="font-semibold text-green-600 text-lg">
                                  ₱{orderDetails.order_total}
                                </p>
                              </div>
                              {orderDetails.payment_proof && (
                                <div className="col-span-2">
                                  <p className="text-sm font-medium text-gray-500 mb-2">
                                    Payment Proof{" "}
                                    <span className="text-gray-400">
                                      (click to view)
                                    </span>
                                  </p>
                                  <div className="bg-white p-2 rounded-lg shadow-sm">
                                    <img
                                      src={orderDetails.payment_proof}
                                      alt="Payment Proof"
                                      className="w-full max-h-60 object-contain rounded-lg cursor-pointer hover:opacity-90 transition-opacity duration-200"
                                      onClick={() =>
                                        setFullscreenImage(
                                          orderDetails.payment_proof
                                        )
                                      }
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Templates */}
                          <div className="bg-gray-50 p-6 rounded-xl hover:bg-gray-100 transition-colors duration-200">
                            <h4 className="text-lg font-semibold mb-4 text-gray-800 flex items-center">
                              <span className="bg-blue-100 p-2 rounded-lg mr-3">
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-5 w-5 text-blue-600"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z"
                                  />
                                </svg>
                              </span>
                              Templates
                            </h4>
                            <div className="grid grid-cols-1 gap-6">
                              {orderDetails.templates.map((template) => (
                                <div
                                  key={template.id}
                                  className="bg-white rounded-lg shadow-sm p-6 hover:shadow-md transition-shadow duration-200"
                                >
                                  <div className="flex items-center justify-between mb-4">
                                    <h5 className="font-semibold text-lg text-gray-800">
                                      {template.title}
                                    </h5>
                                    <div className="flex items-center">
                                      <input
                                        type="checkbox"
                                        id={`template-${template.id}`}
                                        checked={
                                          selectedTemplates[template.id] ||
                                          false
                                        }
                                        onChange={(e) => {
                                          setSelectedTemplates((prev) => ({
                                            ...prev,
                                            [template.id]: e.target.checked,
                                          }));
                                        }}
                                        className="w-5 h-5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                                      />
                                      <label
                                        htmlFor={`template-${template.id}`}
                                        className="ml-2 text-sm text-gray-600"
                                      >
                                        Select for sending
                                      </label>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-6">
                                    {template.preview_image && (
                                      <div>
                                        <p className="text-sm font-medium text-gray-500 mb-2">
                                          Preview Image
                                        </p>
                                        <img
                                          src={template.preview_image}
                                          alt="Preview"
                                          className="w-full h-48 object-cover rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
                                        />
                                      </div>
                                    )}
                                    {template.map_file && (
                                      <div>
                                        <p className="text-sm font-medium text-gray-500 mb-2">
                                          Map File
                                        </p>
                                        <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                                          <p className="text-sm text-gray-700 truncate">
                                            {template.map_file.split("/").pop()}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-center items-center h-60">
                        <div className="flex flex-col items-center space-y-4">
                          <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent"></div>
                          <p className="text-gray-500 font-medium">
                            Loading order details...
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="bg-gray-50 px-6 py-4 sm:px-8 sm:flex sm:flex-row-reverse border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        if (Object.values(selectedTemplates).some((selected) => selected)) {
                          setOrderToSend(selectedOrder);
                          setShowSendConfirmModal(true);
                        } else {
                          setNotifType('error');
                          setNotifMessage('Please select at least one template to send');
                          setShowNotifModal(true);
                        }
                      }}
                      disabled={sending[selectedOrder.id]}
                      className="w-full inline-flex justify-center items-center rounded-lg border border-transparent px-6 py-3 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:ml-4 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                    >
                      {sending[selectedOrder.id] ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Sending...
                        </>
                      ) : (
                        "Send Files"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={closeModal}
                      className="mt-3 w-full inline-flex justify-center rounded-lg border border-gray-300 shadow-sm px-6 py-3 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:w-auto sm:text-sm transition-colors duration-200"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Fullscreen Image Modal */}
        {fullscreenImage && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-90"
            onClick={() => setFullscreenImage(null)}
          >
            <div className="relative max-w-[90vw] max-h-[90vh]">
              <img
                src={fullscreenImage}
                alt="Fullscreen"
                className="max-w-full max-h-[90vh] object-contain"
                onClick={(e) => e.stopPropagation()}
              />
              <button
                className="absolute top-4 right-4 text-white bg-black bg-opacity-50 rounded-full p-2 hover:bg-opacity-75"
                onClick={() => setFullscreenImage(null)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
          <div className="bg-white p-8 rounded-xl shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-[#213555]">
                Confirm Logout
              </h3>
              <button
                onClick={cancelLogout}
                className="text-gray-500 hover:text-gray-700"
              >
                <FaTimes className="text-lg" />
              </button>
            </div>
            <div className="space-y-6">
              <p className="text-gray-600 text-center">
                Are you sure you want to logout? You'll be redirected to the
                login page.
              </p>
              <div className="flex justify-end space-x-4">
                <button
                  onClick={cancelLogout}
                  className="px-6 py-2 text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmLogout}
                  className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      {showNotifModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
          <div
            className={`bg-white p-8 rounded-xl shadow-xl w-full max-w-md mx-4 border-t-4 ${
              notifType === "success" ? "border-green-500" : "border-red-500"
            }`}
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center">
                {notifType === "success" ? (
                  <div className="bg-green-100 p-2 rounded-full">
                    <svg
                      className="w-6 h-6 text-green-500"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                ) : (
                  <div className="bg-red-100 p-2 rounded-full">
                    <svg
                      className="w-6 h-6 text-red-500"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </div>
                )}
                <h3 className="text-xl font-semibold ml-3 text-gray-800">
                  {notifType === "success" ? "Success" : "Error"}
                </h3>
              </div>
            </div>
            <div className="space-y-6">
              <p className="text-gray-600 text-center">{notifMessage}</p>
              <div className="flex justify-end">
                <button
                  onClick={() => setShowNotifModal(false)}
                  className={`px-6 py-2 rounded-lg text-white ${
                    notifType === "success"
                      ? "bg-green-500 hover:bg-green-600"
                      : "bg-red-500 hover:bg-red-600"
                  } transition-colors`}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
          <div className="bg-white p-8 rounded-xl shadow-xl w-full max-w-md mx-4 border-t-4 border-green-500">
            <div className="flex items-center mb-6">
              <div className="bg-green-100 p-2 rounded-full">
                <svg
                  className="w-6 h-6 text-green-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-semibold ml-3 text-gray-800">
                Success
              </h3>
            </div>
            <div className="space-y-6">
              <p className="text-gray-600 text-center">{modalMessage}</p>
              <div className="flex justify-end">
                <button
                  onClick={() => setShowSuccessModal(false)}
                  className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fail Modal */}
      {showFailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
          <div className="bg-white p-8 rounded-xl shadow-xl w-full max-w-md mx-4 border-t-4 border-red-500">
            <div className="flex items-center mb-6">
              <div className="bg-red-100 p-2 rounded-full">
                <svg
                  className="w-6 h-6 text-red-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-semibold ml-3 text-gray-800">
                Error
              </h3>
            </div>
            <div className="space-y-6">
              <p className="text-gray-600 text-center">{modalMessage}</p>
              <div className="flex justify-end">
                <button
                  onClick={() => setShowFailModal(false)}
                  className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Send Files Confirmation Modal */}
      {showSendConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Confirm Send Files</h3>
            <p className="text-gray-600 mb-4">
              Are you sure you want to send the following files to {orderToSend?.email}?
            </p>
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-sm font-medium text-gray-700 mb-2">Selected files:</p>
              <ul className="space-y-2">
                {orderDetails.templates.map((template) => (
                  selectedTemplates[template.id] && (
                    <li key={template.id} className="text-sm text-gray-600 flex items-center">
                      <svg className="w-4 h-4 mr-2 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <div>
                        <p className="font-medium">{template.title}</p>
                        <p className="text-xs text-gray-500">{template.map_file.split("/").pop()}</p>
                      </div>
                    </li>
                  )
                ))}
              </ul>
            </div>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => {
                  setShowSendConfirmModal(false);
                  setOrderToSend(null);
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowSendConfirmModal(false);
                  handleSendFiles(orderToSend.id);
                  setOrderToSend(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#213555] rounded-md hover:bg-[#213555]/80"
              >
                Confirm Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
