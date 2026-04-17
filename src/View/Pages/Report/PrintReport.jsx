import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import ReportModal from "../../../component/Report/ReportModal";

export default function PrintReport() {
  const { employeeId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const start = searchParams.get("start");
  const end = searchParams.get("end");

  const [employee, setEmployee] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!employeeId) return;

    // Temporarily inject backend auth token to allow this route to fetch data
    if (token) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    }

    // Fetch the employee profile
    axios
      .get(`${API_BASE_URL}/employees/${employeeId}`)
      .then((res) => setEmployee(res.data.employee))
      .catch((err) => {
        console.error("PrintReport Employee Fetch Error", err);
        setError("Failed to fetch employee details. Token may be invalid.");
      });
  }, [employeeId, token]);

  if (error) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-white text-red-500 font-bold">
        {error}
      </div>
    );
  }

  if (!employee) {
    return (
      <div id="print-loading" className="w-full h-screen flex items-center justify-center bg-white text-gray-400 font-bold uppercase tracking-widest text-xs">
        Initializing Document Generator...
      </div>
    );
  }

  // Hide overflow and scrollbars strictly for the print layout
  return (
    <div className="w-max min-w-[297mm] min-h-max bg-white">
      <ReportModal
        employee={employee}
        isPrintMode={true}
        initStartDate={start}
        initEndDate={end}
      />
    </div>
  );
}
