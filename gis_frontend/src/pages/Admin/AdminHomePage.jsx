import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaUsers,
  FaBox,
  FaClock,
  FaCheck,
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
  FaCalendar,
  FaCalendarDay,
  FaChartBar,
  FaSearch,
  FaUserCircle,
  FaQuestionCircle,
} from "react-icons/fa";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";
import api from "../../api";
import Switch from "react-switch";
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
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const profileRef = React.createRef(null);

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem("adminAccessToken");
    localStorage.removeItem("adminRefreshToken");
    localStorage.removeItem("adminAuthData");
    navigate("/");
  };

  const cancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  const handleProfileClick = (e) => {
    e.stopPropagation();
    setShowProfile(!showProfile);
  };

  const closeProfile = () => {
    setShowProfile(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        closeProfile();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(ACCESS_TOKEN);
    if (token) {
      try {
        // Extract the user_id from the JWT token
        const base64Url = token.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(window.atob(base64));
        const userId = payload.user_id;

        // Fetch user details from the API
        api
          .get(`/auth/users/${userId}/`)
          .then((response) => {
            setAdminName(response.data.username || "Admin");
          })
          .catch((error) => {
            setAdminName("Admin");
          });
      } catch (error) {
        setAdminName("Admin");
      }
    }
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <nav className="bg-[#D8C4B6] shadow-md px-2 sm:px-4 py-1 sticky top-0 z-50">
      <div className="flex justify-between items-center">
        <div className="flex items-center">
          <img
            src="../src/assets/logofinal.png"
            alt="DENR Logo"
            className="ml-2 h-[40px] sm:h-[50px] w-auto"
          />
        </div>
        <button
          className="md:hidden p-2"
          onClick={() => setShowMobileMenu(!showMobileMenu)}
        >
          <FaBars className="text-[#213555] text-xl" />
        </button>
        <div
          className={`${
            showMobileMenu
              ? "absolute top-16 right-0 bg-[#D8C4B6] w-full shadow-lg"
              : "hidden"
          } md:flex md:relative md:top-0 md:shadow-none md:w-auto md:items-center md:space-x-2`}
        >
          {/* <div className="relative p-2 md:p-0">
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
          </div> */}
          {/* <div className="relative p-2 md:p-0">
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
          </div> */}
          {/* <div className="relative p-2 md:p-0">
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
          </div> */}
          <div className="relative p-2 md:p-0">
            <div
              onClick={handleProfileClick}
              className="flex items-center space-x-3 p-2 hover:bg-gray-100 rounded-lg w-full cursor-pointer"
            >
              <img
                src="../src/assets/pedro-racoon.gif"
                alt="Admin"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full"
              />
              <div className="text-left">
                <p className="text-sm font-bold text-[#213555] truncate">
                  {adminName}
                </p>
                <p className="text-xs text-[#213555]">Administrator</p>
              </div>
              <FaChevronDown className="text-gray-500 text-xs" />
            </div>
            {showProfile && (
              <div
                className="absolute right-0 mt-2 w-[240px] bg-white rounded-xl shadow-xl py-3 z-50 border border-gray-100"
                ref={profileRef}
              >
                <div className="p-4 border-b">
                  <div className="flex items-center space-x-3">
                    <img
                      src="../src/assets/pedro-racoon.gif"
                      alt="Admin"
                      className="w-12 h-12 rounded-full"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#213555]">
                        {adminName}
                      </p>

                      {/* <div className="px-4 py-2 space-y-1">
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaUserCircle className="text-gray-500" />
                    <span>Profile</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaCog className="text-gray-500" />
                    <span>Settings</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaQuestionCircle className="text-gray-500" />
                    <span>Help Center</span>
                  </button>
                </div>

                <hr className="my-2 border-t border-gray-100" /> */}
                    </div>

                    {/* <div className="px-4 py-2 space-y-1">
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaUserCircle className="text-gray-500" />
                    <span>Profile</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaCog className="text-gray-500" />
                    <span>Settings</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaQuestionCircle className="text-gray-500" />
                    <span>Help Center</span>
                  </button>
                </div>

                <hr className="my-2 border-t border-gray-100" /> */}
                  </div>

                  {/* <div className="px-4 py-2 space-y-1">
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaUserCircle className="text-gray-500" />
                    <span>Profile</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaCog className="text-gray-500" />
                    <span>Settings</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaQuestionCircle className="text-gray-500" />
                    <span>Help Center</span>
                  </button>
                </div>

                <hr className="my-2 border-t border-gray-100" /> */}
                </div>

                {/* <div className="px-4 py-2 space-y-1">
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaUserCircle className="text-gray-500" />
                    <span>Profile</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaCog className="text-gray-500" />
                    <span>Settings</span>
                  </button>
                  <button
                    className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaQuestionCircle className="text-gray-500" />
                    <span>Help Center</span>
                  </button>
                </div>

                <hr className="my-2 border-t border-gray-100" /> */}

                <div className="px-4 py-2">
                  <button
                    onClick={handleLogout}
                    className="w-full px-3 py-2.5 text-left text-red-500 hover:bg-gray-50 rounded-lg flex items-center space-x-2"
                  >
                    <FaSignOutAlt className="text-red-500" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[#213555]">
                Confirm Logout
              </h3>
              <button
                onClick={cancelLogout}
                className="text-gray-500 hover:text-gray-700"
              >
                <FaTimes className="text-lg" />
              </button>
            </div>
            <div className="space-y-4">
              <p className="text-gray-600 text-center">
                Are you sure you want to logout? You'll be redirected to the
                login page.
              </p>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={cancelLogout}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmLogout}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};

// AdminDetailsModal Component
const AdminDetailsModal = ({ isOpen, onClose, staff, onStaffAction }) => {
  const [permissions, setPermissions] = useState({
    certificates: false,
    users: false,
    reports: false,
    settings: false,
  });

  const handlePermissionToggle = (permission) => {
    setPermissions((prev) => ({
      ...prev,
      [permission]: !prev[permission],
    }));
  };

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  if (!isOpen) return null;

  const staffPermissions = [
    {
      name: "Certificates",
      key: "certificates",
      description: "Access to view and manage certificates",
      icon: <FaFileAlt className="text-gray-600" />,
    },
    {
      name: "Users",
      key: "users",
      description: "Can view and manage user data",
      icon: <FaUsers className="text-gray-600" />,
    },
    {
      name: "Reports",
      key: "reports",
      description: "Access to generate and view reports",
      icon: <FaChartBar className="text-gray-600" />,
    },
    {
      name: "Settings",
      key: "settings",
      description: "Access to system settings",
      icon: <FaCog className="text-gray-600" />,
    },
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold text-[#213555]">
            Staff Registration Details
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <FaTimes className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6">
          <div className="space-y-6">
            <div>
              <div className="flex items-center space-x-4 mb-6">
                <img
                  src="../src/assets/denr_logo.png"
                  alt="Staff"
                  className="w-24 h-24 rounded-full object-cover bg-gray-100 p-2"
                />
                <div>
                  <h3 className="text-xl font-bold text-[#213555]">
                    {staff.first_name} {staff.last_name}
                  </h3>
                  <p className="text-gray-600">{staff.email}</p>
                  <p className="text-sm text-gray-500">
                    Requested:{" "}
                    {new Date(staff.date_joined).toLocaleString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}{" "}
                    ||{" "}
                    {new Date(staff.date_joined).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </p>
                  <p className="text-gray-600">Phone: {staff.phone_number}</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#F5EFE7] p-4 rounded-lg w-full md:col-span-2">
                <h4 className="text-lg font-semibold text-[#213555] mb-4">
                  Account Approval
                </h4>
                <div className="space-y-4">
                  <p className="text-sm text-gray-600">
                    Please review the staff member's information and selected
                    permissions carefully before approving or denying their
                    registration.
                  </p>
                  <div className="flex space-x-4">
                    <button
                      onClick={() => {
                        onStaffAction(staff.id, "approve", permissions);
                        onClose();
                      }}
                      className="flex-1 bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 transition-colors flex items-center justify-center space-x-2"
                    >
                      <FaCheckCircle />
                      <span>Approve Registration</span>
                    </button>
                    <button
                      onClick={() => {
                        onStaffAction(staff.id, "deny");
                        onClose();
                      }}
                      className="flex-1 bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 transition-colors flex items-center justify-center space-x-2"
                    >
                      <FaTimesCircle />
                      <span>Deny Registration</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminHomePage = () => {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState("October");
  const [activeFilter, setActiveFilter] = useState("Today");
  const [pendingStaff, setPendingStaff] = useState([]);
  const [approvedStaff, setApprovedStaff] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalStaffs: 0,
    pendingCertificates: 0,
    finishedCertificates: 0,
  });
  const [statsLoading, setStatsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [approvedStaffSearchQuery, setApprovedStaffSearchQuery] = useState("");
  const [activityLogs, setActivityLogs] = useState([]);
  const [activityLogsSearchQuery, setActivityLogsSearchQuery] = useState("");

  // Fetch activity logs from the backend
  const fetchActivityLogs = async () => {
    try {
      const response = await api.get("/api/activity-logs/");

      setActivityLogs(response.data);
    } catch (error) {}
  };

  // Filter logs based on the active filter and search query
  const filterActivityLogs = () => {
    const today = new Date();
    const last7Days = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    return activityLogs.filter((log) => {
      const logDate = new Date(log.timestamp);
      const matchesFilter = () => {
        switch (activeFilter) {
          case "Today":
            return (
              logDate.getFullYear() === today.getFullYear() &&
              logDate.getMonth() === today.getMonth() &&
              logDate.getDate() === today.getDate()
            );
          case "Last 7 Days":
            return logDate >= last7Days;
          case "Last 30 Days":
            return logDate >= last30Days;
          default:
            return true;
        }
      };

      // Add formatted date and ISO date string for search
      const formattedDate = logDate
        .toLocaleString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
        .toLowerCase();
      const isoDateString = logDate.toISOString().slice(0, 10);

      const query = activityLogsSearchQuery.toLowerCase();

      const matchesSearch = activityLogsSearchQuery
        ? (log.staff_first_name || "").toLowerCase().includes(query) ||
          (log.staff_last_name || "").toLowerCase().includes(query) ||
          (log.action || "").toLowerCase().includes(query) ||
          (log.timestamp || "").toLowerCase().includes(query) ||
          formattedDate.includes(query) ||
          isoDateString.includes(query)
        : true;

      return matchesFilter() && matchesSearch;
    });
  };

  // Fetch pending staff registrations
  const fetchPendingStaff = async () => {
    try {
      const response = await api.get("/staff/pending/");
      setPendingStaff(response.data);
    } catch (error) {}
  };

  // Fetch approved staff accounts
  const fetchApprovedStaff = async () => {
    try {
      const response = await api.get("/staff/approved/");
      setApprovedStaff(response.data);
    } catch (error) {}
  };

  // Fetch system statistics
  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const token = localStorage.getItem("adminAccessToken");

      const response = await api.get("/api/admin/stats/", {
        // Changed to /api/admin/stats/
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setStats(response.data);
    } catch (error) {
      if (error.response) {
      }
      // Set default values if fetch fails
      setStats({
        totalUsers: 0,
        totalStaffs: 0,
        pendingCertificates: 0,
        finishedCertificates: 0,
      });
    } finally {
      setStatsLoading(false);
    }
  };

  // Handle staff action (approve/deny)
  const handleStaffAction = async (userId, action, permissions = {}) => {
    try {
      await api.post(`/staff/approve/${userId}/`, { action, permissions });
      fetchPendingStaff();
      fetchApprovedStaff();
      fetchActivityLogs(); // Refresh logs after action
      setSuccessMessage(
        `Staff registration ${
          action === "approve" ? "approved" : "denied"
        } successfully`
      );
      setShowSuccessModal(true);
      setTimeout(() => {
        setShowSuccessModal(false);
        setSuccessMessage("");
      }, 3000); // closes after 3 seconds
    } catch (error) {
      setSuccessMessage("Error processing staff action");
      setShowSuccessModal(true);
    }
  };

  // Handle staff lock/unlock
  const handleStaffLockToggle = async (userId, action) => {
    try {
      await api.post(`/staff/approved/${userId}/`, { action });
      fetchApprovedStaff();
      fetchActivityLogs(); // Refresh logs after action
      setSuccessMessage(`Staff account ${action}ed successfully`);
      setShowSuccessModal(true);
      setTimeout(() => {
        setShowSuccessModal(false);
        setSuccessMessage("");
      }, 3000); // closes after 3 seconds
    } catch (error) {
      setSuccessMessage("Error processing staff action");
      setShowSuccessModal(true);
    }
  };

  useEffect(() => {
    const authData = JSON.parse(localStorage.getItem("adminAuthData") || "{}");
    const token = localStorage.getItem("adminAccessToken");

    if (!token || authData.userRole !== "superadmin") {
      navigate("/staff/homepage");
      return;
    }

    setIsAuthorized(true);
    setIsLoading(false);
    // Fetch both pending and approved staff, and system stats
    fetchPendingStaff();
    fetchApprovedStaff();
    fetchStats();
    fetchActivityLogs(); // Fetch logs on mount
  }, [navigate]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape" && showSuccessModal) {
        setShowSuccessModal(false);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [showSuccessModal]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  const handleRowClick = (staff) => {
    setSelectedAdmin(staff);
    setIsModalOpen(true);
  };

  const handleLogRowClick = (log) => {
    setSelectedLog(log);
  };

  const filteredStaff = pendingStaff.filter((staff) => {
    const query = searchQuery.toLowerCase();

    // Add date/time search
    const joinedDate = new Date(staff.date_joined);
    const joinedDateString = joinedDate
      .toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
      .toLowerCase();
    const isoDateString = joinedDate.toISOString().slice(0, 10);

    return (
      staff.first_name.toLowerCase().includes(query) ||
      staff.last_name.toLowerCase().includes(query) ||
      staff.email.toLowerCase().includes(query) ||
      staff.phone_number.toLowerCase().includes(query) ||
      joinedDateString.includes(query) ||
      isoDateString.includes(query)
    );
  });

  const filteredApprovedStaff = approvedStaff.filter((staff) => {
    const query = approvedStaffSearchQuery.toLowerCase();

    // Add date/time search
    const joinedDate = new Date(staff.date_joined);
    const joinedDateString = joinedDate
      .toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
      .toLowerCase();
    const isoDateString = joinedDate.toISOString().slice(0, 10);

    return (
      staff.first_name.toLowerCase().includes(query) ||
      staff.last_name.toLowerCase().includes(query) ||
      staff.email.toLowerCase().includes(query) ||
      staff.phone_number.toLowerCase().includes(query) ||
      joinedDateString.includes(query) ||
      isoDateString.includes(query)
    );
  });

  return (
    <div className="min-h-screen bg-[#F5EFE7]">
      <NavBar />
      <div className="mx-4 sm:mx-8 md:mx-12 lg:mx-20 pb-8">
        <div className="flex justify-between items-center mx-1 mb-4">
          <div className="flex items-center space-x-4">
            <h1 className="mt-10 text-xl sm:text-2xl font-bold text-[#213555]">
              Dashboard
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <StatCard
            title="Total User Account"
            value={
              statsLoading
                ? "Loading..."
                : (stats.totalUsers || 0).toLocaleString()
            }
            icon={<FaUsers className="text-4xl sm:text-5xl" />}
            // change="8.5% Up from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Total Staff Account"
            value={
              statsLoading
                ? "Loading..."
                : (stats.totalStaffs || 0).toLocaleString()
            }
            icon={<FaBox className="text-4xl sm:text-5xl" />}
            // change="1.3% Up from past week"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Pending Requests"
            value={
              statsLoading
                ? "Loading..."
                : (stats.pendingCertificates || 0).toLocaleString()
            }
            icon={<FaClock className="text-4xl sm:text-5xl" />}
            // change="4.3% Down from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Completed Requests"
            value={
              statsLoading
                ? "Loading..."
                : (stats.finishedCertificates || 0).toLocaleString()
            }
            icon={<FaCheckCircle className="text-4xl sm:text-5xl" />}
            // change="1.8% Up from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
        </div>

        <div className="mt-12 mb-8">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-2">
              <FaUsers className="text-2xl text-[#213555]" />
              <h2 className="text-2xl font-bold text-[#213555]">
                Pending Staff Registrations
              </h2>
            </div>
            <div className="relative transition-all duration-300">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, phone, and date and time"
                className="w-80 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
              />
              <FaSearch className="absolute right-3 top-3 text-gray-400 transition-all duration-300" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <div className="overflow-y-auto max-h-[365px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-[#213555] sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Email
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Phone
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Date Joined
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredStaff.length === 0 && searchQuery ? (
                      <tr>
                        <td
                          colSpan="5"
                          className="px-6 py-4 text-center text-gray-500"
                        >
                          No staff found matching "{searchQuery}"
                        </td>
                      </tr>
                    ) : (
                      filteredStaff.map((staff) => (
                        <tr
                          key={staff.id}
                          className="hover:bg-gray-50 cursor-pointer"
                          onClick={() => handleRowClick(staff)}
                        >
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {staff.first_name} {staff.last_name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {staff.email}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {staff.phone_number}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {new Date(staff.date_joined).toLocaleString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              }
                            )}{" "}
                            ||{" "}
                            {new Date(staff.date_joined).toLocaleTimeString(
                              "en-US",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              }
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedAdmin(staff);
                                setIsModalOpen(true);
                              }}
                              className="bg-[#213555] text-white text-center px-3 py-1 rounded-md hover:bg-[#1a2a44] transition-colors"
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                    {filteredStaff.length === 0 && !searchQuery && (
                      <tr>
                        <td
                          colSpan="5"
                          className="px-6 py-4 text-center text-gray-500"
                        >
                          No pending staff registrations
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20 mb-8">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-2">
              <FaUsers className="text-2xl text-[#213555]" />
              <h2 className="text-2xl font-bold text-[#213555]">
                Approved Staff Accounts
              </h2>
            </div>
            <div className="relative transition-all duration-300">
              <input
                type="text"
                value={approvedStaffSearchQuery}
                onChange={(e) => setApprovedStaffSearchQuery(e.target.value)}
                placeholder="Search by name, email, phone, and date and time"
                className="w-80 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
              />
              <FaSearch className="absolute right-3 top-3 text-gray-400 transition-all duration-300" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <div className="overflow-y-auto max-h-[345px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-[#213555] sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Email
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Phone
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Date Joined
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredApprovedStaff.length === 0 &&
                    approvedStaffSearchQuery ? (
                      <tr>
                        <td
                          colSpan="6"
                          className="px-6 py-4 text-center text-gray-500"
                        >
                          No staff found matching "{approvedStaffSearchQuery}"
                        </td>
                      </tr>
                    ) : (
                      filteredApprovedStaff.map((staff) => (
                        <tr key={staff.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {staff.first_name} {staff.last_name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {staff.email}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {staff.phone_number}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {new Date(staff.date_joined).toLocaleString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              }
                            )}{" "}
                            ||{" "}
                            {new Date(staff.date_joined).toLocaleTimeString(
                              "en-US",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              }
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${
                                staff.is_locked
                                  ? "bg-red-100 text-red-800"
                                  : "bg-green-100 text-green-800"
                              }`}
                            >
                              {staff.is_locked ? "Locked" : "Active"}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap flex justify-center">
                            <div className="flex items-center space-x-2">
                              <Switch
                                checked={!staff.is_locked}
                                onChange={() =>
                                  handleStaffLockToggle(
                                    staff.id,
                                    staff.is_locked ? "unlock" : "lock"
                                  )
                                }
                                onColor="#34C759"
                                offColor="#dc3545"
                                handleDiameter={20}
                                className="react-switch"
                              />
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                    {filteredApprovedStaff.length === 0 &&
                      !approvedStaffSearchQuery && (
                        <tr>
                          <td
                            colSpan="6"
                            className="px-6 py-4 text-center text-gray-500"
                          >
                            No approved staff accounts
                          </td>
                        </tr>
                      )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <RequestFormsList
          filter="All"
          showSuccessModal={showSuccessModal}
          setShowSuccessModal={setShowSuccessModal}
          successMessage={successMessage}
          setSuccessMessage={setSuccessMessage}
          onStatusChange={() => {
            // Refresh the stats
            fetchStats();
            // Refresh the activity logs
            fetchActivityLogs();
          }}
        />

        {/* Logs Section */}
        <div>
          <div className="flex justify-between items-center mt-20 mb-4">
            <div className="flex items-center space-x-2">
              <FaFileAlt className="text-xl sm:text-2xl text-[#213555]" />
              <h2 className="text-2xl font-bold text-[#213555]">
                Activity Logs
              </h2>
            </div>
            <div className="flex items-center space-x-2">
              <div className="relative transition-all duration-300">
                <input
                  type="text"
                  value={activityLogsSearchQuery}
                  onChange={(e) => setActivityLogsSearchQuery(e.target.value)}
                  placeholder="Search by user, action, or date and time"
                  className="w-80 px-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#213555] transition-all duration-300"
                />
                <FaSearch className="absolute right-3 top-3 text-gray-400 transition-all duration-300" />
              </div>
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
              <button
                onClick={() => {
                  // Download past 6 months of logs
                  const sixMonthsAgo = new Date();
                  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
                  const logs = activityLogs.filter(
                    (log) => new Date(log.timestamp) >= sixMonthsAgo
                  );

                  // Format logs for export
                  const formattedLogs = logs.map((log) => ({
                    Staff: `${log.staff_first_name} ${log.staff_last_name}`,
                    Date: new Date(log.timestamp).toLocaleString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                      timeZone: "Asia/Singapore",
                    }),
                    Action: log.action,
                    Details: log.details,
                  }));

                  // Create CSV content
                  const csvContent = [
                    ["Staff Name", "Date and Time", " ", "Action", "Details"],
                    ...formattedLogs.map((log) => [
                      log.Staff,
                      log.Date,
                      log.Action,
                      log.Details,
                    ]),
                  ]
                    .map((row) => row.join(","))
                    .join("\n");

                  // Create and trigger download
                  const blob = new Blob([csvContent], { type: "text/csv" });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `activity_logs_${new Date()
                    .toISOString()
                    .slice(0, 10)}.csv`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  window.URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 rounded-lg bg-white hover:bg-gray-100 text-[#213555] transition-all duration-200"
              >
                <span className="flex items-center space-x-1">
                  <FaDownload className="text-sm" />
                  <span>Export Logs</span>
                </span>
              </button>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <div className="overflow-y-auto max-h-[330px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-[#213555] sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Staff
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Date
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Action
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-white uppercase tracking-wider">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filterActivityLogs().length === 0 ? (
                      <tr>
                        <td
                          colSpan="4"
                          className="px-6 py-4 text-center text-gray-500"
                        >
                          No activity logs available.
                        </td>
                      </tr>
                    ) : (
                      filterActivityLogs().map((log) => (
                        <tr
                          key={log.id}
                          className="hover:bg-gray-50"
                          onClick={() => handleLogRowClick(log)}
                        >
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {log.staff_first_name} {log.staff_last_name}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {new Date(log.timestamp).toLocaleString("en-US", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                              timeZone: "Asia/Singapore",
                            })}{" "}
                            ||{" "}
                            {new Date(log.timestamp).toLocaleTimeString(
                              "en-US",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                                timeZone: "Asia/Singapore",
                              }
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {log.action}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            {log.details}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AdminDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        staff={selectedAdmin}
        onStaffAction={handleStaffAction}
      />
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 transition-opacity duration-300 ease-in-out">
          <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4 shadow-lg transform transition-all duration-300 ease-in-out relative">
            <button
              onClick={() => setShowSuccessModal(false)}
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
    </div>
  );
};

// StatCard Component (unchanged)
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

export default AdminHomePage;
