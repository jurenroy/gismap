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
} from "react-icons/fa";
import {
  ACCESS_TOKEN,
  REFRESH_TOKEN
} from "../../constants";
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
    const name = localStorage.getItem("adminUsername") || "Admin";
    setAdminName(name);
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleLogout = () => {
    localStorage.removeItem('adminAccessToken');
    localStorage.removeItem('adminRefreshToken');
    localStorage.removeItem("adminUsername");
    localStorage.removeItem("isAdmin");
    navigate("/");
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
        <div className={`${showMobileMenu ? 'absolute top-16 right-0 bg-[#D8C4B6] w-full shadow-lg' : 'hidden'} md:flex md:relative md:top-0 md:shadow-none md:w-auto md:items-center md:space-x-2`}>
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
                    <p className={`text-sm ${notification.unread ? "font-semibold" : ""}`}>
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

const StaffHomePage = () => {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState("October");
  const [activeFilter, setActiveFilter] = useState("Pending");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [stats, setStats] = useState({
    totalUsers: 40689,
    totalCertificates: 10293,
    pendingCertificates: 9000,
    finishedOrders: 2040,
  });

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('adminAccessToken');
        if (!token) {
          navigate("/staff");
          return;
        }

        const response = await api.get("/auth/users/me/", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        // Check if user is staff (role_id 2 or 3)
        if (response.data.role_id !== 2 && response.data.role_id !== 3) {
          console.log("User is not staff");
          navigate("/staff");
          return;
        }

        console.log("Staff verification successful");
        setIsAuthorized(true);
      } catch (error) {
        console.error("Auth error:", error);
        navigate("/staff");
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
    return <Navigate to="/staff" replace />;
  }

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

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4 mt-8 sm:mt-16 mb-8">
          {["Pending", "On Review", "Rejected", "Approved", "All"].map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-4 sm:px-6 py-2 rounded-lg text-sm sm:text-base font-medium transition-all duration-200 ${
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
        <div>
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-2">
              <FaFileAlt className="text-xl sm:text-2xl text-[#213555]" />
              <h2 className="text-xl sm:text-2xl font-semibold text-[#213555]">
                Request Forms
              </h2>
            </div>
          </div>
          <RequestFormsList 
            filter={activeFilter} 
            showSuccessModal={showSuccessModal}
            setShowSuccessModal={setShowSuccessModal}
            successMessage={successMessage}
            setSuccessMessage={setSuccessMessage}
          />
        </div>
      </div>
    </div>
  );
};

// Stat Card Component
const StatCard = ({ title, value, icon, change, color, textColor }) => (
  <div className={`${color} p-4 sm:p-6 rounded-lg shadow-lg`}>
    <div className="flex justify-between items-start mb-4">
      <div>
        <h3 className={`text-base sm:text-lg font-semibold ${textColor}`}>{title}</h3>
        <p className={`text-2xl sm:text-3xl font-bold ${textColor} mt-2`}>{value}</p>
      </div>
      <div className={`p-2 sm:p-3 rounded-full ${color} ${textColor}`}>{icon}</div>
    </div>
    <p className="text-xs sm:text-sm text-gray-600">{change}</p>
  </div>
);

export default StaffHomePage;
