import React from "react";

const NotFoundPage = () => {
  return (
    <div className="flex items-center justify-center h-screen bg-gray-100">
      <div className="text-center">
        <h1 className="text-9xl font-bold text-red-500">404</h1>
        <p className="text-xl text-gray-700 mt-4">
          The page you are looking for does not exist! Balik sa page bruh!!
        </p>
      </div>
      {/* Add your image here beside the text */}
      {/* <img src="your-image-url.png" alt="Not Found" className="w-48 h-48 ml-8" /> */}
    </div>
  );
};

export default NotFoundPage;