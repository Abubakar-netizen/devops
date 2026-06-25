import React, { useState, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { FaUpload, FaTimes, FaFileCsv, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';

const TaskCSVModal = ({ isOpen, onClose, employees, onSuccess }) => {
  const { user } = useAuth();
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
        const clean = h.trim().replace(/["']/g, '').toLowerCase().replace(/\s+/g, '').replace(/&/g, '');
        if (clean === "title") return "Title";
        if (clean === "description" || clean === "desc") return "Description";
        if (clean === "deadline" || clean === "duedate" || clean === "date") return "DueDate";
        if (clean === "weightage" || clean === "weight") return "Weightage";
        if (clean === "status") return "Status";
        if (clean === "checklist" || clean === "list") return "Checklist";
        if (clean === "completedchecklistitems" || clean === "completedchecklist") return "CompletedChecklist";
        if (clean === "project") return "Project";
        if (clean === "client") return "Client";
        if (clean === "department") return "Department";
        if (clean === "assignedby") return "AssignedBy";
        if (clean === "assigndatetime" || clean === "assigndate") return "AssignDate";
        if (clean === "timespent") return "TimeSpent";
        if (clean === "ispool") return "IsPool";
        if (clean === "pooltype") return "PoolType";
        if (clean === "istemplate") return "IsTemplate";
        if (clean === "progress") return "Progress";
        if (clean === "time") return "Time";
        if (clean === "submissionlink" || clean === "link") return "SubmissionLink";
        if (clean === "feedback") return "Feedback";
        if (clean === "isresetable") return "IsResetable";
        return h.trim().replace(/["']/g, '');
      });
      
      const parsedRows = [];
      for (let i = 1; i < lines.length; i++) {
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
      await axios.post(`${API_BASE_URL}/tasks/import-csv`, {
        employeeId: selectedEmployeeId,
        assignedBy: user?._id,
        rows: parsedData
      });

      showToast(`Successfully imported ${parsedData.length} tasks.`, "success");
      onSuccess?.();
      handleClose();
    } catch (error) {
      console.error("Import error:", error);
      showToast(error.response?.data?.message || "Failed to import tasks CSV.", "error");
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

      <div className={`relative w-full max-w-3xl rounded-lg shadow-lg overflow-hidden flex flex-col max-h-[90vh] ${isDarkMode ? 'bg-slate-900 border border-slate-700' : 'bg-white border border-gray-200'}`}>
        
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between sticky top-0 z-10 ${isDarkMode ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-gray-100'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shadow-md ${isDarkMode ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-100 text-indigo-600'}`}>
              <FaFileCsv className="text-lg" />
            </div>
            <div>
              <h2 className={`text-lg font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                Import Tasks
              </h2>
              <p className={`text-[10px] font-semibold tracking-wider uppercase mt-0.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                CSV Bulk Upload
              </p>
            </div>
          </div>
          <button 
            onClick={handleClose}
            className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            <FaTimes />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          
          {/* Employee Selection */}
          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
              1. Assign to Employee
            </label>
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-md border text-sm font-medium transition-all outline-none focus:ring-2 focus:ring-indigo-500/50 ${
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
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
               2. Upload CSV File
            </label>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all ${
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
              <FaUpload className={`mx-auto text-2xl mb-2 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`} />
              <p className={`font-semibold ${isDarkMode ? 'text-white' : 'text-gray-700'}`}>
                {file ? file.name : 'Click to browse or drag CSV file here'}
              </p>
              <p className={`text-[10px] mt-2 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                Required headers: <span className="font-mono bg-black/10 px-1 py-0.5 rounded">Title, Description, Deadline (or DueDate), Weightage, Status, Checklist</span><br/>
                Optional headers: <span className="font-mono bg-black/10 px-1 py-0.5 rounded">Assigned By, Assign Date & Time, Client, Project, Time Spent, Completed Checklist Items</span>
              </p>
              <p className={`text-xs mt-1 italic ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                (Checklist items should be separated by a pipe character '|')
              </p>
            </div>
          </div>

          {/* Preview Table */}
          {parsedData.length > 0 && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
               <div className="flex items-center justify-between mb-2">
                <label className={`block text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  3. Preview ({parsedData.length} records)
                </label>
                {parsedData[0].Title ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-emerald-500">
                    <FaCheckCircle /> Valid Headers
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs font-semibold text-rose-500">
                    <FaExclamationTriangle /> Missing 'Title' column
                  </span>
                )}
              </div>
              
              <div className={`rounded-md border overflow-hidden ${isDarkMode ? 'border-slate-800' : 'border-gray-200'}`}>
                <div className="overflow-x-auto max-h-[250px] custom-scrollbar">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className={`sticky top-0 z-10 ${isDarkMode ? 'bg-slate-950 text-slate-400' : 'bg-gray-100 text-gray-600'} font-bold uppercase tracking-wider`}>
                      <tr>
                        {Object.keys(parsedData[0]).map((header, i) => (
                          <th key={i} className="px-3 py-2">{header}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50 bg-slate-900' : 'divide-gray-100 bg-white'}`}>
                      {parsedData.slice(0, 10).map((row, i) => (
                        <tr key={i}>
                          {Object.values(row).map((val, j) => (
                            <td key={j} className={`px-3 py-1.5 max-w-[150px] truncate ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`} title={val}>
                              {val || '-'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedData.length > 10 && (
                  <div className={`text-center py-1.5 text-xs font-medium ${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-500'}`}>
                    Showing first 10 rows...
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className={`px-5 py-3 border-t flex justify-end gap-2 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`}>
          <button
            onClick={handleClose}
            className={`px-4 py-2 rounded-md font-medium transition-all ${isDarkMode ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'}`}
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={!selectedEmployeeId || parsedData.length === 0 || isUploading}
            className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-white transition-all ${
              !selectedEmployeeId || parsedData.length === 0 || isUploading
                ? 'bg-indigo-400/50 cursor-not-allowed' 
                : 'bg-indigo-600 hover:bg-indigo-500 active:scale-95'
            }`}
          >
            {isUploading ? (
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                Importing...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <FaUpload size={12} /> Start Import
              </span>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};

export default TaskCSVModal;
