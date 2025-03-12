import api from "../../api";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { IoDownload, IoPerson, IoLogOut } from "react-icons/io5";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";

export default function UserDashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const [sitio, setSitio] = useState("");
  const [barangay, setBarangay] = useState("");
  const [province, setProvince] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [locationRemark, setLocationRemark] = useState("");
  const [fileUpload, setFileUpload] = useState("");
  const [formSubmitted, setFormSubmitted] = useState(false);

  useEffect(() => {
    const storedUserData = localStorage.getItem("userData");
    if (storedUserData) {
      try {
        setUserData(JSON.parse(storedUserData));
      } catch (e) {
        console.error("Error parsing stored user data:", e);
      }
    }

    const fetchUserData = async () => {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        navigate("/");
        return;
      }

      try {
        const response = await api.get("/auth/users/me/");
        const newUserData = response.data;
        setUserData(newUserData);
        localStorage.setItem("userData", JSON.stringify(newUserData));
      } catch (error) {
        console.error("Error fetching user data:", error);
        if (error.response?.status === 401) {
          localStorage.removeItem("userData");
          localStorage.removeItem(ACCESS_TOKEN);
          localStorage.removeItem(REFRESH_TOKEN);
          navigate("/user/login");
        }
      }
    };
    fetchUserData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem(ACCESS_TOKEN);
    localStorage.removeItem(REFRESH_TOKEN);
    localStorage.removeItem("userData");
    navigate("/");
  };

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  const validateForm = () => {
    let isValid = true;
    const errorMessages = [];

    if (!sitio) {
      errorMessages.push('Please enter Sitio.');
      isValid = false;
    }
    if (!barangay) {
      errorMessages.push('Please enter Barangay.');
      isValid = false;
    }
    if (!province) {
      errorMessages.push('Please enter Province.');
      isValid = false;
    }
    if (!municipality) {
      errorMessages.push('Please enter Municipality.');
      isValid = false;
    }
    if (!locationRemark) {
      errorMessages.push('Please enter Location Remark.');
      isValid = false;
    }
    if (!fileUpload) {
      errorMessages.push('Please upload a file.');
      isValid = false;
    }

    if (!isValid) {
      alert(errorMessages.join('\n'));
    }

    return isValid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    // Proceed with form submission logic here
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside
        className={`bg-white w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] transition-transform ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-64"
        } md:translate-x-0 fixed md:relative h-full`}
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
        <div className="w-full h-[2px] bg-[#213555] mt-2 border-b border-[#213555]"></div>
        <div className="mt-2">
          <div className="text-base font-semibold text-[#213555] uppercase">
            <button
              onClick={() => navigate("/user/homepage")}
              className="flex items-center gap-3 w-full p-3 text-[#213555] hover:bg-[#213555] hover:text-white rounded-lg transition duration-300 text-left"
            >
              Homepage
            </button>
            <button
              onClick={() => navigate("/user/settings")}
              className="flex items-center gap-3 w-full p-3 text-[#213555] hover:bg-[#213555] hover:text-white rounded-lg transition duration-300 text-left"
            >
              Settings
            </button>
          </div>
        </div>
        {/* Logout Button */}
        <div className="absolute bottom-5 left-5 right-5">
          <button
            className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-[#213555] text-white rounded-lg hover:bg-[#1a2a44] transition-colors font-medium"
            onClick={handleLogout}
          >
            <IoLogOut className="text-xl" />
            LOGOUT
          </button>
        </div>
      </aside>

      {/* Right Panel with Table and Form */}
      <div className="flex-1 flex flex-col p-6 overflow-y-auto bg-[#213555]">
        <h1 className="text-4xl font-bold mx-10 mt-5 text-white">Dashboard</h1>
        <div className="mt-8 mx-10">
          <table className="h-full w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Assessor
                </th>
                <th className="border px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              <tr className="hover:bg-gray-50">
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                    Approved
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    CERT-01
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">John Doe</div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <a
                    href={``} // Replace with the actual path to the PDF
                    className="text-sm text-blue-600 hover:underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download PDF
                  </a>
                </td>
              </tr>
              {/* Add more sample rows as needed */}
              <tr className="hover:bg-gray-50">
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                    On Process
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    CERT-02
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">Jane Smith</div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <span className="text-sm text-gray-400">Waiting</span>
                </td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                    Review
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm font-medium text-gray-900">
                    CERT-02
                  </div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <div className="text-sm text-gray-900">Jane Smith</div>
                </td>
                <td className="border px-6 py-4 whitespace-nowrap text-center">
                  <span className="text-sm text-gray-400">Reviewing</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* FORMS SECTIONS */}
        <div className="mt-10 mx-10">
          <h3 className="text-xl font-bold mb-3 text-white">Certificate</h3>
        </div>
        <button
          className={`dropdown-button flex items-center justify-between px-4 py-2 mx-10 text-[#213555] bg-white ${
            isDropdownOpen ? "rounded-t-lg" : "rounded-lg"
          } hover:bg-[#f0f0f0] hover:text-[#000] transition-all duration-200`}
          onClick={toggleDropdown}
        >
          Request Form
        </button>
        <div
          className={`h-full dropdown-form shadow-lg p-4 bg-white text-black transition-all duration-300 ease-in-out ${
            isDropdownOpen
              ? "mx-10 opacity-100 rounded-b-lg"
              : "mx-10 opacity-0 overflow-hidden"
          }`}
        >
          <form onSubmit={handleSubmit}>
            <div
              className={`flex items-center w-full border ${
                (formSubmitted && !sitio) ? "border-red-500" : "border-gray-300"
              } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
            >
              <input
                type="text"
                className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                  (formSubmitted && !sitio) ? "placeholder-red-400" : "placeholder-gray-400"
                }`}
                id="sitio"
                name="sitio"
                value={sitio}
                onChange={(e) => setSitio(e.target.value)}
                placeholder="Sitio"
                required
              />
            </div>
            <div
              className={`flex items-center w-full border ${
                (formSubmitted && !barangay) ? "border-red-500" : "border-gray-300"
              } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
            >
              <input
                type="text"
                className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                  (formSubmitted && !barangay) ? "placeholder-red-400" : "placeholder-gray-400"
                }`}
                id="barangay"
                name="barangay"
                value={barangay}
                onChange={(e) => setBarangay(e.target.value)}
                placeholder="Barangay"
                required
              />
            </div>
            <div
              className={`flex items-center w-full border ${
                (formSubmitted && !province) ? "border-red-500" : "border-gray-300"
              } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
            >
              <input
                type="text"
                className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                  (formSubmitted && !province) ? "placeholder-red-400" : "placeholder-gray-400"
                }`}
                id="province"
                name="province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                placeholder="Province"
                required
              />
            </div>
            <div
              className={`flex items-center w-full border ${
                (formSubmitted && !municipality) ? "border-red-500" : "border-gray-300"
              } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
            >
              <input
                type="text"
                className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                  (formSubmitted && !municipality) ? "placeholder-red-400" : "placeholder-gray-400"
                }`}
                id="municipality"
                name="municipality"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                placeholder="Municipality"
                required
              />
            </div>
            <div
              className={`flex items-center w-full border ${
                (formSubmitted && !locationRemark) ? "border-red-500" : "border-gray-300"
              } rounded-lg shadow-sm focus-within:ring-2 focus-within:ring-blue-500 transition`}
            >
              <textarea
                id="locationRemark"
                name="locationRemark"
                rows="4"
                className={`w-full px-3 py-2 text-gray-700 bg-white outline-none rounded-lg ${
                  (formSubmitted && !locationRemark) ? "placeholder-red-400" : "placeholder-gray-400"
                }`}
                value={locationRemark}
                onChange={(e) => setLocationRemark(e.target.value)}
                placeholder="Other Remarks"
              />
            </div>
            <label htmlFor="fileUpload">Upload File Attachments:</label>
            <input
              type="file"
              id="fileUpload"
              name="fileUpload"
              className={`mt-2 border ${
                (formSubmitted && !fileUpload) ? 'border-red-500' : 'border-gray-300'
              } rounded-lg p-2 bg-gray-50 text-gray-700 outline-none`}
              multiple
              required
            />
            <div className="flex items-center justify-end">
              <button
                type="submit"
                className="mt-2 bg-blue-500 text-white rounded-lg px-4 py-2 hover:bg-blue-600 transition-all duration-200"
              >
                Submit
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
