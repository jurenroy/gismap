import React, { useEffect, useState } from "react";
import {
  FaEdit,
  FaTrash,
  FaMapMarkedAlt,
  FaCalendarAlt,
  FaUser,
  FaDownload,
} from "react-icons/fa";
import { MdDescription } from "react-icons/md";
import { BsCurrencyDollar } from "react-icons/bs";
import { BASE_URL } from "../../../constants";
import EditTemplateModal from "./EditTemplateModal";

// Add custom scrollbar styles
const scrollbarStyles = `
  .custom-scrollbar::-webkit-scrollbar {
    width: 6px;
  }
  .custom-scrollbar::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 3px;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb {
    background: #D8C4B6;
    border-radius: 3px;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background: #213555;
  }
`;

export default function ViewTemplateModal({
  isOpen,
  onClose,
  template,
  onUpdate,
  onDelete,
}) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === "Escape" && isOpen) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscKey);

    return () => {
      document.removeEventListener("keydown", handleEscKey);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (template) {
      setIsEditModalOpen(false);
    }
  }, [template]);

  const handleEdit = () => {
    setIsEditModalOpen(true);
  };

  const handleEditClose = () => {
    setIsEditModalOpen(false);
  };

  const handleUpdate = async (templateId, formData) => {
    try {
      await onUpdate(templateId, formData);
      setIsEditModalOpen(false);
    } catch (error) {
      console.error("Error in handleUpdate:", error);
      throw error;
    }
  };

  if (!isOpen || !template) return null;

  return (
    <>
      <style>{scrollbarStyles}</style>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg w-full max-w-4xl p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex flex-col gap-6">
            {/* Header Section */}
            <div className="flex justify-between items-start border-b border-gray-200 pb-4">
              <h2 className="text-3xl font-bold text-[#213555]">
                {template.title}
              </h2>
              <div className="text-2xl font-bold text-[#213555]">
                ₱{Number(template.price).toLocaleString()}
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Image Section */}
              <div className="space-y-4">
                <img
                  src={
                    template.preview_image
                      ? template.preview_image.includes("http")
                        ? template.preview_image
                        : `${BASE_URL}/${template.preview_image}`
                      : "https://placehold.co/300x200"
                  }
                  alt={template.title}
                  className="w-full h-[400px] object-cover rounded-lg shadow-md"
                />
                <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
                  <h3 className="text-lg font-semibold text-[#213555] mb-2 flex items-center gap-2">
                    <FaMapMarkedAlt /> Map Details
                  </h3>
                  <div className="space-y-2 text-gray-600">
                    <p className="flex items-center gap-2">
                      <FaCalendarAlt className="text-[#213555]" />
                      Created:{" "}
                      {new Date(template.created_at).toLocaleString("en-US", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </p>
                    <p className="flex items-center gap-2">
                      <FaUser className="text-[#213555]" />
                      Created by:{" "}
                      {template.created_by?.role_id === 2
                        ? template.created_by?.first_name &&
                          template.created_by?.last_name
                          ? `${template.created_by.first_name} ${template.created_by.last_name}`
                          : template.created_by?.username || "Unknown Staff"
                        : template.created_by?.username || "Unknown"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Details Section */}
              <div className="space-y-6">
                <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
                  <h3 className="text-lg font-semibold text-[#213555] mb-3 flex items-center gap-2">
                    <MdDescription /> Description
                  </h3>
                  <div className="h-[230px] overflow-y-auto pr-2 custom-scrollbar">
                    <p className="text-gray-600 break-words whitespace-pre-line">
                      {template.description}
                    </p>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
                  <h3 className="text-lg font-semibold text-[#213555] mb-3 flex items-center gap-2">
                    <BsCurrencyDollar /> Pricing Information
                  </h3>
                  <div className="text-gray-600">
                    <p>Base Price: ₱{Number(template.price).toLocaleString()}</p>
                    {template.discount && (
                      <p className="text-green-600">
                        Discount: {template.discount}% off
                      </p>
                    )}
                  </div>
                </div>

                {template.map_file && (
                  <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
                    <h3 className="text-lg font-semibold text-[#213555] mb-3 flex items-center gap-2">
                      <FaMapMarkedAlt /> Map File
                    </h3>
                    <a
                      href={template.map_file}
                      className="text-blue-500 hover:text-blue-600 flex items-center gap-2"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <FaDownload /> Download Map File
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 border-t border-gray-200 pt-4 mt-4">
              <button
                onClick={handleEdit}
                className="flex items-center gap-2 px-6 py-3 bg-[#D8C4B6] text-[#213555] rounded-lg hover:bg-[#1a2a44] hover:text-white transition-colors font-medium"
              >
                <FaEdit /> Edit
              </button>
              <button
                onClick={() => onDelete(template.id)}
                className="flex items-center gap-2 px-6 py-3 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors font-medium"
              >
                <FaTrash /> Delete
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors ml-auto font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
        <EditTemplateModal
          isOpen={isEditModalOpen}
          onClose={handleEditClose}
          template={template}
          onUpdate={handleUpdate}
          key={template?.id}
        />
      </div>
    </>
  );
}
