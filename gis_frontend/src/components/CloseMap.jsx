import { useEffect, useState } from "react";
import { IoClose } from "react-icons/io5";

const CloseMap = () => {
  const [fade, setFade] = useState(false);

  const handleClose = () => {
    setFade(true);
    setTimeout(() => {
      window.close();
    }, 300);
  };

  return (
    <button
      className={`fixed top-5 left-5 z-[9999] flex flex-col justify-center items-center w-10 h-10 bg-white rounded-lg shadow-lg transition-opacity duration-500 ${
        fade ? "opacity-0" : "opacity-100"
      }`}
      onClick={handleClose}
    >
      <span>
        <IoClose className="text-4xl" />
      </span>
    </button>
  );
};

export default CloseMap;
