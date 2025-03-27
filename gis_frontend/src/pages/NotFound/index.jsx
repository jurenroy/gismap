import React from "react";
import notfound from "../../assets/notfound.gif";

const NotFoundPage = () => {
  // return (
  //   <div className="flex items-center justify-center h-screen bg-gray-100">
  //     <div className="text-center">
  //       <h1 className="text-9xl font-bold text-red-500">404</h1>
  //       <p className="text-xl text-gray-700 mt-4">
  //         The page you are looking for does not exist! Balik sa page bruh!!
  //       </p>
  //     </div>
  //     {/* Add your image here beside the text */}
  //     {/* <img src="your-image-url.png" alt="Not Found" className="w-48 h-48 ml-8" /> */}
  //   </div>
  // );

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* GIF Background */}
      <img
        src={notfound}
        alt="Full Screen 404 GIF"
        className="absolute object-cover w-full h-full"
      />

      {/* Content Overlay */}
      <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center text-center bg-black bg-opacity-20 text-white">
        <h1 className="text-6xl font-bold mb-4">404 - Page Not Found</h1>
        <p className="text-lg mb-8">
          Oops! Looks like this page got lost in the internet.
        </p>
        <a
          href="/"
          className="bg-[#213555] hover:bg-white hover:text-[#213555] text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline"
        >
          Take me back home!
        </a>
      </div>
    </div>
  );
};

export default NotFoundPage;
