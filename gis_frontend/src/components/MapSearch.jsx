import React, { useState } from 'react';
import { useMap } from 'react-leaflet';
import { IoSearch } from 'react-icons/io5';

const MapSearch = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const map = useMap();

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim() || isSearching) return;

    try {
      setIsSearching(true);
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}`
      );
      const data = await response.json();

      if (data && data.length > 0) {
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
