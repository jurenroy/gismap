import React, { useState, useRef, useEffect } from "react";
import { toast } from "react-toastify";
import { FaTimes, FaUpload, FaImage, FaFile, FaSpinner } from "react-icons/fa";
import { BASE_URL } from "../../../constants";

export default function EditTemplateModal({ isOpen, onClose, template, onUpdate }) {
  const [formData, setFormData] = useState({
    title: template?.title || "",
    description: template?.description || "",
    price: template?.price || "",
    mapFile: null,
    previewImage: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(template?.preview_image || null);
  const [fileName, setFileName] = useState("");
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);

  // Reset form state when template changes
  useEffect(() => {
    if (template) {
      setFormData({
        title: template.title || "",
        description: template.description || "",
        price: template.price || "",
        mapFile: null,
        previewImage: null,
      });
      setImagePreview(template.preview_image || null);
      setFileName("");
    }
  }, [template]);

  const handleInputChange = (e) => {
    const { name, value, files } = e.target;
    if (files) {
      setFormData({
        ...formData,
        [name]: files[0],
      });
      
      if (name === 'previewImage' && files[0]) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setImagePreview(reader.result);
        };
        reader.readAsDataURL(files[0]);
      }
      if (name === 'mapFile' && files[0]) {
        setFileName(files[0].name);
      }
    } else {
      setFormData({
        ...formData,
        [name]: value,
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      // Create form data for file upload
      const data = new FormData();
      data.append("title", formData.title);
      data.append("description", formData.description);
      data.append("price", formData.price);
      if (formData.mapFile) {
        data.append("map_file", formData.mapFile);
      }
      if (formData.previewImage) {
        data.append("preview_image", formData.previewImage);
      }

      // Call the onUpdate function with the form data
      await onUpdate(template.id, data);
      onClose();
      toast.success("Template updated successfully!");
    } catch (error) {
      console.error("Error updating template:", error);
      toast.error("Failed to update template");
    } finally {
      setIsLoading(false);
    }
  };

  const triggerFileInput = (inputRef) => {
    inputRef.current.click();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-xl w-full max-w-2xl p-8 relative">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <FaTimes size={24} />
        </button>
        
        <h2 className="text-3xl font-bold text-[#213555] mb-6">Edit Template</h2>
        
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-6 md:pr-6 md:border-r border-gray-200">
            <div>
              <label className="block text-sm font-semibold text-[#213555] mb-2">
                Title
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#213555] focus:border-transparent transition-all"
                required
                placeholder="Enter template title"
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-[#213555] mb-2">
                Description
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#213555] focus:border-transparent transition-all"
                rows="4"
                required
                placeholder="Enter template description"
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-[#213555] mb-2">
                Price (₱)
              </label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#213555] focus:border-transparent transition-all"
                required
                min="0"
                step="0.01"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-[#213555] mb-4">
                Preview Image
              </label>
              <div 
                className="relative border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-[#213555] transition-colors"
                onClick={() => triggerFileInput(imageInputRef)}
              >
                {imagePreview ? (
                  <div className="relative group">
                    <img
                      src={imagePreview.includes('http') ? imagePreview : 
                           imagePreview.includes('base64') ? imagePreview :
                           `${BASE_URL}/${imagePreview}`}
                      alt="Preview"
                      className="w-full h-48 object-cover rounded-lg"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                      <FaImage className="text-white text-3xl" />
                    </div>
                  </div>
                ) : (
                  <div className="h-48 flex flex-col items-center justify-center text-gray-400">
                    <FaImage className="text-3xl mb-2" />
                    <p className="text-sm">Click to upload preview image</p>
                  </div>
                )}
                <input
                  type="file"
                  name="previewImage"
                  ref={imageInputRef}
                  onChange={handleInputChange}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#213555] mb-4">
                Map File
              </label>
              <div 
                className="relative border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-[#213555] transition-colors"
                onClick={() => triggerFileInput(fileInputRef)}
              >
                <div className="h-20 flex flex-col items-center justify-center text-gray-400">
                  {fileName ? (
                    <>
                      <FaFile className="text-2xl mb-2 text-[#213555]" />
                      <p className="text-sm text-[#213555] font-medium">{fileName}</p>
                    </>
                  ) : (
                    <>
                      <FaUpload className="text-2xl mb-2" />
                      <p className="text-sm">Click to upload map file</p>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  name="mapFile"
                  ref={fileInputRef}
                  onChange={handleInputChange}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          <div className="col-span-1 md:col-span-2 flex justify-end gap-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              disabled={isLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-3 text-sm font-medium text-white bg-[#213555] rounded-lg hover:bg-[#1a2a44] transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isLoading ? (
                <>
                  <FaSpinner className="animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
