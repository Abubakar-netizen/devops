import React, { useState, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from "../../../config";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { FaUpload, FaTimes, FaFileCsv, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';

const AttendanceCSVModal = ({ isOpen, onClose, employees, onSuccess }) => {
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.type !== "text/csv" && !selectedFile.name.endsWith(".csv")) {
        showToast("Please select a valid CSV file.", "error");
        return;
      }
      setFile(selectedFile);
      parseCSV(selectedFile);
    }
  };

  const parseCSV = (csvFile) => {
    setIsParsing(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");
      
      if (lines.length < 2) {
        showToast("CSV file is empty or missing data.", "error");
        setIsParsing(false);
        return;
      }

      // Read and normalize headers to be case-insensitive
      const headers = lines[0].split(",").map(h => {
        const clean = h.trim().replace(/["']/g, '').toLowerCase().replace(/\s+/g, '');
        if (clean === "date") return "Date";
        if (clean === "status") return "Status";
        if (clean === "firstcheckin" || clean === "checkin") return "FirstCheckIn";
        if (clean === "lastcheckout" || clean === "checkout") return "LastCheckOut";
        if (clean === "workhours" || clean === "work" || clean === "workingtime") return "WorkingTime";
        if (clean === "productivehours" || clean === "productive" || clean === "productivetime") return "ProductiveTime";
        if (clean === "breakhours" || clean === "break" || clean === "breaktime") return "Break";
        if (clean === "idlehours" || clean === "idle" || clean === "idletime") return "IdleTime";
        if (clean === "approvedidlehours" || clean === "approvedidle" || clean === "cleartime") return "ClearTime";
        if (clean === "awaitingassignmenthours" || clean === "awaitingassignment" || clean === "awaitingtime") return "AwaitingAssignment";
        if (clean === "doseoffhours" || clean === "doseoff" || clean === "doseofftime") return "DoseOff";
        if (clean === "requiredhours" || clean === "required") return "RequiredHours";
        return h.trim().replace(/["']/g, '');
      });
      
      const parsedRows = [];
      for (let i = 1; i < lines.length; i++) {
        // Handle basic CSV splitting, this simple split doesn't support commas inside quotes.
        // For basic admin uploads, this is usually sufficient if they follow the format.
        const cols = lines[i].split(",").map(col => col.trim().replace(/["']/g, ''));
        
        const rowObj = {};
        headers.forEach((header, index) => {
          rowObj[header] = cols[index] || "";
        });
        
        parsedRows.push(rowObj);
      }
      
      setParsedData(parsedRows);
      setIsParsing(false);
    };
    reader.onerror = () => {
      showToast("Error reading file.", "error");
      setIsParsing(false);
    };
    reader.readAsText(csvFile);
  };

  const handleUpload = async () => {
    if (!selectedEmployeeId) {
      showToast("Please select an employee first.", "warning");
      return;
    }
    if (parsedData.length === 0) {
      showToast("No valid data to import.", "warning");
      return;
    }

    setIsUploading(true);
    try {
      await axios.post(`${API_BASE_URL}/attendance/import-csv`, {
        employeeId: selectedEmployeeId,
        rows: parsedData
      });

      showToast(`Successfully imported ${parsedData.length} records.`, "success");
      onSuccess?.();
      handleClose();
    } catch (error) {
      console.error("Import error:", error);
      showToast(error.response?.data?.message || "Failed to import CSV.", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setParsedData([]);
    setSelectedEmployeeId("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
        onClick={handleClose} 
      />

      <div className={`relative w-full max-w-3xl rounded-[24px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${isDarkMode ? 'bg-slate-900 border border-slate-700' : 'bg-white border border-gray-200'}`}>
        
        {/* Header */}
        <div className={`px-6 py-5 border-b flex items-center justify-between sticky top-0 z-10 ${isDarkMode ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-gray-100'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg ${isDarkMode ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-100 text-indigo-600'}`}>
              <FaFileCsv className="text-xl" />
            </div>
            <div>
              <h2 className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Import Attendance
              </h2>
              <p className={`text-xs font-bold tracking-widest uppercase mt-0.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                CSV Bulk Upload
              </p>
            </div>
          </div>
          <button 
            onClick={handleClose}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            <FaTimes />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          
          {/* Employee Selection */}
          <div>
            <label className={`block text-xs font-black uppercase tracking-widest mb-2 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
              1. Select Employee
            </label>
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className={`w-full px-4 py-3 rounded-xl border text-sm font-bold shadow-sm transition-all outline-none focus:ring-2 focus:ring-indigo-500/50 ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500/50' 
                  : 'bg-gray-50 border-gray-200 text-gray-900 focus:border-indigo-500'
              }`}
            >
              <option value="">-- Choose an employee --</option>
              {employees.map(emp => (
                <option key={emp.id || emp._id} value={emp.id || emp._id}>
                  {emp.fullName || emp.name} ({emp.designation || 'Employee'})
                </option>
              ))}
            </select>
          </div>

          {/* File Upload Area */}
          <div className={!selectedEmployeeId ? 'opacity-50 pointer-events-none transition-opacity' : 'transition-opacity'}>
            <label className={`block text-xs font-black uppercase tracking-widest mb-2 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
              2. Upload CSV File
            </label>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                isDarkMode 
                  ? 'border-slate-700 bg-slate-800/50 hover:bg-slate-800 hover:border-indigo-500' 
                  : 'border-gray-300 bg-gray-50 hover:bg-indigo-50 hover:border-indigo-400'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileSelect} 
                accept=".csv" 
                className="hidden" 
              />
              <FaUpload className={`mx-auto text-3xl mb-3 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`} />
              <p className={`font-bold ${isDarkMode ? 'text-white' : 'text-gray-700'}`}>
                {file ? file.name : 'Click to browse or drag CSV file here'}
              </p>
              <p className={`text-xs mt-2 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                Required fields: <span className="font-mono bg-black/10 px-1 py-0.5 rounded">Date, Status, CheckIn, CheckOut</span>
              </p>
              <p className={`text-[10px] mt-1 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                Timers: <span className="font-mono bg-black/10 px-1 py-0.5 rounded">Working Time, Productive Time, Break, Dose Off, Clear Time, Idle Time</span>
              </p>
              <p className={`text-[9px] mt-1 italic ${isDarkMode ? 'text-slate-600' : 'text-gray-400'}`}>
                (Headers are case-insensitive and ignore spaces)
              </p>
            </div>
          </div>

          {/* Preview Table */}
          {parsedData.length > 0 && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="flex items-center justify-between mb-2">
                <label className={`block text-xs font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  3. Preview ({parsedData.length} records)
                </label>
                {parsedData[0].Date ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-500">
                    <FaCheckCircle /> Valid Headers
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs font-bold text-rose-500">
                    <FaExclamationTriangle /> Missing 'Date' column
                  </span>
                )}
              </div>
              
              <div className={`rounded-xl border overflow-hidden ${isDarkMode ? 'border-slate-800' : 'border-gray-200'}`}>
                <div className="overflow-x-auto max-h-[250px] custom-scrollbar">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className={`sticky top-0 z-10 ${isDarkMode ? 'bg-slate-950 text-slate-400' : 'bg-gray-100 text-gray-600'} font-black uppercase tracking-wider`}>
                      <tr>
                        {Object.keys(parsedData[0]).map((header, i) => (
                          <th key={i} className="px-4 py-3">{header}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50 bg-slate-900' : 'divide-gray-100 bg-white'}`}>
                      {parsedData.slice(0, 10).map((row, i) => (
                        <tr key={i}>
                          {Object.values(row).map((val, j) => (
                            <td key={j} className={`px-4 py-2 ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                              {val || '-'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedData.length > 10 && (
                  <div className={`text-center py-2 text-xs font-bold ${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-500'}`}>
                    Showing first 10 rows...
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className={`px-6 py-4 border-t flex justify-end gap-3 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`}>
          <button
            onClick={handleClose}
            className={`px-5 py-2.5 rounded-xl font-bold transition-all ${isDarkMode ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'}`}
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={!selectedEmployeeId || parsedData.length === 0 || isUploading}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-white transition-all shadow-lg ${
              !selectedEmployeeId || parsedData.length === 0 || isUploading
                ? 'bg-indigo-400/50 cursor-not-allowed shadow-none' 
                : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20 active:scale-95'
            }`}
          >
            {isUploading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                Importing...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <FaUpload /> Start Import
              </span>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};

export default AttendanceCSVModal;
