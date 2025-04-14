import React, { createContext, useState, useContext, useEffect } from 'react';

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

  // TODO: Add API integration
  useEffect(() => {
    // Fetch templates from API
    // For now using sample data
    const sampleTemplates = [
      {
        id: 1,
        title: "Basic Geological Map",
        description: "Perfect for basic geological surveys and mineral exploration",
        price: "99",
        imageUrl: "https://via.placeholder.com/300x200",
        isPurchased: false
      }
    ];
    setTemplates(sampleTemplates);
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
