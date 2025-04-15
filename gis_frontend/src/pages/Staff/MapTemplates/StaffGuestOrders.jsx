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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState({});
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);

  const fetchOrderDetails = async (orderId) => {
    try {
      const response = await fetch(
        `${BASE_URL}/api/guest-orders/${orderId}/details/`,
        {
          headers: {
            Authorization: `JWT ${localStorage.getItem("adminAccessToken")}`,
          },
        }
      );
      if (!response.ok) throw new Error("Failed to fetch order details");
      const data = await response.json();
      setOrderDetails(data);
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

  const handleSendFiles = async (orderId) => {
    try {
      const res = await fetch(`${BASE_URL}/api/guest-orders/${orderId}/send_email/`, {
        method: "POST",
        headers: {
          Authorization: `JWT ${localStorage.getItem("adminAccessToken")}`,
          "Content-Type": "application/json",
        },
      });
  
      let data;
      try {
        data = await res.json();
      } catch {
        toast.error("Unexpected server response");
        return;
      }
  
      if (data.success) {
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      console.error("Error sending files:", error);
      toast.error("Failed to send files. Please try again.");
    }
  };

  useEffect(() => {
    async function fetchOrders() {
      try {
        const response = await fetch(`${BASE_URL}/api/guest-orders/`, {
          headers: {
            Authorization: `JWT ${localStorage.getItem("adminAccessToken")}`,
          },
        });
        if (!response.ok) throw new Error("Failed to fetch guest orders");
        const data = await response.json();
        setOrders(data.results || data); // supports paginated or plain list
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchOrders();
  }, []);

  const filteredOrders = orders.filter(
    (order) =>
      order.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
                    placeholder="Search orders..."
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
          <main className="flex-1 overflow-auto mt-1 p-10">
            <div className="max-w-8xl mx-auto">
              {loading && (
                <div className="text-center py-8 text-gray-500">
                  Loading orders...
                </div>
              )}
              {error && (
                <div className="text-center py-8 text-red-500">{error}</div>
              )}
              {!loading && !error && (
                <div className="bg-white rounded-lg shadow overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Customer
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Title
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Payment
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredOrders.map((order) => (
                        <tr
                          key={order.id}
                          className="hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">
                              {order.first_name} {order.last_name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {order.email}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {order.title}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            ₱{order.order_total}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">
                              {order.payment_method}
                            </div>
                            <div className="text-sm text-gray-500">
                              {order.payment_reference}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {order.created_at && order.created_at.slice(0, 10)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            <button
                              onClick={() => openModal(order)}
                              className="inline-flex items-center px-3 py-1.5 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </main>

          {/* Modal */}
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

                <div className="inline-block align-middle bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:max-w-3xl sm:w-full max-h-[90vh] flex flex-col relative">
                  <div className="relative bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4 flex-shrink-0">
                    <button
                      onClick={closeModal}
                      className="absolute top-4 right-8 text-gray-400 hover:text-gray-500 focus:outline-none z-10"
                    >
                      <FaTimes className="h-6 w-6" />
                    </button>
                    {orderDetails ? (
                      <div className="space-y-6 overflow-y-auto max-h-[calc(90vh-12rem)] pr-6 custom-scrollbar">
                        <div>
                          <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4">
                            Order Details #{selectedOrder.id}
                          </h3>

                          {/* Customer Info */}
                          <div className="bg-gray-50 p-4 rounded-lg mb-4">
                            <h4 className="text-md font-medium mb-2">
                              Customer Information
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-sm text-gray-600">Name</p>
                                <p className="font-medium">
                                  {orderDetails.first_name}{" "}
                                  {orderDetails.last_name}
                                </p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">Email</p>
                                <p className="font-medium">
                                  {orderDetails.email}
                                </p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">Phone</p>
                                <p className="font-medium">
                                  {orderDetails.phone}
                                </p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">Company</p>
                                <p className="font-medium">
                                  {orderDetails.company || "N/A"}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Payment Info */}
                          <div className="bg-gray-50 p-4 rounded-lg mb-4">
                            <h4 className="text-md font-medium mb-2">
                              Payment Information
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-sm text-gray-600">Method</p>
                                <p className="font-medium uppercase">
                                  {orderDetails.payment_method}
                                </p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">
                                  Reference
                                </p>
                                <p className="font-medium">
                                  {orderDetails.payment_reference}
                                </p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">
                                  Total Amount
                                </p>
                                <p className="font-medium">
                                  ₱{orderDetails.order_total}
                                </p>
                              </div>
                              {orderDetails.payment_proof && (
                                <div className="col-span-2">
                                  <p className="text-sm text-gray-600 mb-2">
                                    Payment Proof{" "}
                                    <span className="text-gray-400">
                                      (click to view)
                                    </span>
                                  </p>
                                  <img
                                    src={orderDetails.payment_proof}
                                    alt="Payment Proof"
                                    className="w-full max-h-60 object-contain rounded border cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() =>
                                      setFullscreenImage(
                                        orderDetails.payment_proof
                                      )
                                    }
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Templates */}
                          <div className="bg-gray-50 p-4 rounded-lg">
                            <h4 className="text-md font-medium mb-2">
                              Templates
                            </h4>
                            <div className="grid grid-cols-1 gap-4">
                              {orderDetails.templates.map((template) => (
                                <div
                                  key={template.id}
                                  className="border rounded p-4"
                                >
                                  <h5 className="font-medium mb-2">
                                    {template.title}
                                  </h5>
                                  <div className="grid grid-cols-2 gap-4">
                                    {template.preview_image && (
                                      <div>
                                        <p className="text-sm text-gray-600 mb-1">
                                          Preview Image
                                        </p>
                                        <img
                                          src={template.preview_image}
                                          alt="Preview"
                                          className="w-full h-40 object-cover rounded"
                                        />
                                      </div>
                                    )}
                                    {template.map_file && (
                                      <div>
                                        <p className="text-sm text-gray-600 mb-1">
                                          Map File
                                        </p>
                                        <div className="p-2 bg-gray-100 rounded">
                                          <p className="text-sm truncate">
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
                      <div className="flex justify-center items-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      </div>
                    )}
                  </div>

                  <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                    <button
                      type="button"
                      onClick={() => handleSendFiles(selectedOrder.id)}
                      disabled={sending[selectedOrder.id]}
                      className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Send Files
                    </button>
                    <button
                      type="button"
                      onClick={closeModal}
                      className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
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
                    strokeWidth={2}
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
    </div>
  );
}
