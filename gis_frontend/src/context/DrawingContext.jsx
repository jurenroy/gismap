/**
 * DrawingContext
 * 
 * Provides a React Context for managing drawing state across the application.
 * This context manages:
 * - Current drawing mode (point, line, polygon, rectangle, circle, or null)
 * - Drawn items state
 * - Map reference
 * - Editable layers
 * 
 * Used by:
 * - DrawingTools: For handling drawing operations
 * - HamburgerMenu: For tool selection
 * - Other components that need to interact with drawing state
 */

import React, { createContext, useContext, useState } from 'react';

// Create the context
const DrawingContext = createContext();

/**
 * Custom hook to use the drawing context
 * @returns {Object} Drawing context value
 * @throws {Error} If used outside of DrawingProvider
 */
// Custom hook to use the drawing context
export const useDrawing = () => {
  // Get the context value from the DrawingContext
  const context = useContext(DrawingContext);
  
  // Check if the context is available
  if (!context) {
    // Throw an error if the context is not available
    throw new Error('useDrawing must be used within a DrawingProvider');
  }
  
  // Return the context value
  return context;
};

/**
 * DrawingProvider Component
 * Wraps the application with drawing context
 * 
 * @param {Object} props - Component props
 * @param {React.ReactNode} props.children - Child components
 * @returns {JSX.Element} Provider component
 */
// DrawingProvider Component
// Wraps the application with drawing context
export const DrawingProvider = ({ children }) => {
  // State for current drawing mode (null when no tool is selected)
  const [drawingMode, setDrawingMode] = useState(null);
  
  // State for storing drawn items
  const [drawnItems, setDrawnItems] = useState([]);
  
  // State for map reference
  const [map, setMap] = useState(null);
  
  // State for editable layers
  const [editableLayers, setEditableLayers] = useState(null);
  
  // Context value object
  const value = {
    // Current drawing mode
    drawingMode,
    // Function to set the drawing mode
    setDrawingMode,
    // Drawn items
    drawnItems,
    // Function to set the drawn items
    setDrawnItems,
    // Map reference
    map,
    // Function to set the map reference
    setMap,
    // Editable layers
    editableLayers,
    // Function to set the editable layers
    setEditableLayers
  };

  // Return the DrawingContext Provider with the context value
  return (
    <DrawingContext.Provider value={value}>
      {children}
    </DrawingContext.Provider>
  );
};

// Export the DrawingContext as the default export
export default DrawingContext;
