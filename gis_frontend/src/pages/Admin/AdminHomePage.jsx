import React from 'react';
import { FaUserShield, FaUsers, FaCog, FaChartBar } from 'react-icons/fa';

// AdminHomePage Component
// Provides a dashboard interface for admin users.
export default function AdminHomePage() {
  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <h1 className="text-3xl font-bold text-[#213555] mb-6">Admin Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* User Management Card */}
        <div className="bg-white p-6 rounded-lg shadow-md flex items-center">
          <FaUserShield className="text-4xl text-[#213555] mr-4" />
          <div>
            <h2 className="text-xl font-semibold">User Management</h2>
            <p className="text-gray-600">Manage user roles and permissions</p>
          </div>
        </div>
        {/* Reports Card */}
        <div className="bg-white p-6 rounded-lg shadow-md flex items-center">
          <FaChartBar className="text-4xl text-[#213555] mr-4" />
          <div>
            <h2 className="text-xl font-semibold">Reports</h2>
            <p className="text-gray-600">View system reports and analytics</p>
          </div>
        </div>
        {/* Settings Card */}
        <div className="bg-white p-6 rounded-lg shadow-md flex items-center">
          <FaCog className="text-4xl text-[#213555] mr-4" />
          <div>
            <h2 className="text-xl font-semibold">Settings</h2>
            <p className="text-gray-600">Configure system settings</p>
          </div>
        </div>
        {/* User Activity Card */}
        <div className="bg-white p-6 rounded-lg shadow-md flex items-center">
          <FaUsers className="text-4xl text-[#213555] mr-4" />
          <div>
            <h2 className="text-xl font-semibold">User Activity</h2>
            <p className="text-gray-600">Monitor user activity and logs</p>
          </div>
        </div>
      </div>
    </div>
  );
}
