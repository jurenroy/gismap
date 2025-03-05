import React from 'react';
import ShapefileDownloadList from '../components/ShapefileDownloadList';
import { useNavigate } from 'react-router-dom';
import { FaArrowLeft } from 'react-icons/fa';

const ShapefileDownloadsPage = () => {
  const navigate = useNavigate();

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center mb-6">
        <button 
          onClick={() => navigate(-1)} 
          className="mr-4 text-[#213555] hover:text-[#4F709C] transition-colors"
        >
          <FaArrowLeft size={20} />
        </button>
        <h1 className="text-3xl font-bold text-[#213555]">Shapefile Downloads</h1>
      </div>
      
      <div className="bg-gray-50 p-6 rounded-lg shadow-md">
        <p className="mb-6 text-gray-700">
          This page allows administrators to download submitted shapefiles in various formats.
          Select the format you want to download for each submission.
        </p>
        
        <ShapefileDownloadList />
      </div>
    </div>
  );
};

export default ShapefileDownloadsPage;
