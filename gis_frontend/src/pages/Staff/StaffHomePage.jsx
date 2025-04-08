import React, { useState, useEffect } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { API_URL } from "../../constants";
import {
  FaUsers,
  FaBox,
  FaClock,
  FaCheckCircle,
  FaBell,
  FaChevronDown,
  FaSignOutAlt,
  FaFileAlt,
  FaBars,
  FaTimes,
  FaUserCircle,
  FaCog,
  FaQuestionCircle,
} from "react-icons/fa";
import api from "../../api";
import RequestFormsList from "../../components/RequestFormsList";

// Navigation Bar Component
const NavBar = () => {
  const navigate = useNavigate();
  const [staffFullName, setStaffFullName] = useState(""); // Changed to store full name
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
    localStorage.removeItem("adminUsername");
    localStorage.removeItem("isAdmin");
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
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Original JWT decoding logic to fetch staff details
  useEffect(() => {
    const token = localStorage.getItem("adminAccessToken");
    if (token) {
      try {
        const base64Url = token.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(window.atob(base64));
        const userId = payload.user_id;

        api
          .get(`/auth/users/${userId}/`)
          .then((response) => {
            // Use first_name and last_name instead of username
            const { first_name, last_name } = response.data;
            const fullName =
              `${first_name || ""} ${last_name || ""}`.trim() || "Staff";
            setStaffFullName(fullName);
          })
          .catch((error) => {
            console.error("Error fetching staff details:", error);
            setStaffFullName("Staff"); // Fallback on error
          });
      } catch (error) {
        console.error("Error parsing JWT token:", error);
        setStaffFullName("Staff");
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
          <div className="relative p-2 md:p-0">
            <div
              onClick={handleProfileClick}
              className="flex items-center space-x-3 p-2 hover:bg-gray-100 rounded-lg w-full cursor-pointer"
            >
              <img
                src="../src/assets/pedro-racoon.gif"
                alt="Staff"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full"
              />
              <div className="text-left">
                <p className="text-sm font-bold text-[#213555] truncate">
                  {staffFullName}
                </p>
                <p className="text-xs text-[#213555]">Staff</p>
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
                      alt="Staff"
                      className="w-12 h-12 rounded-full"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#213555]">
                        {staffFullName}
                      </p>
                    </div>
                  </div>
                </div>
                {/* <div className="px-4 py-2 space-y-1">
                  <button className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2">
                    <FaUserCircle className="text-gray-500" />
                    <span>Profile</span>
                  </button>
                  <button className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2">
                    <FaCog className="text-gray-500" />
                    <span>Settings</span>
                  </button>
                  <button className="w-full px-3 py-2.5 text-left text-[#213555] hover:bg-gray-50 rounded-lg flex items-center space-x-2">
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

const StaffHomePage = () => {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("Pending");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalStaffs: 0,
    pendingCertificates: 0,
    finishedCertificates: 0,
  });
  const [unreadCounts, setUnreadCounts] = useState({
    Pending: 0,
    "On Review": 0,
    Rejected: 0,
    Approved: 0,
    All: 0,
  });
  const [statsLoading, setStatsLoading] = useState(false);

  // Fetch system statistics
  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const response = await api.get("/api/admin/stats/", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminAccessToken")}`,
        },
      });
      console.log("Stats API Response:", response.data);
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching statistics:", error);
      if (error.response) {
        console.error("API Error Response:", error.response.data);
      }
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

  // Fetch unread counts
  const fetchUnreadCounts = async () => {
    try {
      const token =
        localStorage.getItem("staffAccessToken") ||
        localStorage.getItem("adminAccessToken");
      const response = await api.get(`${API_URL}/unread-forms/`, {
        headers: {
          Authorization: `JWT ${token}`,
        },
      });
      console.log("Unread counts response:", response.data);
      setUnreadCounts(response.data);
    } catch (error) {
      console.error("Error fetching unread counts:", error);
      // Reset counts on error
      setUnreadCounts({
        Pending: 0,
        "On Review": 0,
        Rejected: 0,
        Approved: 0,
        All: 0,
      });
    }
  };

  // Poll for unread counts every 5 seconds
  useEffect(() => {
    fetchUnreadCounts(); // Initial fetch

    const interval = setInterval(() => {
      fetchUnreadCounts();
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(interval); // Cleanup on unmount
  }, []); // Empty dependency array means this runs once on mount

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem("adminAccessToken");
        if (!token) {
          navigate("/");
          return;
        }

        const response = await api.get("/auth/users/me/", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.data.role_id !== 2) {
          console.log("User is not staff");
          navigate("/");
          return;
        }

        console.log("Staff verification successful");
        setIsAuthorized(true);
      } catch (error) {
        console.error("Auth error:", error);
        navigate("/");
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
    fetchStats();

    // Set up an interval to refresh unread counts
    const unreadCountsInterval = setInterval(fetchUnreadCounts, 30000); // Refresh every 30 seconds

    // Clean up interval on component unmount
    return () => clearInterval(unreadCountsInterval);
  }, [navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen mx-2 p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-[#F5EFE7]">
      <NavBar />
      <div className="mx-4 sm:mx-8 md:mx-12 lg:mx-20 pb-8">
        {/* Header */}
        <div className="flex justify-between items-center mx-1 mb-4">
          <div className="flex items-center space-x-4">
            <h1 className="mt-10 text-xl sm:text-2xl font-bold text-[#213555]">
              Staff Dashboard
            </h1>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="flex flex-wrap justify-between gap-4 sm:gap-6 mb-8">
          <div className="flex-1 min-w-[200px] sm:min-w-[250px]">
            <StatCard
              title="Total User Account"
              value={
                statsLoading
                  ? "Loading..."
                  : (stats.totalUsers || 0).toLocaleString()
              }
              icon={<FaUsers className="text-4xl sm:text-5xl" />}
              color="bg-[#F5EFE7]"
              textColor="text-[#213555]"
            />
          </div>
          <div className="flex-1 min-w-[200px] sm:min-w-[250px]">
            <StatCard
              title="Pending Requests"
              value={
                statsLoading
                  ? "Loading..."
                  : (stats.pendingCertificates || 0).toLocaleString()
              }
              icon={<FaClock className="text-4xl sm:text-5xl" />}
              color="bg-[#F5EFE7]"
              textColor="text-[#213555]"
            />
          </div>
          <div className="flex-1 min-w-[200px] sm:min-w-[250px]">
            <StatCard
              title="Completed Requests"
              value={
                statsLoading
                  ? "Loading..."
                  : (stats.finishedCertificates || 0).toLocaleString()
              }
              icon={<FaCheckCircle className="text-4xl sm:text-5xl" />}
              color="bg-[#F5EFE7]"
              textColor="text-[#213555]"
            />
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 mt-8 sm:mt-16 mb-8">
          {["Pending", "On Review", "Rejected", "Approved", "All"].map(
            (filter) => (
              <button
                key={filter}
                onClick={async () => {
                  setActiveFilter(filter);
                  await fetchUnreadCounts(); // Refresh unread counts when changing filters
                }}
                className={`px-4 sm:px-6 py-2 rounded-lg text-sm sm:text-base font-medium transition-all duration-200 relative ${
                  activeFilter === filter
                    ? "bg-[#213555] text-white"
                    : "bg-white text-[#213555] hover:bg-gray-100"
                }`}
              >
                {filter}
                {unreadCounts[filter] > 0 && (
                  <span
                    className={`absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center ${
                      activeFilter === filter ? "border border-white" : ""
                    }`}
                  >
                    {unreadCounts[filter]}
                  </span>
                )}
              </button>
            )
          )}
        </div>

        {/* Request Forms Section */}
        <div>
          <RequestFormsList
            filter={activeFilter}
            showSuccessModal={showSuccessModal}
            setShowSuccessModal={setShowSuccessModal}
            successMessage={successMessage}
            setSuccessMessage={setSuccessMessage}
            onStatusChange={fetchUnreadCounts} // Pass callback to update unread counts
          />
        </div>
      </div>

      {/* Success Modal */}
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

export default StaffHomePage;
