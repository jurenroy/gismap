import React, { useState } from 'react';
import { useMap } from 'react-leaflet';
import { IoSearch } from 'react-icons/io5';

// MapSearch Component
// Provides a search bar for finding locations on the map.
const MapSearch = () => {
  // State to track the current search query
  const [searchQuery, setSearchQuery] = useState('');
  // State to track the loading state of the search
  const [isSearching, setIsSearching] = useState(false);
  // Get the map instance from react-leaflet
  const map = useMap();

  // Handle the search form submission
  const handleSearch = async (e) => {
    e.preventDefault();
    // Prevent search if query is empty or already searching
    if (!searchQuery.trim() || isSearching) return;

    try {
      setIsSearching(true);
      // Fetch location data from the API
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}`
      );
      const data = await response.json();

      if (data && data.length > 0) {
        // Set the map view to the first result
        const { lat, lon } = data[0];
        map.setView([lat, lon], 13);
      } else {
        alert('Location not found');
      }
    } catch (error) {
      console.error('Search error:', error);
      alert('Error searching for location');
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="map-search-container">
      <form onSubmit={handleSearch} className="map-search-form">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search location..."
          className="map-search-input"
        />
        <button 
          type="submit" 
          className="map-search-button"
          disabled={isSearching}
        >
          <IoSearch />
        </button>
      </form>
    </div>
  );
};

export default MapSearch;
