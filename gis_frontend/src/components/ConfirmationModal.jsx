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
  staffDropdown = false,
  staffList = [],
  selectedStaffId = "",
  setSelectedStaffId = () => {},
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

  // --- Staff dropdown for assignment ---
  // Render just above the confirm button if enabled
  // (You can adjust placement as needed)

  const renderStaffDropdown = () => (
    <div className="mb-4">
      <label className="block mb-1 font-medium text-gray-700">Assign to Staff</label>
      <select
        value={selectedStaffId}
        onChange={e => setSelectedStaffId(e.target.value)}
        required
        className="form-select w-full border border-gray-300 rounded px-2 py-1"
      >
        <option value="">Select staff</option>
        {staffList.map(staff => (
          <option key={staff.id} value={staff.id}>
            {staff.first_name} {staff.last_name} ({staff.username})
          </option>
        ))}
      </select>
    </div>
  );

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
      // If staffDropdown is enabled, pass selectedStaffId as the first argument
      if (staffDropdown) {
        await onConfirm(selectedStaffId, selectedFiles);
      } else {
        await onConfirm(inputValue, selectedFiles);
      }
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
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-6 max-w-md w-full">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">{title}</h3>
            <button
              onClick={handleClose}
              className="text-gray-500 hover:text-gray-700"
            >
              <FaTimesCircle className="w-5 h-5" />
            </button>
          </div>

          <div className="modal-content">
            <h2 className="modal-title">{title}</h2>
            <p className="modal-message">{message}</p>
            {staffDropdown && renderStaffDropdown()}
            {showTextInput && (
              <div className="mb-4">
                <label className="block mb-1 font-medium text-gray-700">{textInputLabel}</label>
                <textarea
                  className="form-input w-full border border-gray-300 rounded px-2 py-1"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  rows={3}
                />
              </div>
            )}
            {showFileUpload && (
              <div className="mb-4">
                <label className="block mb-1 font-medium text-gray-700">Select PDF files to upload</label>
                <input
                  type="file"
                  accept="application/pdf"
                  multiple
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="form-input"
                  id="file-upload"
                  style={{ display: 'none' }}
                />
                <label
                  htmlFor="file-upload"
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#213555]"
                >
                  <FaUpload className="mr-2" />
                  Choose PDF Files
                </label>
                {fileError && <div className="text-red-500 text-sm mt-1">{fileError}</div>}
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
  </div>
  );
};

export default ConfirmationModal;
