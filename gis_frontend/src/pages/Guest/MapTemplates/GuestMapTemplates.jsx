import React, { useState } from 'react';
import { useMapTemplates } from '../../../context/MapTemplateContext';
import { FaShoppingCart, FaUpload, FaDownload } from 'react-icons/fa';
// BASE_URL is now handled by the backend
import UploadReceiptModal from './UploadReceiptModal';

export default function GuestMapTemplates() {
  const { templates, markAsPurchased } = useMapTemplates();
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const handleUploadReceipt = async (templateId, receiptFile) => {
    // TODO: Integrate with backend API to verify receipt
    // For now, just simulate a successful verification
    markAsPurchased(templateId);
    setIsUploadModalOpen(false);
  };

  const handleDownload = (template) => {
    // TODO: Integrate with backend API to download the map file
    console.log('Downloading template:', template.title);
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Available Map Templates</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {templates.map((template) => (
          <div key={template.id} className="bg-white rounded-lg shadow-md p-4">
            <img
              src={template.preview_image || 'https://placehold.co/300x200'}
              onError={(e) => {
                console.error('Image failed to load:', template.preview_image);
                e.target.src = 'https://placehold.co/300x200';
              }}
              alt={template.title}
              className="w-full h-48 object-cover rounded-lg mb-4"
            />
            <div className="flex items-center mb-2">
              <h3 className="text-lg font-semibold">{template.title}</h3>
              {template.guest_orders_count > 0 && (
                <span className="ml-2 px-2 py-1 bg-green-600 text-white text-xs rounded">Ordered</span>
              )}
            </div>
            <p className="text-gray-600 mb-2">{template.description}</p>
            <p className="text-[#213555] font-bold mb-4">${template.price}</p>
            
            {template.isPurchased ? (
              <button
                onClick={() => handleDownload(template)}
                className="w-full bg-green-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-green-700"
              >
                <FaDownload /> Download Map
              </button>
            ) : (
              <button
                onClick={() => {
                  setSelectedTemplate(template);
                  setIsUploadModalOpen(true);
                }}
                className="w-full bg-[#213555] text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-[#1a2a44]"
              >
                <FaUpload /> Upload Receipt
              </button>
            )}
          </div>
        ))}
      </div>

      <UploadReceiptModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUpload={(receipt) => handleUploadReceipt(selectedTemplate?.id, receipt)}
        template={selectedTemplate}
      />
    </div>
  );
}
