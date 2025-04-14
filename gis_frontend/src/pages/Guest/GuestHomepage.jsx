import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { IoLogOut, IoMenu } from "react-icons/io5";
import { FaTimes } from "react-icons/fa";
import { getMapTemplates } from "../../services/mapTemplateService";
import { API_URL } from "../../constants";

export default function GuestHomepage() {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mapTemplates, setMapTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchMapTemplates = async () => {
      try {
        const data = await getMapTemplates(true); // Pass true for public access
        setMapTemplates(data);
        setLoading(false);
      } catch (err) {
        setError("Failed to load map templates");
        setLoading(false);
      }
    };

    fetchMapTemplates();
  }, []);

  // Filter map templates based on search query
  const filteredTemplates = mapTemplates.filter(
    (template) =>
      template.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
        <IoMenu
          size={24}
          className={`transform transition-transform duration-300 ${
            isSidebarOpen ? "" : ""
          }`}
        />
      </button>
      {/* Sidebar */}
      <aside
        className={`bg-[#213555] w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] fixed md:relative h-full z-40 transition-transform duration-300 ease-in-out ${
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
        <div className="w-full h-[2px] bg-white mt-2 border-b border-[#213555]"></div>
        {/* Logout Button */}
        <div className="absolute bottom-5 left-5 right-5">
          <button
            className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-white text-[#213555] rounded-lg hover:bg-gray-800 hover:text-white transition-colors font-medium"
            onClick={() => navigate("/")}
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
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden text-gray-600"
            >
              <IoMenu size={24} />
            </button>
            <h1 className="text-xl font-semibold text-gray-800">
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
                    className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300"
                  >
                    <img
                      src={template.preview_image || "https://placehold.co/300x200"}
                      onError={(e) => {
                        console.error('Image failed to load:', template.preview_image);
                        e.target.src = 'https://placehold.co/300x200';
                      }}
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
                          ₱{template.price}
                        </span>
                        <button
                          onClick={() => {
                            /* Add view details logic */
                          }}
                          className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#395886] transition-colors duration-300"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
