import React, { createContext, useState, useContext, useEffect } from 'react';
import { getMapTemplates } from '../services/mapTemplateService';
import { BASE_URL } from '../constants';

const MapTemplateContext = createContext();

export function MapTemplateProvider({ children }) {
  const [templates, setTemplates] = useState([]);

  // TODO: Replace with actual API calls
  const addTemplate = (newTemplate) => {
    setTemplates([...templates, { ...newTemplate, id: Date.now(), isPurchased: false }]);
  };

  const updateTemplate = (id, updatedTemplate) => {
    setTemplates(templates.map(template => 
      template.id === id ? { ...template, ...updatedTemplate } : template
    ));
  };

  const deleteTemplate = (id) => {
    setTemplates(templates.filter(template => template.id !== id));
  };

  const markAsPurchased = (id) => {
    updateTemplate(id, { isPurchased: true });
  };

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const data = await getMapTemplates(true); // true for public/guest access
        console.log('Raw API response:', JSON.stringify(data, null, 2));
        setTemplates(data.map(template => {
          console.log('Template data:', {
            id: template.id,
            title: template.title,
            preview_image: template.preview_image,
            map_file: template.map_file
          });
          return {
            ...template,
            isPurchased: false // Initialize as not purchased for guest view
          };
        }));
      } catch (error) {
        console.error('Error fetching templates:', error);
      }
    };

    fetchTemplates();
  }, []);

  const value = {
    templates,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    markAsPurchased
  };

  return (
    <MapTemplateContext.Provider value={value}>
      {children}
    </MapTemplateContext.Provider>
  );
}

export function useMapTemplates() {
  const context = useContext(MapTemplateContext);
  if (!context) {
    throw new Error('useMapTemplates must be used within a MapTemplateProvider');
  }
  return context;
}
