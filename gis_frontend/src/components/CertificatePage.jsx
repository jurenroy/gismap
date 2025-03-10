import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";

export default function Dashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();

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
              className="flex items-center gap-3 w-full p-2 text-[#213555] hover:bg-[#213555] hover:text-white rounded-lg transition duration-300 text-left"
            >
              Homepage
            </button>
            <button
              onClick={() => navigate("/user/certificate")}
              className="flex items-center gap-3 w-full p-2 text-[#213555] hover:bg-[#213555] hover:text-white rounded-lg transition duration-300 text-left"
            >
              Certificate
            </button>
            <button
              onClick={() => navigate("/user/settings")}
              className="flex items-center gap-3 w-full p-2 text-[#213555] hover:bg-[#213555] hover:text-white rounded-lg transition duration-300 text-left"
            >
              Settings
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Content Area */}
        <main className="text-white p-6 flex-1 overflow-y-auto bg-[#213555]">
          <h1 className="text-4xl font-bold mx-10 my-4">Certificate</h1>
          <div className="overflow-x-auto mt-10 mx-10">
            <table className="min-w-full divide-y divide-gray-200">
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
                      For Review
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
                    <span className="text-sm text-gray-400">Not Approved</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </main>
      </div>
    </div>
  );
}
