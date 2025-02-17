/**
 * DrawingContext
 * 
 * Provides a React Context for managing drawing state across the application.
 * This context manages:
 * - Current drawing mode (point, line, polygon, rectangle, circle, or null)
 * - Drawn items state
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
export const useDrawing = () => {
  const context = useContext(DrawingContext);
  if (!context) {
    throw new Error('useDrawing must be used within a DrawingProvider');
  }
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
export const DrawingProvider = ({ children }) => {
  // State for current drawing mode (null when no tool is selected)
  const [drawingMode, setDrawingMode] = useState(null);
  
  // State for storing drawn items
  const [drawnItems, setDrawnItems] = useState([]);

  // Context value object
  const value = {
    drawingMode,
    setDrawingMode,
    drawnItems,
    setDrawnItems
  };

  return (
    <DrawingContext.Provider value={value}>
      {children}
    </DrawingContext.Provider>
  );
};

export default DrawingContext;
