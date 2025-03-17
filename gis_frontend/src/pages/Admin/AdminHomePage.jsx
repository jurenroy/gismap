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

  useEffect(() => {
    const name = localStorage.getItem("admin_name") || "Admin";
    setAdminName(name);
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleLogout = () => {
    // Clear staff-specific tokens
    localStorage.removeItem("staffAccessToken");
    localStorage.removeItem("staffRefreshToken");
    localStorage.removeItem("staffId");
    localStorage.removeItem("staffUsername");
    localStorage.removeItem("staffEmail");
    localStorage.removeItem("staffName");
    localStorage.removeItem("isStaff");

    // Also clear standard tokens
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);

    // Navigate to staff login page
    window.location.href = "/admin";
  };

  return (
    <nav className="bg-[#D8C4B6] shadow-md px-2 py-1">
      <div className="flex justify-between items-center">
        {/* Logo */}
        <div className="flex items-center">
          <img
            src="../src/assets/logofinal.png"
            alt="DENR Logo"
            className="ml-2 h-[50px] w-auto"
          />
        </div>

        {/* Right Side Items */}
        <div className="flex items-center space-x-2">
          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 w-10 h-10 hover:bg-gray-100 rounded-full relative"
            >
              <FaBell className="text-[#213555] text-2xl" />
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
          <div className="relative">
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center space-x-3 p-2 hover:bg-gray-100 rounded-lg"
            >
              <img
                src="../src/assets/pedro-racoon.gif"
                alt="Admin"
                className="w-10 h-10 rounded-full"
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

const AdminHomePage = () => {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState("October");
  const [activeFilter, setActiveFilter] = useState("Pending");
  const [stats, setStats] = useState({
    totalUsers: 40689,
    totalCertificates: 10293,
    pendingCertificates: 9000,
    finishedOrders: 2040,
  });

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
    return null; // The useEffect will handle navigation
  }

  const handleLogout = () => {
    // Clear staff-specific tokens
    localStorage.removeItem("staffAccessToken");
    localStorage.removeItem("staffRefreshToken");
    localStorage.removeItem("staffId");
    localStorage.removeItem("staffUsername");
    localStorage.removeItem("staffEmail");
    localStorage.removeItem("staffName");
    localStorage.removeItem("isStaff");

    // Also clear standard tokens
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);

    // Navigate to staff login page
    window.location.href = "/admin";
  };

  // Mock data for the progress bars
  const progressData = [
    { day: "Mon", value: 65 },
    { day: "Tue", value: 45 },
    { day: "Wed", value: 80 },
    { day: "Thu", value: 55 },
    { day: "Fri", value: 70 },
    { day: "Sat", value: 40 },
    { day: "Sun", value: 60 },
  ];

  return (
    <div className="min-h-screen bg-[#F5EFE7]">
      <NavBar />
      <div className="mx-20">
        {/* Header */}
        <div className="flex justify-between items-center mx-1 mb-4">
          <div className="flex items-center space-x-4">
            <h1 className="mt-10 text-2xl font-bold text-[#213555]">
              Dashboard
            </h1>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total User"
            value={stats.totalUsers.toLocaleString()}
            icon={<FaUsers className="text-5xl" />}
            change="8.5% Up from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Total Certificate Order"
            value={stats.totalCertificates.toLocaleString()}
            icon={<FaBox className="text-5xl" />}
            change="1.3% Up from past week"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Pending Certificates"
            value={stats.pendingCertificates.toLocaleString()}
            icon={<FaClock className="text-5xl" />}
            change="4.3% Down from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
          <StatCard
            title="Finished Order"
            value={stats.finishedOrders.toLocaleString()}
            icon={<FaCheckCircle className="text-5xl" />}
            change="1.8% Up from yesterday"
            color="bg-[#F5EFE7]"
            textColor="text-[#213555]"
          />
        </div>

        {/* Filter Buttons */}
        <div className="flex items-center justify-center gap-4 mt-16 mb-8">
          {["Pending", "On Review", "Rejected", "Approved", "All"].map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-6 py-2 rounded-lg font-medium transition-all duration-200 ${
                activeFilter === filter
                  ? "bg-[#213555] text-white"
                  : "bg-white text-[#213555] hover:bg-gray-100"
              }`}
            >
              {filter}
            </button>
          ))}
        </div>

        {/* Request Forms Section */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-2">
              <FaFileAlt className="text-2xl text-[#213555]" />
              <h2 className="text-2xl font-semibold text-[#213555]">
                Request Forms
              </h2>
            </div>
          </div>
          <RequestFormsList filter={activeFilter} />
        </div>
      </div>
    </div>
  );
};

// Stat Card Component
const StatCard = ({ title, value, icon, change, color, textColor }) => (
  <div className={`${color} p-6 rounded-lg shadow-lg`}>
    <div className="flex justify-between items-start mb-4">
      <div>
        <h3 className={`text-lg font-semibold ${textColor}`}>{title}</h3>
        <p className={`text-3xl font-bold ${textColor} mt-2`}>{value}</p>
      </div>
      <div className={`p-3 rounded-full ${color} ${textColor}`}>{icon}</div>
    </div>
    <p className="text-sm text-gray-600">{change}</p>
  </div>
);

export default AdminHomePage;
