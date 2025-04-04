import React, { useState, useEffect } from "react";
import { FaTimesCircle } from "react-icons/fa";

const ConfirmationModal = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  showTextInput = false,
  textInputLabel = "",
}) => {
  const [inputValue, setInputValue] = useState("");

  // Reset input value when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setInputValue("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (showTextInput && !inputValue.trim()) {
      alert("Please enter a message");
      return;
    }
    onConfirm(inputValue);
  };

  const handleClose = () => {
    setInputValue("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black opacity-50"
        onClick={handleClose}
      ></div>
      <div className="relative bg-white rounded-lg shadow-lg w-96 max-w-md">
        <div className="bg-[#213555] text-white p-4 flex justify-between items-center rounded-t-lg">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button
            onClick={handleClose}
            className="text-white hover:text-red-300"
          >
            <FaTimesCircle size={20} />
          </button>
        </div>
        <div className="p-6">
          <p className="text-gray-700 mb-6">{message}</p>
          {showTextInput && (
            <div className="mb-4">
              <label className="block text-gray-700 text-sm font-bold mb-2">
                {textInputLabel}
              </label>
              <textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                rows="3"
                placeholder="Enter your message here..."
              />
            </div>
          )}
          <div className="flex justify-end space-x-4">
            <button
              onClick={handleClose}
              className="px-4 py-2 text-gray-600 bg-gray-200 rounded hover:bg-gray-300"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              className="px-4 py-2 text-white bg-[#213555] rounded hover:bg-[#4F709C]"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
