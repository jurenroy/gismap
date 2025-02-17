import React from 'react';
import { IoCloudUpload } from 'react-icons/io5';

const ShpUploadButton = () => {
  const handleShpUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Here you would implement the SHP file processing
      // This is a placeholder for the actual implementation
      console.log('SHP file selected:', file.name);
    }
  };

  return (
    <div className="absolute bottom-20 left-5 z-[1000]">
      <input
        type="file"
        accept=".shp,.shx,.dbf,.prj"
        onChange={handleShpUpload}
        className="hidden"
        id="shp-upload"
      />
      <label
        htmlFor="shp-upload"
        className="flex items-center gap-2 bg-white text-[#213555] px-4 py-2 rounded-lg shadow-md cursor-pointer hover:bg-gray-50 transition-colors"
      >
        <IoCloudUpload className="text-xl" />
        Upload SHP
      </label>
    </div>
  );
};

export default ShpUploadButton;
