import React, { useState, useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { IoSearch } from 'react-icons/io5';
import { MdMyLocation } from 'react-icons/md';

// MapSearch Component
// Provides a search bar for finding locations on the map.
const MapSearch = () => {
  // State to track the current search query
  const [searchQuery, setSearchQuery] = useState('');
  // State to track the suggestions
  const [suggestions, setSuggestions] = useState([]);
  // State to track the loading state of the search
  const [isSearching, setIsSearching] = useState(false);
  // State to track whether to show suggestions
  const [showSuggestions, setShowSuggestions] = useState(false);
  // Get the map instance from react-leaflet
  const map = useMap();

  // Debounce function to limit API calls
  const debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  };

  // Fetch suggestions from Nominatim API
  const fetchSuggestions = async (query) => {
    if (!query.trim()) {
      setSuggestions([]);
      return;
    }

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          query
        )}&limit=5`
      );
      const data = await response.json();
      setSuggestions(data);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
    }
  };

  // Debounced version of fetchSuggestions
  const debouncedFetchSuggestions = debounce(fetchSuggestions, 300);

  useEffect(() => {
    debouncedFetchSuggestions(searchQuery);
  }, [searchQuery]);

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
        setShowSuggestions(false);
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

  const handleSuggestionClick = (suggestion) => {
    setSearchQuery(suggestion.display_name);
    map.setView([suggestion.lat, suggestion.lon], 13);
    setShowSuggestions(false);
  };

  const handleGeolocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          map.setView([latitude, longitude], 13);
        },
        (error) => {
          console.error('Geolocation error:', error);
          alert('Error getting your location. Please make sure location services are enabled.');
        }
      );
    } else {
      alert('Geolocation is not supported by your browser');
    }
  };

  return (
    <div className="map-search-container">
      <form onSubmit={handleSearch} className="map-search-form">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowSuggestions(true);
          }}
          onFocus={() => setShowSuggestions(true)}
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
        <button
          type="button"
          onClick={handleGeolocation}
          className="map-geolocation-button ml-2 p-2 bg-white rounded-full shadow-md hover:bg-gray-100"
          title="Use my location"
        >
          <MdMyLocation className="text-gray-700" />
        </button>
      </form>

      {showSuggestions && suggestions.length > 0 && (
        <div className="suggestions-container absolute w-full bg-white mt-1 rounded-md shadow-lg z-[1000] max-h-60 overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className="suggestion-item p-2 hover:bg-gray-100 cursor-pointer"
              onClick={() => handleSuggestionClick(suggestion)}
            >
              {suggestion.display_name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MapSearch;
