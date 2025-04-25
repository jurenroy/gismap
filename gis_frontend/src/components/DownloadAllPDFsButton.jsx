import React, { useState } from "react";
import JSZip from "jszip";
import { FaFileArchive } from "react-icons/fa";
import { API_URL, ACCESS_TOKEN } from "../constants";

const DownloadAllPDFsButton = ({ files, firstName, lastName }) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownloadAll = async () => {
    setDownloading(true);
    const zip = new JSZip();
    const pdfFiles = files.filter(
      (file) =>
        file.file_type?.toLowerCase() === "pdf" ||
        (file.file_name && file.file_name.toLowerCase().endsWith(".pdf"))
    );

    try {
      await Promise.all(
        pdfFiles.map(async (file) => {
          const url = `${API_URL}/request-forms/files/${file.id}/download/`;
          const token = localStorage.getItem(ACCESS_TOKEN);
          const response = await fetch(`${url}?token=${encodeURIComponent(token)}`);
          if (!response.ok) throw new Error("Failed to fetch " + file.file_name);
          const blob = await response.blob();
          zip.file(file.file_name || `file_${file.id}.pdf`, blob);
        })
      );
      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(content);
      let zipName = "all_pdfs.zip";
      if (firstName && lastName) {
        zipName = `${firstName}_${lastName}_pdfs.zip`;
      } else if (firstName) {
        zipName = `${firstName}_pdfs.zip`;
      } else if (lastName) {
        zipName = `${lastName}_pdfs.zip`;
      }
      link.download = zipName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert("Failed to download all PDFs: " + err.message);
    }
    setDownloading(false);
  };

  if (!files || files.filter(
    (file) =>
      file.file_type?.toLowerCase() === "pdf" ||
      (file.file_name && file.file_name.toLowerCase().endsWith(".pdf"))
  ).length < 2) {
    return null;
  }

  return (
    <button
      className="mb-2 px-3 py-1 bg-[#213555] text-white rounded hover:bg-[#4F709C] flex items-center"
      onClick={handleDownloadAll}
      disabled={downloading}
      type="button"
    >
      <FaFileArchive className="mr-2" />
      {downloading ? "Preparing ZIP..." : "Download All PDFs"}
    </button>
  );
};

export default DownloadAllPDFsButton;
