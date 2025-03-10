import React, { useState, useEffect } from 'react';
import { FaDownload, FaSpinner } from 'react-icons/fa';
import api from '../api';

const ShapefileDownloadList = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState({});

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const response = await api.get('/shapefile-submissions/', {
        headers: {
          'Authorization': `JWT ${localStorage.getItem('accessToken')}`
        }
      });
      setSubmissions(response.data);
    } catch (err) {
      console.error('Error fetching shapefile submissions:', err);
      setError('Failed to load shapefile submissions. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const downloadShapefile = async (submissionId, formatType) => {
    try {
      setDownloading({ ...downloading, [submissionId + formatType]: true });
      
      // Make API request to download file
      const response = await api.get(
        `/download-shapefile/${submissionId}/${formatType}/`,
        {
          headers: {
            'Authorization': `JWT ${localStorage.getItem('accessToken')}`
          },
          responseType: 'blob' // Important for file downloads
        }
      );
      
      // Create a blob URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // Set filename based on format
      let filename;
      if (formatType === 'shp') {
        filename = `${submissionId}_shapefile.zip`;
      } else {
        filename = `${submissionId}.${formatType}`;
      }
      
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (err) {
      console.error(`Error downloading ${formatType} file:`, err);
      alert(`Failed to download ${formatType} file. Please try again later.`);
    } finally {
      setDownloading({ ...downloading, [submissionId + formatType]: false });
    }
  };

  if (loading) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md">
        <div className="flex items-center justify-center">
          <FaSpinner className="animate-spin text-[#213555] mr-2" />
          <span>Loading submissions...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold text-[#213555] mb-6">Shapefile Submissions</h2>
      
      {submissions.length === 0 ? (
        <p className="text-gray-600">No shapefile submissions found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border border-gray-200">
            <thead className="bg-gray-100">
              <tr>
                <th className="py-3 px-4 border-b text-left">Submission Date</th>
                <th className="py-3 px-4 border-b text-left">User</th>
                <th className="py-3 px-4 border-b text-left">Proponent</th>
                <th className="py-3 px-4 border-b text-left">Description</th>
                <th className="py-3 px-4 border-b text-left">Available Formats</th>
                <th className="py-3 px-4 border-b text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((submission) => (
                <tr key={submission.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 border-b">
                    {new Date(submission.submission_date).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 border-b">{submission.user}</td>
                  <td className="py-3 px-4 border-b">{submission.proponent || 'N/A'}</td>
                  <td className="py-3 px-4 border-b">{submission.description || 'N/A'}</td>
                  <td className="py-3 px-4 border-b">
                    {submission.available_formats.join(', ')}
                  </td>
                  <td className="py-3 px-4 border-b">
                    <div className="flex space-x-2">
                      {submission.available_formats.map((format) => (
                        <button
                          key={format}
                          onClick={() => downloadShapefile(submission.id, format)}
                          disabled={downloading[submission.id + format]}
                          className="bg-[#213555] text-white px-2 py-1 rounded text-sm hover:bg-[#4F709C] transition-colors flex items-center"
                        >
                          {downloading[submission.id + format] ? (
                            <FaSpinner className="animate-spin mr-1" />
                          ) : (
                            <FaDownload className="mr-1" />
                          )}
                          {format.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ShapefileDownloadList;
