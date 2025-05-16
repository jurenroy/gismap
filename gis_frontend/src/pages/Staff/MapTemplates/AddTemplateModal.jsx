import React, { useState, useCallback } from 'react';
import { FaTimes } from 'react-icons/fa';
import { createMapTemplate } from '../../../services/mapTemplateService';
import { toast } from 'react-toastify';

export default function AddTemplateModal({ isOpen, onClose, onAdd }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    mapFile: null,
    imageUrl: '',
    previewUrl: null
  });

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.add('border-[#213555]');
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.remove('border-[#213555]');
  }, []);

  const handleDrop = useCallback((e, type) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.remove('border-[#213555]');

    const file = e.dataTransfer.files[0];
    if (!file) return;

    if (type === 'map' && file.name.match(/\.(shp|kml|geojson)$/)) {
      setFormData(prev => ({ ...prev, mapFile: file }));
    } else if (type === 'image' && file.type.startsWith('image/')) {
      const imageUrl = URL.createObjectURL(file);
      setFormData(prev => ({ ...prev, imageUrl: file, previewUrl: imageUrl }));
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await createMapTemplate(formData);
      toast.success('Map template created successfully!');
      onAdd(response);
      setFormData({
        title: '',
        description: '',
        price: '',
        mapFile: null,
        imageUrl: ''
      });
      onClose();
    } catch (error) {
      console.error('Error creating template:', error);
      toast.error(error.response?.data?.message || 'Failed to create map template');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg w-full max-w-2xl">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-[#213555]">Add Map Template</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 transition-colors">
            <FaTimes size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  placeholder="Enter template title"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded focus:outline-none focus:border-[#213555]"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>

              <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  required
                  rows="4"
                  placeholder="Enter template description"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded focus:outline-none focus:border-[#213555] resize-none"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                <label className="block text-sm font-medium text-gray-700 mb-1">Price (₱)</label>
                <input
                  type="number"
                  required
                  min="0"
                  max="999999999.99"
                  step="0.01"
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded focus:outline-none focus:border-[#213555]"
                  value={formData.price}
                  onChange={(e) => {
                    const value = parseFloat(e.target.value);
                    if (value > 999999999.99) {
                      toast.error('Price cannot exceed ₱999,999,999.99');
                      return;
                    }
                    setFormData({ ...formData, price: e.target.value });
                  }}
                />
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-[#213555] mb-2">Map File</label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:border-[#213555] transition-colors">
                  <div className="space-y-1 text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                      <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="flex text-sm text-gray-600">
                      <label htmlFor="map-file" className="relative cursor-pointer rounded-md font-medium text-[#213555] hover:text-[#1a2a44] focus-within:outline-none">
                        <span>Upload a file</span>
                        <input
                          id="map-file"
                          type="file"
                          required
                          accept=".shp,.kml,.geojson,.pdf,.jpeg,.jpg,.png"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              setFormData({ ...formData, mapFile: file });
                            }
                          }}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-gray-500">.shp, .kml, .geojson, .pdf, .jpeg, .jpg, .png up to 10MB</p>
                    {formData.mapFile && (
                      <div className="mt-2 text-sm text-gray-600">
                        <p className="mt-2 font-medium">Selected file:</p>
                        <p className="text-[#213555] font-bold">{formData.mapFile.name}</p>
                        <button 
                          type="button" 
                          className="mt-2 inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                          onClick={() => setFormData({ ...formData, mapFile: null })}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#213555] mb-2">Preview Image</label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:border-[#213555] transition-colors">
                  <div className="space-y-1 text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                      <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="flex text-sm text-gray-600">
                      <label htmlFor="preview-image" className="relative cursor-pointer rounded-md font-medium text-[#213555] hover:text-[#1a2a44] focus-within:outline-none">
                        <span>Upload an image</span>
                        <input
                          id="preview-image"
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              const imageUrl = URL.createObjectURL(file);
                              setFormData(prev => ({ ...prev, imageUrl: file, previewUrl: imageUrl }));
                            }
                          }}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-gray-500">PNG, JPG, GIF up to 5MB</p>
                    {formData.previewUrl && (
                      <div className="mt-4 relative h-32">
                        <img
                          src={formData.previewUrl}
                          alt="Preview"
                          className="h-full w-auto mx-auto object-contain rounded"
                        />
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, imageUrl: null, previewUrl: null }))}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 focus:outline-none"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-end gap-4 border-t border-gray-200 pt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 border-2 border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#D8C4B6] text-[#213555] rounded-lg font-medium hover:bg-[#1a2a44] hover:text-white transition-colors"
            >
              Add Template
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
