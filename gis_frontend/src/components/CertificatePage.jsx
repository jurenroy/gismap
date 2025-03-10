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
        className={`bg-white w-64 p-5 border-r shadow-lg transition-transform ${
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
          <button className="md:hidden" onClick={() => setIsSidebarOpen(false)}>
            <X size={24} />
          </button>
        </div>
        <div className="mb-8">
          <div className="text-base font-semibold text-[#213555] mb-4 uppercase">
            <button
              onClick={() => navigate("/user/certificate")}
              className="flex items-center gap-3 w-full px-3 py-2 text-[#213555] hover:bg-[#213555]/5 rounded-lg transition-colors text-left"
            >
              Certificate
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Navbar */}
        <header className="bg-white p-4 shadow-md flex items-center justify-between md:hidden">
          <button className="p-2" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} />
          </button>
          <h2 className="text-lg font-semibold">Dashboard</h2>
        </header>

        {/* Content Area */}
        <main className="p-6 flex-1 overflow-y-auto">
          <h1 className="text-2xl font-bold mb-4">Welcome to the Dashboard</h1>
          <p className="text-gray-600">
            This is where your content will be displayed.
          </p>
        </main>
      </div>
    </div>
  );
}
