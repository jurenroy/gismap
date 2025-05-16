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

      // Use a simpler approach - let shpjs handle the zip directly
      console.log('Processing shapefile zip directly');
      try {
        // This should work for most standard shapefiles
        const result = await shp(zipBuffer);
        console.log('Shapefile processing result:', result);
        
        // Convert the result to a standard GeoJSON FeatureCollection
        let geojson;
        
        if (result.type === 'FeatureCollection') {
          // Already a FeatureCollection
          geojson = result;
        } else if (typeof result === 'object' && !Array.isArray(result)) {
          // Object with layer names as keys (common when processing shapefiles)
          // Find all valid layers and combine them
          const combinedFeatures = [];
          
          for (const layerName in result) {
            const layer = result[layerName];
            console.log(`Examining layer: ${layerName}`, layer);
            
            if (layer && layer.type === 'FeatureCollection' && Array.isArray(layer.features)) {
              console.log(`Found layer: ${layerName} with ${layer.features.length} features`);
              
              // Check for geometry types in this layer
              const geomTypes = {};
              layer.features.forEach(f => {
                if (f.geometry && f.geometry.type) {
                  geomTypes[f.geometry.type] = (geomTypes[f.geometry.type] || 0) + 1;
                }
              });
              console.log(`Layer ${layerName} geometry types:`, geomTypes);
              
              // Add all features from this layer
              combinedFeatures.push(...layer.features);
            }
          }
          
          if (combinedFeatures.length === 0) {
            throw new Error('No valid layers found in shapefile');
          }
          
          // Create a combined GeoJSON FeatureCollection
          geojson = {
            type: 'FeatureCollection',
            features: combinedFeatures
          };
          
          console.log(`Combined ${combinedFeatures.length} features from all layers`);
        } else {
          throw new Error('Unrecognized shapefile format');
        }
        
        // Validate the GeoJSON
        if (!geojson || !geojson.type || geojson.type !== 'FeatureCollection') {
          throw new Error('Invalid GeoJSON structure');
        }
        
        if (!geojson.features || !Array.isArray(geojson.features) || geojson.features.length === 0) {
          throw new Error('No features found in shapefile');
        }
        
        // Look for point features and ensure they exist
        const pointFeatures = geojson.features.filter(f => 
          f.geometry && f.geometry.type === 'Point');
        console.log(`Found ${pointFeatures.length} point features in shapefile`);
        
        // If we have point features, make sure they're properly formatted
        if (pointFeatures.length > 0) {
          pointFeatures.forEach(point => {
            console.log('Point feature:', point);
            // Ensure coordinates are in the right format
            if (point.geometry.coordinates && point.geometry.coordinates.length >= 2) {
              console.log('Point coordinates:', point.geometry.coordinates);
            }
          });
        }
        
        // If we have point.shp but no point features, try to find them
        if (pointFeatures.length === 0) {
          // We might need to look for other files in the zip that contain points
          console.log('No point features found in main shapefile, checking for point.shp...');
          
          // Load the zip file to examine contents
          const zip = await JSZip.loadAsync(zipBuffer);
          const fileNames = Object.keys(zip.files);
          
          // Look for point.shp specifically
          const pointShpFile = fileNames.find(name => 
            name.toLowerCase().includes('point') && 
            name.toLowerCase().endsWith('.shp') && 
            !zip.files[name].dir);
          
          if (pointShpFile) {
            console.log('Found point shapefile:', pointShpFile);
            // Process this file separately
            // ... (additional processing if needed)
          }
        }
        
        console.log(`Successfully processed shapefile with ${geojson.features.length} features`);
        return geojson;
        
      } catch (error) {
        console.error('Error processing shapefile:', error);
        
        // Try an alternative approach - manually extract and process the shapefile
        console.log('Trying alternative approach with manual extraction...');
        
        // Load the zip file to examine contents
        const zip = await JSZip.loadAsync(zipBuffer);
        const fileNames = Object.keys(zip.files);
        console.log('Files in zip:', fileNames);
        
        // Find all .shp files
        const shpFiles = fileNames.filter(name => 
          name.toLowerCase().endsWith('.shp') && !zip.files[name].dir);
        
        if (shpFiles.length === 0) {
          throw new Error('No .shp file found in the zip archive');
        }
        
        console.log('Found .shp files:', shpFiles);
        
        // Process each .shp file separately to ensure we get all geometry types
        const allFeatures = [];
        
        for (const shpFile of shpFiles) {
          console.log(`Processing shapefile: ${shpFile}`);
          
          // Get the base name without extension
          const baseName = shpFile.substring(0, shpFile.lastIndexOf('.'));
          const baseDir = shpFile.includes('/') ? shpFile.substring(0, shpFile.lastIndexOf('/') + 1) : '';
          
          // Create a new zip with just the required files for this shapefile
          const newZip = new JSZip();
          
          // Find and add companion files (.dbf, .shx, .prj, etc.)
          const extensions = ['.shp', '.dbf', '.shx', '.prj', '.cpg'];
          const foundFiles = [];
          
          for (const ext of extensions) {
            // Try exact match first
            const exactFile = baseName + ext;
            if (fileNames.includes(exactFile)) {
              const content = await zip.files[exactFile].async('arraybuffer');
              const simpleName = exactFile.split('/').pop(); // Remove any directory path
              newZip.file(simpleName, content);
              foundFiles.push(simpleName);
              continue;
            }
          }
          
          console.log(`Added ${foundFiles.length} files to new zip for ${shpFile}`);
          
          if (!foundFiles.some(f => f.toLowerCase().endsWith('.shp'))) {
            console.warn(`Could not extract .shp file for ${shpFile}, skipping`);
            continue;
          }
          
          if (!foundFiles.some(f => f.toLowerCase().endsWith('.dbf'))) {
            console.warn(`Could not extract .dbf file for ${shpFile}, skipping`);
            continue;
          }
          
          // Generate the new zip as an array buffer
          const newZipBuffer = await newZip.generateAsync({type: 'arraybuffer'});
          
          // Try to process this shapefile
          try {
            const result = await shp(newZipBuffer);
            console.log(`Processed ${shpFile}:`, result);
            
            // Extract features from this result
            let features = [];
            
            if (result.type === 'FeatureCollection' && Array.isArray(result.features)) {
              features = result.features;
            } else if (typeof result === 'object' && !Array.isArray(result)) {
              // Extract features from all layers
              for (const layerName in result) {
                const layer = result[layerName];
                if (layer && layer.type === 'FeatureCollection' && Array.isArray(layer.features)) {
                  features.push(...layer.features);
                }
              }
            }
            
            console.log(`Extracted ${features.length} features from ${shpFile}`);
            allFeatures.push(...features);
            
          } catch (err) {
            console.warn(`Error processing ${shpFile}:`, err);
            // Continue with other files
          }
        }
        
        if (allFeatures.length === 0) {
          throw new Error('Could not extract any features from the shapefiles');
        }
        
        // Create a combined GeoJSON FeatureCollection
        const geojson = {
          type: 'FeatureCollection',
          features: allFeatures
        };
        
        console.log(`Successfully processed ${allFeatures.length} features from all shapefiles`);
        return geojson;
      }
    } catch (error) {
      console.error('Final shapefile processing error:', error);
      throw new Error(`Failed to process shapefile: ${error.message}. Please ensure the zip contains valid shapefile data (.shp, .dbf, .shx files).`);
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
    try {
      setIsLoading(true);
      setIsError(false);
      setIsSuccess(false);

      const file = event.target.files[0];
      if (!file) {
        throw new Error('No file selected');
      }

      // Process the file based on its type
      const fileType = file.name.split('.').pop().toLowerCase();
      localStorage.setItem("uploaded_file_type", fileType);
      
      // Debug: Log the file type
      console.log('Processing file type:', fileType);
      
      // Save existing drawn items before clearing
      const existingDrawnItems = [];
      if (window.drawnItemsLayerGroup) {
        window.drawnItemsLayerGroup.eachLayer(layer => {
          // Check if this is a manually drawn shape
          if (layer._drawnByUser || layer._leaflet_id < 100) {
            console.log('Preserving manually drawn shape:', layer);
            existingDrawnItems.push(layer);
          }
        });
      }
      console.log(`Preserved ${existingDrawnItems.length} manually drawn items`);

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
              } else if (fileType === 'kml' || fileType === 'gpx') {
                // Convert KML or GPX to GeoJSON using toGeoJSON library
                const parser = new window.DOMParser();
                const xmlDoc = parser.parseFromString(fileContent, 'text/xml');

                // Check if the XML is valid
                const xmlError = xmlDoc.getElementsByTagName('parsererror');
                if (xmlError.length > 0) {
                  throw new Error(`Invalid ${fileType.toUpperCase()} file format`);
                }

                let geojson;
                
                if (fileType === 'kml') {
                  // Check for Placemarks (features) in KML
                  const placemarks = xmlDoc.getElementsByTagName('Placemark');
                  if (placemarks.length === 0) {
                    throw new Error('No Placemarks found in KML file');
                  }
                  
                  geojson = toGeoJSON.kml(xmlDoc);
                } else { // GPX
                  // Check for tracks, routes or waypoints in GPX
                  const tracks = xmlDoc.getElementsByTagName('trk');
                  const routes = xmlDoc.getElementsByTagName('rte');
                  const waypoints = xmlDoc.getElementsByTagName('wpt');
                  
                  if (tracks.length === 0 && routes.length === 0 && waypoints.length === 0) {
                    throw new Error('No tracks, routes or waypoints found in GPX file');
                  }
                  
                  geojson = toGeoJSON.gpx(xmlDoc);
                }
                
                // Validate and fix the GeoJSON
                if (!geojson || !geojson.features || geojson.features.length === 0) {
                  throw new Error(`No valid features found in ${fileType.toUpperCase()} file`);
                }

                // Ensure all polygons are properly closed and coordinates are valid
                geojson.features = geojson.features.map(feature => {
                  if (feature.geometry && feature.geometry.type === 'Polygon') {
                    feature.geometry.coordinates = feature.geometry.coordinates.map(ring => {
                      // Ensure the ring is closed
                      if (ring.length > 0 && 
                          (ring[0][0] !== ring[ring.length - 1][0] || 
                           ring[0][1] !== ring[ring.length - 1][1])) {
                        ring.push([ring[0][0], ring[0][1]]);
                      }
                      return ring;
                    });
                  }
                  return feature;
                });

                resolve(geojson);
              } else {
                reject(new Error('Unsupported file type. Please use ZIP (containing shapefile), KML, GPX, or GeoJSON files.'));
              }
            } catch (error) {
              reject(error);
            }
          };

          reader.onerror = () => reject(new Error('Error reading file'));

          if (fileType === 'geojson' || fileType === 'json' || fileType === 'kml' || fileType === 'gpx') {
            reader.readAsText(file);
          }
        });
      }

      // Clear any existing uploaded layers but preserve manually drawn shapes
      const drawnPolygons = [];
      
      // First, clear only the layers that were added by file uploads
      if (window.drawnItemsLayerGroup) {
        const layersToRemove = [];
        window.drawnItemsLayerGroup.eachLayer(layer => {
          // If it's not a manually drawn shape, mark for removal
          if (!layer._drawnByUser && layer._leaflet_id >= 100) {
            layersToRemove.push(layer);
          }
        });
        
        // Remove the marked layers
        layersToRemove.forEach(layer => {
          window.drawnItemsLayerGroup.removeLayer(layer);
        });
        
        console.log(`Removed ${layersToRemove.length} previously uploaded layers`);
      } else {
        // Initialize if not exists
        window.drawnItemsLayerGroup = L.featureGroup().addTo(map);
      }
      
      // Debug: Log the GeoJSON data structure
      console.log('GeoJSON data to process:', JSON.stringify(geoJsonData).substring(0, 500) + '...');
      
      // Pre-process the GeoJSON data to ensure all features are properly handled
      if (geoJsonData && geoJsonData.features) {
        console.log(`Pre-processing ${geoJsonData.features.length} features`);
        
        // Count geometry types for debugging
        const geomTypes = {};
        geoJsonData.features.forEach(feature => {
          if (feature.geometry && feature.geometry.type) {
            geomTypes[feature.geometry.type] = (geomTypes[feature.geometry.type] || 0) + 1;
          }
        });
        console.log('Geometry types in GeoJSON:', geomTypes);
        
        // Directly process point features first
        geoJsonData.features.forEach(feature => {
          if (feature.geometry && feature.geometry.type === 'Point') {
            const coords = feature.geometry.coordinates;
            console.log('Processing point feature directly:', coords);
            
            if (coords && coords.length >= 2) {
              // Create a marker manually
              const latlng = L.latLng(coords[1], coords[0]);
              
              const marker = L.marker(latlng, {
                icon: L.icon({
                  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
                  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                  iconSize: [25, 41],
                  iconAnchor: [12, 41],
                  popupAnchor: [1, -34],
                  shadowSize: [41, 41],
                }),
              });
              
              // Add to drawnPolygons array
              drawnPolygons.push({
                type: "Feature",
                geometry: {
                  type: "Point",
                  coordinates: [coords[0], coords[1]]
                },
                properties: {
                  latitude: coords[1].toFixed(6),
                  longitude: coords[0].toFixed(6)
                }
              });
              
              // Create popup content
              const popupContent = `<div class="popup-content m-2">
                <p class="mb-2"><strong class="text-[#213555]">Point Location:</strong></p>
                <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${coords[1].toFixed(6)}</span></p>
                <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${coords[0].toFixed(6)}</span></p>
              </div>`;
              marker.bindPopup(popupContent);
              
              // Add to the layer group
              window.drawnItemsLayerGroup.addLayer(marker);
            }
          }
          // Directly process line features
          else if (feature.geometry && (feature.geometry.type === 'LineString' || feature.geometry.type === 'MultiLineString')) {
            console.log('Processing line feature directly:', feature.geometry.type);
            
            let coordinates = [];
            if (feature.geometry.type === 'LineString') {
              coordinates = feature.geometry.coordinates;
            } else if (feature.geometry.type === 'MultiLineString' && feature.geometry.coordinates.length > 0) {
              // Just use the first line from the MultiLineString for simplicity
              coordinates = feature.geometry.coordinates[0];
            }
            
            if (coordinates && coordinates.length >= 2) {
              // Create a polyline manually
              const latlngs = coordinates.map(coord => L.latLng(coord[1], coord[0]));
              
              const polyline = L.polyline(latlngs, {
                color: '#E52020',
                weight: 4,
                opacity: 0.8
              });
              
              // Calculate length
              const length = L.GeometryUtil.length(latlngs);
              const lengthInKm = (length / 1000).toFixed(2);
              
              // Get start and end points
              const start = latlngs[0];
              const end = latlngs[latlngs.length - 1];
              
              // Add to drawnPolygons array
              drawnPolygons.push({
                type: "Feature",
                geometry: {
                  type: "LineString",
                  coordinates: coordinates
                },
                properties: {
                  shape_length: length.toFixed(8),
                  start_latitude: start.lat.toFixed(6),
                  start_longitude: start.lng.toFixed(6),
                  end_latitude: end.lat.toFixed(6),
                  end_longitude: end.lng.toFixed(6),
                  latitude: start.lat.toFixed(6),
                  longitude: start.lng.toFixed(6)
                }
              });
              
              // Create popup content
              const popupContent = `<div class="popup-content m-2">
                <p class="mb-2"><strong class="text-[#213555]">Line Length:</strong> <span class="font-medium text-black">${lengthInKm} km</span></p>
                <p class="mb-2"><strong class="text-[#213555]">Start:</strong> <span class="font-medium text-black">${start.lat.toFixed(6)}, ${start.lng.toFixed(6)}</span></p>
                <p class="mb-2"><strong class="text-[#213555]">End:</strong> <span class="font-medium text-black">${end.lat.toFixed(6)}, ${end.lng.toFixed(6)}</span></p>
              </div>`;
              polyline.bindPopup(popupContent);
              
              // Add to the layer group
              window.drawnItemsLayerGroup.addLayer(polyline);
            }
          }
          // Directly process polygon features
          else if (feature.geometry && (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon')) {
            console.log('Processing polygon feature directly:', feature.geometry.type);
            
            let coordinates = [];
            if (feature.geometry.type === 'Polygon' && feature.geometry.coordinates.length > 0) {
              coordinates = feature.geometry.coordinates[0]; // First ring of the polygon
            } else if (feature.geometry.type === 'MultiPolygon' && 
                       feature.geometry.coordinates.length > 0 && 
                       feature.geometry.coordinates[0].length > 0) {
              // Just use the first polygon from the MultiPolygon for simplicity
              coordinates = feature.geometry.coordinates[0][0];
            }
            
            if (coordinates && coordinates.length >= 3) { // Polygon needs at least 3 points
              // Create a polygon manually
              const latlngs = coordinates.map(coord => L.latLng(coord[1], coord[0]));
              
              const polygon = L.polygon(latlngs, {
                color: '#E52020',
                fillColor: '#FB4141',
                fillOpacity: 0.5,
                weight: 3
              });
              
              // Calculate area and perimeter
              const area = L.GeometryUtil.geodesicArea(latlngs);
              const areaInHectares = (area / 10000).toFixed(2);
              let perimeter = 0;
              for (let i = 0; i < latlngs.length; i++) {
                const point1 = latlngs[i];
                const point2 = latlngs[(i + 1) % latlngs.length]; // Wrap around to first point
                perimeter += point1.distanceTo(point2);
              }
              
              // Get center coordinates
              const bounds = polygon.getBounds();
              const center = bounds.getCenter();
              
              // Add to drawnPolygons array
              drawnPolygons.push({
                type: "Feature",
                geometry: {
                  type: "Polygon",
                  coordinates: [coordinates] // Wrap in array for proper GeoJSON format
                },
                properties: {
                  shape_area: area.toFixed(7),
                  shape_length: perimeter.toFixed(8),
                  latitude: center.lat.toFixed(6),
                  longitude: center.lng.toFixed(6)
                }
              });
              
              // Create popup content
              const popupContent = `<div class="popup-content m-2">
                <p class="mb-2"><strong class="text-[#213555]">Area:</strong> <span class="font-medium text-black">${areaInHectares} hectares</span></p>
                <p class="mb-2"><strong class="text-[#213555]">Perimeter:</strong> <span class="font-medium text-black">${(perimeter/1000).toFixed(2)} km</span></p>
                <p class="mb-2"><strong class="text-[#213555]">Center:</strong></p>
                <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${center.lat.toFixed(6)}</span></p>
                <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${center.lng.toFixed(6)}</span></p>
              </div>`;
              polygon.bindPopup(popupContent);
              
              // Add to the layer group
              window.drawnItemsLayerGroup.addLayer(polygon);
            }
          }
        });
      }

      // Log the geometry types in the GeoJSON data
      const geometryTypes = {};
      if (geoJsonData && geoJsonData.features) {
        geoJsonData.features.forEach(feature => {
          if (feature.geometry && feature.geometry.type) {
            geometryTypes[feature.geometry.type] = (geometryTypes[feature.geometry.type] || 0) + 1;
          }
        });
      }
      console.log('Geometry types in GeoJSON data:', geometryTypes);
      
      // Create a GeoJSON layer and add each feature as a separate layer to drawnItemsLayerGroup
      const geoJsonLayer = L.geoJSON(geoJsonData, {
        style: function(feature) {
          // Apply styles based on geometry type
          if (feature.geometry.type === 'LineString' || feature.geometry.type === 'MultiLineString') {
            return {
              color: '#E52020',  // Red color for lines
              weight: 4,
              opacity: 0.8
            };
          } else {
            return {
              color: '#E52020',
              fillColor: '#FB4141',
              fillOpacity: 0.5,
              weight: 3
            };
          }
        },
        pointToLayer: (feature, latlng) => {
          console.log('Creating point marker at:', latlng);
          
          // Add this point to drawnPolygons array
          if (feature && feature.geometry && feature.geometry.type === 'Point') {
            console.log('Adding point feature to drawnPolygons array');
            
            // Initialize properties if needed
            if (!feature.properties) {
              feature.properties = {};
            }
            
            // Add lat/lng properties
            feature.properties.latitude = latlng.lat.toFixed(6);
            feature.properties.longitude = latlng.lng.toFixed(6);
            
            // Add to drawnPolygons array directly
            drawnPolygons.push({
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [latlng.lng, latlng.lat]
              },
              properties: {
                latitude: latlng.lat.toFixed(6),
                longitude: latlng.lng.toFixed(6)
              }
            });
          }
          
          // Create a marker for point features
          const marker = L.marker(latlng, {
            icon: L.icon({
              iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
              shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
              iconSize: [25, 41],
              iconAnchor: [12, 41],
              popupAnchor: [1, -34],
              shadowSize: [41, 41],
            }),
          });
          
          // Create popup content for point
          const popupContent = `<div class="popup-content m-2">
            <p class="mb-2"><strong class="text-[#213555]">Point Location:</strong></p>
            <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${latlng.lat.toFixed(6)}</span></p>
            <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${latlng.lng.toFixed(6)}</span></p>
          </div>`;
          marker.bindPopup(popupContent);
          
          return marker;
        },
        onEachFeature: (feature, layer) => {
          console.log('Processing feature:', feature);
          console.log('Layer type:', layer.constructor.name);
          
          // Handle different geometry types
          if (layer instanceof L.Polygon) {
            console.log('Processing Polygon feature');
            // Process Polygon features
            const latlngs = layer.getLatLngs()[0];
            const area = L.GeometryUtil.geodesicArea(latlngs);
            const perimeter = calculatePerimeter(layer);

            // Store metrics in feature properties
            feature.properties = feature.properties || {};
            feature.properties.shape_area = area.toFixed(7);
            feature.properties.shape_leng = perimeter.toFixed(8);

            // Get center coordinates
            const center = layer.getBounds().getCenter();
            feature.properties.latitude = center.lat;
            feature.properties.longitude = center.lng;

            // Store the actual coordinates for the polygon
            const coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
            // Ensure the polygon is closed (first and last points are the same)
            if (coordinates.length > 0 &&
                (coordinates[0][0] !== coordinates[coordinates.length - 1][0] ||
                 coordinates[0][1] !== coordinates[coordinates.length - 1][1])) {
              coordinates.push([coordinates[0][0], coordinates[0][1]]);
            }

            // Add to drawnPolygons array
            drawnPolygons.push({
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
            });

            // Create popup content for polygon
            const popupContent = `<div class="popup-content m-2">
              <p class="mb-2"><strong class="text-[#213555]">Shape Length:</strong> <span class="font-medium text-black">${perimeter.toFixed(8)} m</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Shape Area:</strong> <span class="font-medium text-black">${area.toFixed(7)} m²</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${center.lat.toFixed(6)}</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${center.lng.toFixed(6)}</span></p>
            </div>`;
            layer.bindPopup(popupContent);
          } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
            console.log('Processing LineString feature');
            // Process LineString features
            const latlngs = layer.getLatLngs();
            const length = calculatePerimeter(layer);
            
            // Get start and end coordinates
            const start = latlngs[0];
            const end = latlngs[latlngs.length - 1];
            
            // Add latitude/longitude properties
            if (!feature.properties) {
              feature.properties = {};
            }
            feature.properties.latitude = start.lat.toFixed(6);
            feature.properties.longitude = start.lng.toFixed(6);
            
            // Store the actual coordinates for the line
            const coordinates = latlngs.map(latlng => [latlng.lng, latlng.lat]);
            
            // Add to drawnPolygons array
            drawnPolygons.push({
              type: "Feature",
              geometry: {
                type: "LineString",
                coordinates: coordinates
              },
              properties: {
                shape_length: length.toFixed(8),
                start_latitude: start.lat.toFixed(6),
                start_longitude: start.lng.toFixed(6),
                end_latitude: end.lat.toFixed(6),
                end_longitude: end.lng.toFixed(6),
                latitude: start.lat.toFixed(6),
                longitude: start.lng.toFixed(6)
              }
            });
            
            // Create popup content for line
            const popupContent = `<div class="popup-content m-2">
              <p class="mb-2"><strong class="text-[#213555]">Length:</strong> <span class="font-medium text-black">${length.toFixed(8)} m</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Start:</strong> <span class="font-medium text-black">${start.lat.toFixed(6)}, ${start.lng.toFixed(6)}</span></p>
              <p class="mb-2"><strong class="text-[#213555]">End:</strong> <span class="font-medium text-black">${end.lat.toFixed(6)}, ${end.lng.toFixed(6)}</span></p>
            </div>`;
            layer.bindPopup(popupContent);
          } else if (layer instanceof L.Marker) {
            console.log('Processing Point feature');
            // Process Point features
            const latlng = layer.getLatLng();
            console.log('Point coordinates:', latlng);
            
            // Add to drawnPolygons array (even though it's a point)
            drawnPolygons.push({
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [latlng.lng, latlng.lat]
              },
              properties: {
                latitude: latlng.lat.toFixed(6),
                longitude: latlng.lng.toFixed(6)
              }
            });
            
            // Create popup content for point
            const popupContent = `<div class="popup-content m-2">
              <p class="mb-2"><strong class="text-[#213555]">Point Location:</strong></p>
              <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${latlng.lat.toFixed(6)}</span></p>
              <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${latlng.lng.toFixed(6)}</span></p>
            </div>`;
            layer.bindPopup(popupContent);
          } else {
            console.log('Unknown layer type:', layer);
            // Try to handle the feature directly if the layer type is unknown
            if (feature && feature.geometry) {
              console.log('Processing feature geometry directly:', feature.geometry.type);
              
              if (feature.geometry.type === 'Point' && Array.isArray(feature.geometry.coordinates)) {
                // Create a marker manually
                const lnglat = feature.geometry.coordinates;
                const latlng = L.latLng(lnglat[1], lnglat[0]);
                
                // Create marker
                const marker = L.marker(latlng);
                window.drawnItemsLayerGroup.addLayer(marker);
                
                // Add to drawnPolygons array
                if (!feature.properties) {
                  feature.properties = {};
                }
                feature.properties.latitude = latlng.lat.toFixed(6);
                feature.properties.longitude = latlng.lng.toFixed(6);
                drawnPolygons.push(feature);
                
                // Create popup content
                const popupContent = `<div class="popup-content m-2">
                  <p class="mb-2"><strong class="text-[#213555]">Point Location:</strong></p>
                  <p class="mb-2"><strong class="text-[#213555]">Lat:</strong> <span class="font-medium text-black">${latlng.lat.toFixed(6)}</span></p>
                  <p class="mb-2"><strong class="text-[#213555]">Long:</strong> <span class="font-medium text-black">${latlng.lng.toFixed(6)}</span></p>
                </div>`;
                marker.bindPopup(popupContent);
              }
            }
          }
        }
      });

      // Count the different geometry types
      let polygonCount = 0;
      let lineCount = 0;
      let pointCount = 0;
      
      geoJsonLayer.eachLayer(layer => {
        if (layer instanceof L.Polygon) {
          polygonCount++;
        } else if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
          lineCount++;
        } else if (layer instanceof L.Marker) {
          pointCount++;
        }
      });
      
      // Store counts in localStorage
      localStorage.setItem("polygon_count", polygonCount.toString());
      localStorage.setItem("line_count", lineCount.toString());
      localStorage.setItem("point_count", pointCount.toString());
      localStorage.setItem("total_shapes", (polygonCount + lineCount + pointCount).toString());
      
      // Store all drawn polygons for submission
      localStorage.setItem("drawn_polygons", JSON.stringify(drawnPolygons));
      localStorage.setItem("geo_file_uploaded", "true");
      
      // Set additional values needed for the PolygonSubmitButton
      if (drawnPolygons.length > 0) {
        // Get the first feature for setting latitude/longitude
        const firstFeature = drawnPolygons[0];
        if (firstFeature.properties) {
          if (firstFeature.properties.latitude && firstFeature.properties.longitude) {
            localStorage.setItem("latitude", firstFeature.properties.latitude);
            localStorage.setItem("longitude", firstFeature.properties.longitude);
          }
        }
        
        // Set polygonCompleted flag
        localStorage.setItem("polygonCompleted", "true");
      }

      // Fit map to bounds if there are features
      if (geoJsonLayer.getLayers().length > 0) {
        const bounds = geoJsonLayer.getBounds();
        map.fitBounds(bounds);
      }
      const bounds = geoJsonLayer.getBounds();
      map.fitBounds(bounds);

      // Count total number of layers
      const totalLayerCount = geoJsonLayer.getLayers().length;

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
    
    // Add event listener to mark manually drawn shapes
    if (window.drawnItemsLayerGroup && !window._drawListenerAdded) {
      // This ensures we only add the listener once
      window._drawListenerAdded = true;
      
      // Listen for new layers being added to the drawnItemsLayerGroup
      map.on('draw:created', function(e) {
        const layer = e.layer;
        // Mark this layer as manually drawn
        layer._drawnByUser = true;
        console.log('Marked new shape as manually drawn:', layer);
      });
      
      // Mark existing layers that were drawn manually
      window.drawnItemsLayerGroup.eachLayer(layer => {
        // If it doesn't have the _drawnByUser flag yet
        if (layer._leaflet_id < 100 && !layer._drawnByUser) {
          layer._drawnByUser = true;
          console.log('Marked existing shape as manually drawn:', layer);
        }
      });
    }
  }, [uploadedLayer, map]);

  return (
    <div className="absolute bottom-20 left-5 z-[1000]">
      <input
        type="file"
        accept=".zip,.kml,.geojson,.json,.gpx"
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
            <strong>Tip:</strong> Upload any of these file types:
          </p>
          <ul className="list-disc pl-4">
            <li>
              <strong>Shapefiles</strong> - Upload as a .zip containing .shp, .shx, .dbf, and .prj files
            </li>
            <li>
              <strong>KML</strong> - Google Earth/Maps format
            </li>
            <li>
              <strong>GPX</strong> - GPS Exchange Format for tracks, routes, and waypoints
            </li>
            <li>
              <strong>GeoJSON</strong> - Open standard format
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default GeoUploadButton;
