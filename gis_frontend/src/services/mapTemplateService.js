import axios from 'axios';
import { API_URL, ACCESS_TOKEN } from '../constants';

const getMapTemplates = async (isPublic = false) => {
  try {
    const headers = {};
    if (!isPublic) {
      const token = localStorage.getItem(ACCESS_TOKEN);
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await axios.get(`${API_URL}/map-templates/`, { headers });
    return response.data;
  } catch (error) {
    console.error('Error fetching map templates:', error);
    throw error;
  }
};

const getMapTemplateDetails = async (id) => {
  try {
    const token = localStorage.getItem(ACCESS_TOKEN);
    const response = await axios.get(`${API_URL}/map-templates/${id}/`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching map template details:', error);
    throw error;
  }
};

const createMapTemplate = async (formData) => {
  try {
    const data = new FormData();
    data.append('title', formData.title);
    data.append('description', formData.description);
    data.append('price', formData.price);
    data.append('map_file', formData.mapFile);
    if (formData.imageUrl) {
      data.append('preview_image', formData.imageUrl);
    }

    const token = localStorage.getItem(ACCESS_TOKEN);
    const response = await axios.post(`${API_URL}/map-templates/`, data, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'Authorization': `Bearer ${token}`
      },
    });
    return response.data;
  } catch (error) {
    console.error('Error creating map template:', error);
    throw error;
  }
};

const updateMapTemplate = async (id, formData) => {
  try {
    const token = localStorage.getItem(ACCESS_TOKEN);
    const response = await axios.patch(`${API_URL}/map-templates/${id}/`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'Authorization': `Bearer ${token}`
      },
    });
    return response.data;
  } catch (error) {
    console.error('Error updating map template:', error);
    throw error;
  }
};

const deleteMapTemplate = async (id) => {
  try {
    const token = localStorage.getItem(ACCESS_TOKEN);
    await axios.delete(`${API_URL}/map-templates/${id}/`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
  } catch (error) {
    console.error('Error deleting map template:', error);
    throw error;
  }
};

export { getMapTemplates, getMapTemplateDetails, createMapTemplate, updateMapTemplate, deleteMapTemplate };
