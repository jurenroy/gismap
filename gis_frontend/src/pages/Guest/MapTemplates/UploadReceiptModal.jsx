import React, { useState } from 'react';
import { FaTimes } from 'react-icons/fa';

export default function UploadReceiptModal({ isOpen, onClose, onUpload, template }) {
  const [receipt, setReceipt] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (receipt) {
      onUpload(receipt);
      setReceipt(null);
    }
  };

  if (!isOpen || !template) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Upload Payment Receipt</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <FaTimes />
          </button>
        </div>

        <div className="mb-4">
          <h3 className="font-semibold">{template.title}</h3>
          <p className="text-gray-600">Price: ${template.price}</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Upload Receipt Image
              </label>
              <input
                type="file"
                required
                accept="image/*"
                className="mt-1 block w-full"
                onChange={(e) => setReceipt(e.target.files[0])}
              />
              <p className="mt-1 text-sm text-gray-500">
                Please upload a clear image of your payment receipt
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-md text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!receipt}
              className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#1a2a44] disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Submit Receipt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
