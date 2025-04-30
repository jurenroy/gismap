import React, { useState, useEffect } from "react";
import { IoCloudUpload } from "react-icons/io5";
import * as toGeoJSON from '@mapbox/togeojson';
import { useMap } from 'react-leaflet';
import JSZip from 'jszip';
import shp from 'shpjs';

const GeoUploadButton = () => {
  const map = useMap();
  const [statusMessage, setStatusMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [uploadedLayer, setUploadedLayer] = useState(null);

  /**
   * Process a zip file containing shapefile data
   * @param {File} zipFile - The uploaded zip file
   * @returns {Promise<Object>} GeoJSON data
   */
  const processShapefile = async (zipFile) => {
    try {
      // Read the zip file as an ArrayBuffer
      const zipBuffer = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(zipFile);
      });

      // Convert to GeoJSON using shp.js
      const geojson = await shp(zipBuffer);
      
      if (!geojson || !geojson.features || geojson.features.length === 0) {
        throw new Error('No valid features found in shapefile');
      }

      return geojson;
    } catch (error) {
      console.error('Error processing shapefile:', error);
      throw new Error('Failed to process shapefile. Please ensure the zip contains valid shapefile data (.shp, .dbf, .shx files).');
    }
  };

  /**
   * Calculate the perimeter of a polygon layer
   * @param {L.Polygon} layer - The polygon layer
   * @returns {number} The perimeter in meters
   */
  const calculatePerimeter = (layer) => {
    try {
      const latlngs = layer.getLatLngs()[0];
      let perimeter = 0;
      
      for (let i = 0; i < latlngs.length; i++) {
        const point1 = latlngs[i];
        const point2 = latlngs[(i + 1) % latlngs.length]; // Wrap around to first point
        perimeter += point1.distanceTo(point2);
      }
      
      return perimeter;
    } catch (error) {
      console.error("Error calculating perimeter:", error);
      return 0;
    }
  };

  // Handle the geospatial file upload event
  const handleGeoFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      setIsLoading(true);
      setIsError(false);

      // Clear any existing layers
      if (window.drawnItemsLayerGroup) {
        window.drawnItemsLayerGroup.clearLayers();
      } else {
        // Initialize if not exists
        window.drawnItemsLayerGroup = L.featureGroup().addTo(map);
      }

      // Process the file based on its type
      const fileType = file.name.split('.').pop().toLowerCase();
      localStorage.setItem("uploaded_file_type", fileType);

      let geoJsonData;

      if (fileType === 'zip') {
        // Process zip file containing shapefile
        geoJsonData = await processShapefile(file);
      } else {
        // Create a FileReader instance
        const reader = new FileReader();

        geoJsonData = await new Promise((resolve, reject) => {
          reader.onload = async (e) => {
            try {
              const fileContent = e.target.result;

              if (fileType === 'geojson' || fileType === 'json') {
                // Parse GeoJSON directly
                resolve(JSON.parse(fileContent));
              } else if (fileType === 'kml') {
                // Convert KML to GeoJSON using toGeoJSON library
                const parser = new window.DOMParser();
                const kmlDoc = parser.parseFromString(fileContent, 'text/xml');
                console.log('Parsed KML document:', kmlDoc);

                // Check if the KML is valid
                const kmlError = kmlDoc.getElementsByTagName('parsererror');
                if (kmlError.length > 0) {
                  console.error('KML parsing error:', kmlError[0].textContent);
                  throw new Error('Invalid KML file format');
                }

                // Check for Placemarks (features)
                const placemarks = kmlDoc.getElementsByTagName('Placemark');
                console.log('Found placemarks:', placemarks.length);
                if (placemarks.length === 0) {
                  throw new Error('No Placemarks found in KML file');
                }
                
                const geojson = toGeoJSON.kml(kmlDoc);
                console.log('Converted GeoJSON:', geojson);
                
                // Validate and fix the GeoJSON
                if (!geojson || !geojson.features || geojson.features.length === 0) {
                  console.error('Invalid GeoJSON:', geojson);
                  throw new Error('No valid features found in KML file');
                }

                // Log each feature for debugging
                geojson.features.forEach((feature, index) => {
                  console.log(`Feature ${index + 1}:`, {
                    type: feature.geometry?.type,
                    coordinates: feature.geometry?.coordinates,
                    properties: feature.properties
                  });
                });

                // Ensure all polygons are properly closed and coordinates are valid
                geojson.features = geojson.features.map(feature => {
                  console.log('Processing feature:', feature);
                  if (feature.geometry && feature.geometry.type === 'Polygon') {
                    feature.geometry.coordinates = feature.geometry.coordinates.map(ring => {
                      console.log('Processing ring:', ring);
                      // Ensure the ring is closed
                      if (ring.length > 0 && 
                          (ring[0][0] !== ring[ring.length - 1][0] || 
                           ring[0][1] !== ring[ring.length - 1][1])) {
                        console.log('Closing ring by adding first point:', ring[0]);
                        ring.push([ring[0][0], ring[0][1]]);
                      }
                      return ring;
                    });
                  }
                  return feature;
                });

                resolve(geojson);
              } else {
                reject(new Error('Unsupported file type. Please use ZIP (containing shapefile), KML, or GeoJSON files.'));
              }
            } catch (error) {
              reject(error);
            }
          };

          reader.onerror = () => reject(new Error('Error reading file'));

          if (fileType === 'geojson' || fileType === 'json' || fileType === 'kml') {
            reader.readAsText(file);
          }
        });
      }

      // Create a GeoJSON layer
      const geoJsonLayer = L.geoJSON(geoJsonData, {
        style: {
          color: '#E52020',
          fillColor: '#FB4141',
          fillOpacity: 0.5,
          weight: 3
        },
        onEachFeature: (feature, layer) => {
          if (layer instanceof L.Polygon) {
            const latlngs = layer.getLatLngs()[0];
            const area = L.GeometryUtil.geodesicArea(latlngs);
            const perimeter = calculatePerimeter(layer);
            
            // Store metrics in feature properties
            feature.properties.shape_area = area.toFixed(7);
            feature.properties.shape_leng = perimeter.toFixed(8);
            
            // Get center coordinates
            const center = layer.getBounds().getCenter();
            feature.properties.latitude = center.lat;
            feature.properties.longitude = center.lng;

            // Store in localStorage for submission
            localStorage.setItem("shape_area", area.toFixed(7));
            localStorage.setItem("shape_length", perimeter.toFixed(8));
            localStorage.setItem("latitude", center.lat.toFixed(6));
            localStorage.setItem("longitude", center.lng.toFixed(6));
            localStorage.setItem("geometry_type", "Polygon");
            localStorage.setItem("polygonCompleted", "true");
            localStorage.setItem("geo_file_uploaded", "true");

            // Store the actual coordinates for the polygon
            const coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
            // Ensure the polygon is closed (first and last points are the same)
            if (coordinates.length > 0 && 
                (coordinates[0][0] !== coordinates[coordinates.length - 1][0] || 
                 coordinates[0][1] !== coordinates[coordinates.length - 1][1])) {
              coordinates.push([coordinates[0][0], coordinates[0][1]]);
            }
            localStorage.setItem("coordinates", JSON.stringify(coordinates));

            // Store polygon data for submission
            const drawnPolygons = [{
              type: "Feature",
              geometry: {
                type: "Polygon",
                coordinates: [coordinates]
              },
              properties: {
                shape_area: area.toFixed(7),
                shape_length: perimeter.toFixed(8),
                latitude: center.lat.toFixed(6),
                longitude: center.lng.toFixed(6)
              }
            }];
            localStorage.setItem("drawn_polygons", JSON.stringify(drawnPolygons));

            // Store the layer in React state
            setUploadedLayer(layer);

            // Create popup content
            const popupContent = `<div class="popup-content m-2">
              <p class="mb-2"><strong class="text-[#213555]">Shape Length:</strong> <span class="font-medium text-black">${perimeter.toFixed(8)} m</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Shape Area:</strong> <span class="font-medium text-black">${area.toFixed(7)} m²</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${center.lat.toFixed(6)}</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${center.lng.toFixed(6)}</span></p>
            </div>`;
            layer.bindPopup(popupContent);
          }
        }
      });

      // Add to map and fit bounds
      window.drawnItemsLayerGroup.addLayer(geoJsonLayer);
      const bounds = geoJsonLayer.getBounds();
      map.fitBounds(bounds);

      // Count the number of polygons
      let polygonCount = 0;
      geoJsonLayer.eachLayer(() => {
        polygonCount++;
      });

      // setStatusMessage(
      //   <div className={`p-2 rounded-lg text-sm bg-green-100 text-green-800`}>
      //     {`${polygonCount} polygon(s) drawn`}
      //   </div>
      // );
      setIsLoading(false);
      setIsSuccess(true);

      // Clear success message after 2 seconds
      setTimeout(() => {
        setStatusMessage("");
        setIsSuccess(false);
      }, 2000);

    } catch (error) {
      console.error("Error processing file:", error);
      setIsError(true);
      setStatusMessage(
        <div className="p-4 rounded-lg text-sm bg-red-100 text-red-800 w-[30%] overflow-wrap break-word word-wrap">
          {`Error: ${error.message}`}
        </div>
      );

      // Clear error message after 2 seconds
      setTimeout(() => {
        setStatusMessage("");
        setIsError(false);
      }, 2000);
    } finally {
      setIsLoading(false);
      // Reset the file input
      event.target.value = '';
    }
  };

  // Add the layer to window.drawnItemsLayerGroup when it changes
  useEffect(() => {
    if (uploadedLayer && window.drawnItemsLayerGroup) {
      window.drawnItemsLayerGroup.addLayer(uploadedLayer);
    }
  }, [uploadedLayer]);

  return (
    <div className="absolute bottom-20 left-5 z-[1000]">
      <input
        type="file"
        accept=".zip,.kml,.geojson,.json"
        onChange={handleGeoFileUpload}
        className="hidden"
        id="geo-upload"
      />
      <div className="relative group">
        {/* Success/Error Message */}
        {statusMessage && (
          <div className="mb-4 rounded-lg text-sm w-full overflow-wrap break-word">
            {statusMessage}
          </div>
        )}

        <div className="flex items-center">
          <label
            htmlFor="geo-upload"
            className={`flex items-center gap-2 bg-white text-[#213555] px-4 py-2 rounded-lg shadow-md cursor-pointer hover:bg-gray-50 transition-colors ${
              isLoading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-[#213555]"></div>
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <IoCloudUpload className="text-xl" />
                <span>Upload Geo File</span>
              </>
            )}
          </label>
        </div>

        {/* Tooltip */}
        <div className="absolute bottom-full left-3/4 transform -translate-x-1/2 mb-2 mx-6 hidden group-hover:block bg-black text-white text-xs px-2 py-1 rounded-md whitespace-nowrap">
          <p>
            <strong>Tip:</strong> For shapefiles, select <strong>all</strong>{" "}
            companion files:
          </p>
          <ul className="list-disc pl-4">
            <li>
              <strong>.shp</strong> - Main shapefile (required)
            </li>
            <li>
              <strong>.shx</strong> - Shape index file (required)
            </li>
            <li>
              <strong>.dbf</strong> - Attribute database (required)
            </li>
            <li>
              <strong>.prj</strong> - Projection file (recommended)
            </li>
          </ul>
          <p className="mt-1">
            Or upload them as a single .zip file.
          </p>
        </div>
      </div>
    </div>
  );
};

export default GeoUploadButton;
