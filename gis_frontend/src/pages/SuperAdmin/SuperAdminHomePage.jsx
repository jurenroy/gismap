import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaUsers,
  FaBox,
  FaClock,
  FaMap,
  FaBell,
  FaChevronDown,
  FaCheckCircle,
  FaSignOutAlt,
  FaDownload,
  FaFileAlt,
  FaBars,
  FaTimesCircle,
  FaCog,
  FaTimes,
  FaToggleOn,
  FaToggleOff,
  FaCalendar,
  FaCalendarDay,
} from "react-icons/fa";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import api from "../../api";
import RequestFormsList from "../../components/RequestFormsList";

// Navigation Bar Component
const NavBar = () => {
  const navigate = useNavigate();
  const [adminName, setAdminName] = useState("");
  const [notifications] = useState([
    { id: 1, text: "New certificate request", unread: true },
    { id: 2, text: "System update completed", unread: false },
    { id: 3, text: "New user registration", unread: true },
  ]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  useEffect(() => {
    const name = localStorage.getItem("admin_name") || "Admin";
    setAdminName(name);
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleLogout = () => {
    localStorage.removeItem("staffAccessToken");
    localStorage.removeItem("staffRefreshToken");
    localStorage.removeItem("staffId");
    localStorage.removeItem("staffUsername");
    localStorage.removeItem("staffEmail");
    localStorage.removeItem("staffName");
    localStorage.removeItem("isStaff");
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    window.location.href = "/admin";
  };

  return (
    <nav className="bg-[#D8C4B6] shadow-md px-2 sm:px-4 py-1">
      <div className="flex justify-between items-center">
        {/* Logo */}
        <div className="flex items-center">
          <img
            src="../src/assets/logofinal.png"
            alt="DENR Logo"
            className="ml-2 h-[40px] sm:h-[50px] w-auto"
          />
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2"
          onClick={() => setShowMobileMenu(!showMobileMenu)}
        >
          <FaBars className="text-[#213555] text-xl" />
        </button>

        {/* Right Side Items */}
        <div
          className={`${
            showMobileMenu
              ? "absolute top-16 right-0 bg-[#D8C4B6] w-full shadow-lg"
              : "hidden"
          } md:flex md:relative md:top-0 md:shadow-none md:w-auto md:items-center md:space-x-2`}
        >
          {/* Notifications */}
          <div className="relative p-2 md:p-0">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 w-10 h-10 hover:bg-gray-100 rounded-full relative"
            >
              <FaBell className="text-[#213555] text-xl sm:text-2xl" />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-lg py-2 z-50">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`px-4 py-3 hover:bg-gray-50 cursor-pointer ${
                      notification.unread ? "bg-blue-50" : ""
                    }`}
                  >
                    <p
                      className={`text-sm ${
                        notification.unread ? "font-semibold" : ""
                      }`}
                    >
                      {notification.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Admin Profile */}
          <div className="relative p-2 md:p-0">
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center space-x-3 p-2 hover:bg-gray-100 rounded-lg w-full"
            >
              <img
                src="../src/assets/pedro-racoon.gif"
                alt="Admin"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full"
              />
              <div className="text-left">
                <p className="text-sm font-bold text-[#213555]">{adminName}</p>
                <p className="text-xs text-[#213555]">Administrator</p>
              </div>
              <FaChevronDown className="text-gray-500 text-xs" />
            </button>

            {/* Profile Dropdown */}
            {showProfile && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-2 z-50">
                <button className="w-full px-4 py-2 text-left text-[#213555] hover:bg-gray-50">
                  Profile
                </button>
                <button className="w-full px-4 py-2 text-left text-[#213555] hover:bg-gray-50">
                  Settings
                </button>
                <hr className="my-2" />
                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-left text-red-500 hover:bg-gray-50 flex items-center space-x-2"
                >
                  <FaSignOutAlt />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

// Modal Component
const AdminDetailsModal = ({ isOpen, onClose, admin }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold text-[#213555]">Admin Details</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <FaTimes className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6">
          <div className="space-y-6">
            {/* Account Details (Full Width) */}
            <div>
              <div className="flex items-center space-x-4 mb-6">
                <img
                  src="../src/assets/pedro-racoon.gif"
                  alt="Admin"
                  className="w-24 h-24 rounded-full"
                />
                <div>
                  <h3 className="text-xl font-bold text-[#213555]">
                    {admin.name}
                  </h3>
                  <p className="text-gray-600">{admin.email}</p>
                  <p className="text-sm text-gray-500">
                    Requested: {admin.requestedDate}
                  </p>
                </div>
              </div>
            </div>

            {/* Grid Layout for Grant Access and User Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Grant Access (Left Column) */}
              <div className="bg-[#F5EFE7] p-4 rounded-lg">
                <h4 className="text-lg font-semibold text-[#213555] mb-4">
                  Grant Access
                </h4>
                <div className="space-y-3">
                  {admin.access.map((permission, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-100">
                          <FaBox className="text-gray-600" />
                        </div>
                        <div>
                          <p className="font-medium text-[#213555]">
                            {permission.name}
                          </p>
                          <p className="text-sm text-gray-600">
                            {permission.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            // Toggle permission
                            const updatedAdmin = { ...admin };
                            updatedAdmin.access[index] = {
                              ...permission,
                              granted: !permission.granted,
                            };
                            // setSelectedAdmin(updatedAdmin);
                          }}
                          className="relative w-12 h-6 rounded-full transition-colors cursor-pointer"
                          style={{
                            backgroundColor: permission.granted
                              ? "#4CAF50"
                              : "#ccc",
                          }}
                        >
                          <span
                            className="absolute left-1 top-1 w-4 h-4 rounded-full bg-white transition-transform"
                            style={{
                              transform: permission.granted
                                ? "translateX(24px)"
                                : "translateX(0)",
                            }}
                          />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* User Information (Right Column) */}
              <div className="bg-[#F5EFE7] p-4 rounded-lg">
                <h4 className="text-lg font-semibold text-[#213555] mb-4">
                  Additional Information
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Role</p>
                    <p className="font-medium text-[#213555]">{admin.role}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Department</p>
                    <p className="font-medium text-[#213555]">
                      {admin.department}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Location</p>
                    <p className="font-medium text-[#213555]">
                      {admin.location}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Contact</p>
                    <p className="font-medium text-[#213555]">
                      {admin.contact}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Activity Log */}
          <div className="mt-6">
            <h4 className="text-lg font-semibold text-[#213555] mb-4">Activity Log</h4>
            <div className="bg-[#F5EFE7] p-4 rounded-lg">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date
                      </th>
                      <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Action
                      </th>
                      <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {admin.activityLog.map((log, index) => (
                      <tr key={index} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                          <p className="text-sm text-gray-700">
                            {log.timestamp}
                          </p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                          <p className="text-sm font-medium text-[#213555]">
                            {log.action}
                          </p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                          <p className="text-sm text-gray-600">
                            {log.details || "No additional details"}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t p-4 flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              // Handle approve action
              console.log("Approve clicked");
              onClose();
            }}
            className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center space-x-2"
          >
            <FaCheckCircle className="text-sm" />
            <span>Approve</span>
          </button>
          <button
            onClick={() => {
              // Handle reject action
              console.log("Reject clicked");
              onClose();
            }}
            className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center space-x-2"
          >
            <FaTimesCircle className="text-sm" />
            <span>Reject</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const SuperAdminHomePage = () => {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState("October");
  const [activeFilter, setActiveFilter] = useState("Today");
  const [stats, setStats] = useState({
    totalUsers: 40689,
    totalCertificates: 10293,
    pendingCertificates: 9000,
    finishedOrders: 2040,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);

  // Sample admin data
  const admins = [
    {
      id: 1,
      name: "John Doe",
      email: "john.doe@example.com",
      requestedDate: "2025-03-21 14:28",
      role: "Senior Admin",
      department: "Certificates Department",
      location: "Manila",
      contact: "+63 912 345 6789",
      access: [
        {
          name: "Certificates",
          description: "Full access to certificate management",
          granted: false,
        },
        {
          name: "Users",
          description: "Can manage user accounts",
          granted: false,
        },
        {
          name: "Reports",
          description: "Access to all system reports",
          granted: false,
        },
        {
          name: "Settings",
          description: "Access to system settings",
          granted: false,
        },
      ],
      activityLog: [
        {
          action: "Account Created",
          timestamp: "2025-03-21 14:28",
          details: "Admin account created with basic access",
        },
        {
          action: "Access Requested",
          timestamp: "2025-03-21 14:29",
          details: "Requested additional permissions for certificate management",
        },
        {
          action: "Login Attempt",
          timestamp: "2025-03-21 14:35",
          details: "Successful login from IP: 192.168.1.100",
        },
        {
          action: "Permission Changed",
          timestamp: "2025-03-21 14:40",
          details: "Certificates permission granted by superadmin",
        },
        {
          action: "Certificate Request",
          timestamp: "2025-03-21 14:45",
          details: "Requested certificate for user ID: 12345",
        },
      ],
    },
    {
      id: 2,
      name: "Jane Smith",
      email: "jane.smith@example.com",
      requestedDate: "2025-03-20 09:45",
      role: "Junior Admin",
      department: "User Management",
      location: "Cebu",
      contact: "+63 998 765 4321",
      access: [
        {
          name: "Certificates",
          description: "Full access to certificate management",
          granted: false,
        },
        {
          name: "Users",
          description: "Can manage user accounts",
          granted: false,
        },
        {
          name: "Settings",
          description: "Access to system settings",
          granted: false,
        },
      ],
      activityLog: [
        {
          action: "Account Created",
          timestamp: "2025-03-20 09:45",
          details: "Admin account created with basic access",
        },
        {
          action: "Access Requested",
          timestamp: "2025-03-20 09:46",
          details: "Requested user management permissions",
        },
        {
          action: "Login Attempt",
          timestamp: "2025-03-20 09:50",
          details: "Successful login from IP: 192.168.1.101",
        },
        {
          action: "Permission Changed",
          timestamp: "2025-03-20 09:55",
          details: "Users permission granted by superadmin",
        },
        {
          action: "User Management",
          timestamp: "2025-03-20 10:00",
          details: "Reviewed user accounts for department: User Management",
        },
      ],
    },
  ];

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem(ACCESS_TOKEN);
        if (!token) {
          navigate("/admin");
          return;
        }

        const response = await api.get("/auth/users/me/", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.data.is_staff) {
          console.log("User is not staff");
          navigate("/admin");
          return;
        }

        console.log("Admin verification successful");
        setIsAuthorized(true);
      } catch (error) {
        console.error("Auth error:", error);
        navigate("/admin");
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen mx-2 p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  const handleRowClick = (admin) => {
    setSelectedAdmin(admin);
    setIsModalOpen(true);
  };

  const handleLogRowClick = (admin) => {
    setSelectedLog(admin);
  };

  return (
    <div className="min-h-screen bg-[#F5EFE7]">
      <NavBar />
      <div className="mx-4 sm:mx-8 md:mx-12 lg:mx-20 pb-8">
        {/* Header */}
        <div className="flex justify-between items-center mx-1 mb-4">
          <div className="flex items-center space-x-4">
            <h1 className="mt-10 text-xl sm:text-2xl font-bold text-[#213555]">
              Dashboard
            </h1>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <StatCard
            title="Total User"
            value={stats.totalUsers.toLocaleString()}
            icon={<FaUsers className="text-4xl sm:text-5xl" />}
            change="8.5% Up from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Total Certificate Order"
            value={stats.totalCertificates.toLocaleString()}
            icon={<FaBox className="text-4xl sm:text-5xl" />}
            change="1.3% Up from past week"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Pending Certificates"
            value={stats.pendingCertificates.toLocaleString()}
            icon={<FaClock className="text-4xl sm:text-5xl" />}
            change="4.3% Down from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Finished Order"
            value={stats.finishedOrders.toLocaleString()}
            icon={<FaCheckCircle className="text-4xl sm:text-5xl" />}
            change="1.8% Up from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
        </div>

        {/* Admin Account Requests Table */}
        <div className="mt-12 mb-8">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-2">
              <FaUsers className="text-2xl text-[#213555]" />
              <h2 className="text-2xl font-bold text-[#213555]">
                Admin Account Requests
              </h2>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Requested Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {admins.map((admin) => (
                  <tr
                    key={admin.id}
                    className="hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => handleRowClick(admin)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm font-medium text-gray-800">
                        {admin.name}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm text-gray-700">{admin.email}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm text-gray-700">
                        {admin.requestedDate}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Logs Section */}
        <div>
          <div className="flex justify-between items-center mt-10 mb-4">
            <div className="flex items-center space-x-2">
              <FaFileAlt className="text-xl sm:text-2xl text-[#213555]" />
              <h2 className="text-2xl font-bold text-[#213555]">
                Activity Logs
              </h2>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setActiveFilter("Today")}
                className={`px-4 py-2 rounded-lg transition-all duration-200 ${
                  activeFilter === "Today"
                    ? "bg-[#213555] text-white"
                    : "bg-white hover:bg-gray-100 text-[#213555]"
                }`}
              >
                <span className="flex items-center space-x-1">
                  <FaClock className="text-sm" />
                  <span>Today</span>
                </span>
              </button>
              <button
                onClick={() => setActiveFilter("Last 7 Days")}
                className={`px-4 py-2 rounded-lg transition-all duration-200 ${
                  activeFilter === "Last 7 Days"
                    ? "bg-[#213555] text-white"
                    : "bg-white hover:bg-gray-100 text-[#213555]"
                }`}
              >
                <span className="flex items-center space-x-1">
                  <FaCalendar className="text-sm" />
                  <span>Last 7 Days</span>
                </span>
              </button>
              <button
                onClick={() => setActiveFilter("Last 30 Days")}
                className={`px-4 py-2 rounded-lg transition-all duration-200 ${
                  activeFilter === "Last 30 Days"
                    ? "bg-[#213555] text-white"
                    : "bg-white hover:bg-gray-100 text-[#213555]"
                }`}
              >
                <span className="flex items-center space-x-1">
                  <FaCalendarDay className="text-sm" />
                  <span>Last 30 Days</span>
                </span>
              </button>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Action
                  </th>
                  <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {admins.map((admin) => (
                  <tr
                    key={admin.id}
                    className="hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => handleLogRowClick(admin)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm text-gray-700">
                        {admin.activityLog[0]?.timestamp || "No logs yet"}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm font-medium text-[#213555]">
                        {admin.name}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm text-gray-700">
                        {admin.activityLog[0]?.action || "No actions yet"}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                      <p className="text-sm text-gray-600">
                        {admin.activityLog[0]?.details || "No additional details"}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Activity Log Modal */}
        {selectedLog && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-auto">
              <div className="p-6">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl font-bold text-[#213555]">
                    Activity History for {selectedLog.name}
                  </h3>
                  <button
                    onClick={() => setSelectedLog(null)}
                    className="text-gray-400 hover:text-gray-500"
                  >
                    <FaTimes className="h-6 w-6" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Action
                        </th>
                        <th className="px-6 py-3 border-b border-gray-200 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Details
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {selectedLog.activityLog.map((log, index) => (
                        <tr key={index} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                            <p className="text-sm text-gray-700">
                              {log.timestamp}
                            </p>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                            <p className="text-sm font-medium text-[#213555]">
                              {log.action}
                            </p>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap border-b border-gray-200 text-center">
                            <p className="text-sm text-gray-600">
                              {log.details || "No additional details"}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* Admin Details Modal */}
      <AdminDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        admin={selectedAdmin}
      />
    </div>
  );
};

// Stat Card Component
const StatCard = ({ title, value, icon, change, color, textColor }) => (
  <div className={`${color} p-4 sm:p-6 rounded-lg shadow-lg`}>
    <div className="flex justify-between items-start mb-4">
      <div>
        <h3 className={`text-base sm:text-lg font-semibold ${textColor}`}>
          {title}
        </h3>
        <p className={`text-2xl sm:text-3xl font-bold ${textColor} mt-2`}>
          {value}
        </p>
      </div>
      <div className={`p-2 sm:p-3 rounded-full ${color} ${textColor}`}>
        {icon}
      </div>
    </div>
    <p className="text-xs sm:text-sm text-gray-600">{change}</p>
  </div>
);

export default SuperAdminHomePage;
