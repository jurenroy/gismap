import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { IoLogOut, IoMenu } from "react-icons/io5";
import { FaPlus, FaTimes } from "react-icons/fa";
import AddTemplateModal from "./AddTemplateModal";
import ViewTemplateModal from "./ViewTemplateModal";
import {
  getMapTemplates,
  updateMapTemplate,
  deleteMapTemplate,
} from "../../../services/mapTemplateService";
import { BASE_URL } from "../../../constants";

export default function StaffMapTemplates() {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mapTemplates, setMapTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  useEffect(() => {
    const fetchMapTemplates = async () => {
      try {
        const data = await getMapTemplates(false); // Pass false for authenticated access
        setMapTemplates(data);
        setLoading(false);
      } catch (err) {
        setError("Failed to load map templates");
        setLoading(false);
      }
    };

    fetchMapTemplates();
  }, []);

  const handleAddTemplate = async (newTemplate) => {
    try {
      // The actual API call is handled in AddTemplateModal
      setMapTemplates([...mapTemplates, newTemplate]);
      setIsAddModalOpen(false);
    } catch (error) {
      console.error("Error adding template:", error);
    }
  };

  const handleDeleteTemplate = async (id) => {
    if (!window.confirm("Are you sure you want to delete this template?")) {
      return;
    }

    try {
      await deleteMapTemplate(id);
      setMapTemplates(mapTemplates.filter((template) => template.id !== id));
      setIsViewModalOpen(false); // Close the view modal
      setSelectedTemplate(null); // Clear the selected template
      toast.success("Template deleted successfully");
    } catch (error) {
      console.error("Error deleting template:", error);
      toast.error(error.response?.data?.message || "Failed to delete template");
    }
  };

  const filteredTemplates = mapTemplates.filter(
    (template) =>
      template.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase())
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
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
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
        <div className="mt-2">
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
              Map Templates
            </h1>
            <div className="flex items-center gap-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search map templates..."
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
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="bg-[#D8C4B6] text-[#213555] px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-[#1a2a44] hover:text-white"
              >
                <FaPlus /> Add Template
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-auto mt-1 p-10">
          <div className="max-w-8xl mx-auto">
            {/* Map Templates Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {loading ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  Loading map templates...
                </div>
              ) : error ? (
                <div className="col-span-full text-center py-8 text-red-500">
                  {error}
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  No map templates found matching your search.
                </div>
              ) : (
                filteredTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300 cursor-pointer"
                    onClick={() => {
                      setSelectedTemplate(template);
                      setIsViewModalOpen(true);
                    }}
                  >
                    <img
                      src={
                        template.preview_image || "https://placehold.co/300x200"
                      }
                      alt={template.title}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-6">
                      <h2 className="text-xl font-semibold text-gray-900 mb-2">
                        {template.title}
                      </h2>
                      <p className="text-gray-600 mb-4 line-clamp-2 h-[48px] overflow-hidden">
                        {template.description}
                      </p>
                      <div className="flex justify-between items-center">
                        <span className="text-2xl font-bold text-[#213555]">
                          ₱{Number(template.price).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>

      <AddTemplateModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddTemplate}
      />

      <ViewTemplateModal
        isOpen={isViewModalOpen}
        onClose={() => {
          setIsViewModalOpen(false);
          setSelectedTemplate(null);
        }}
        template={selectedTemplate}
        onUpdate={async (id, data) => {
          try {
            const updatedTemplate = await updateMapTemplate(id, data);
            setMapTemplates(
              mapTemplates.map((t) => (t.id === id ? updatedTemplate : t))
            );
            setSelectedTemplate(updatedTemplate); // Update the selected template
            toast.success("Template updated successfully");
          } catch (error) {
            console.error("Error updating template:", error);
            toast.error(
              error.response?.data?.message || "Failed to update template"
            );
            throw error;
          }
        }}
        onDelete={handleDeleteTemplate}
      />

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
