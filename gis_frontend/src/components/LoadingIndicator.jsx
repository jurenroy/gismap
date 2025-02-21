// LoadingIndicator Component
// Displays a spinning loader to indicate loading state.
const LoadingIndicator = () => {
  // Render a div with styling for a spinning loader
  return (
    <div className="w-10 h-10 border-4 border-t-transparent border-[#213555] rounded-full animate-spin mx-auto mb-4"></div>
  );
};

export default LoadingIndicator;
