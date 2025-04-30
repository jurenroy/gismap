import React, { useState, useEffect, useRef } from "react";
import {
  FaTimesCircle,
  FaUpload,
  FaFileAlt,
  FaTimes,
  FaSpinner,
} from "react-icons/fa";

const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  showTextInput = false,
  textInputLabel = "",
  showFileUpload = false,
  confirmButtonLabel = "Confirm",
}) => {
  const [inputValue, setInputValue] = useState("");
  const [fileError, setFileError] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef(null);
  const MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50MB in bytes

  // Reset input value and files when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setInputValue("");
      setFileError("");
      setSelectedFiles([]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (showTextInput && !inputValue.trim()) {
      alert("Please provide a message");
      return;
    }
    if (showFileUpload && (!selectedFiles || selectedFiles.length === 0)) {
      alert("Please select at least one PDF file");
      return;
    }

    try {
      setIsLoading(true);
      // Call onConfirm with both input value and files
      await onConfirm(inputValue, selectedFiles);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setInputValue("");
    setFileError("");
    setSelectedFiles([]);
    onClose();
  };

  const handleFileChange = (event) => {
    const files = Array.from(event.target.files);

    // Validate file types
    const invalidFiles = files.filter(
      (file) => file.type !== "application/pdf"
    );
    if (invalidFiles.length > 0) {
      setFileError("Only PDF files are allowed");
      event.target.value = "";
      return;
    }

    // Calculate total size including existing files
    const existingSize = selectedFiles.reduce(
      (total, file) => total + file.size,
      0
    );
    const newSize = files.reduce((total, file) => total + file.size, 0);
    const totalSize = existingSize + newSize;

    if (totalSize > MAX_TOTAL_SIZE) {
      setFileError("Total file size exceeds 50MB limit");
      event.target.value = "";
      return;
    }

    // Add new files to existing files
    const newFiles = [...selectedFiles, ...files];

    setSelectedFiles(newFiles);
    setFileError("");
    event.target.value = "";
  };

  const handleRemoveFile = (index) => {
    const newFiles = [...selectedFiles];
    newFiles.splice(index, 1);
    setSelectedFiles(newFiles);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black opacity-50"
        onClick={handleClose}
      ></div>
      <div className="relative bg-white rounded-lg shadow-lg w-[500px] max-w-lg">
        <div className="bg-[#213555] text-white p-4 flex justify-between items-center rounded-t-lg">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button onClick={handleClose} className="text-white">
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
          {showFileUpload && (
            <div className="mb-4">
              <div className="flex flex-col">
                <div className="flex items-center mb-4">
                  <span className="font-medium min-w-[120px]">
                    Upload Files:
                  </span>
                  <div className="flex-1">
                    {fileError && (
                      <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md border border-red-200">
                        <p className="text-sm flex items-center">
                          <svg
                            className="w-4 h-4 mr-2"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                              clipRule="evenodd"
                            />
                          </svg>
                          {fileError}
                        </p>
                      </div>
                    )}

                    <input
                      type="file"
                      accept=".pdf"
                      onChange={handleFileChange}
                      className="hidden"
                      id="file-upload"
                      ref={fileInputRef}
                      multiple
                    />
                    <label
                      htmlFor="file-upload"
                      className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#213555]"
                    >
                      <FaUpload className="mr-2" />
                      Choose PDF Files
                    </label>
                  </div>
                </div>

                {/* Display selected files in scrollable container */}
                {selectedFiles.length > 0 && (
                  <div className="mt-2">
                    <div className="max-h-[200px] overflow-y-auto pr-2">
                      <div className="space-y-2">
                        {selectedFiles.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center text-sm text-gray-600 bg-gray-50 p-2 rounded"
                          >
                            <FaFileAlt className="mr-2 flex-shrink-0" />
                            <span className="truncate flex-1">{file.name}</span>
                            <span className="text-xs text-gray-500 mx-2 flex-shrink-0">
                              {(file.size / 1024 / 1024).toFixed(2)} MB
                            </span>
                            <button
                              onClick={() => handleRemoveFile(index)}
                              className="ml-2 text-red-500 hover:text-red-700 flex-shrink-0"
                              type="button"
                            >
                              <FaTimes />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Total files: {selectedFiles.length}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="flex justify-end space-x-4">
            <button
              onClick={handleClose}
              className="px-4 py-2 text-white bg-red-600 rounded hover:bg-red-700"
              type="button"
              disabled={isLoading}
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              className={`px-4 py-2 text-white rounded hover:bg-green-700 flex items-center justify-center min-w-[100px] ${
                (showFileUpload &&
                  (!selectedFiles || selectedFiles.length === 0)) ||
                isLoading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-[#213555]"
              }`}
              disabled={
                (showFileUpload &&
                  (!selectedFiles || selectedFiles.length === 0)) ||
                isLoading
              }
              type="button"
            >
              {isLoading ? <FaSpinner className="animate-spin mr-2" /> : null}
              {confirmButtonLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
