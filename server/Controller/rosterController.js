import Roster from "../Model/roster.js";
import Employee from "../Model/employee.js";
import mongoose from "mongoose";

// Upsert multiple roster entries (e.g., a month's schedule)
export const upsertRoster = async (req, res) => {
  try {
    const { employeeId, rosters } = req.body;
    // rosters is an array of objects: { date, shiftStart, shiftEnd, requiredHours, allowedBreakMinutes, status }

    if (!employeeId || !rosters || !Array.isArray(rosters)) {
      return res.status(400).json({ success: false, message: "Invalid request format." });
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found." });
    }

    const bulkOps = rosters.map((r) => {
      // Normalize date to start of day
      const d = new Date(r.date);
      d.setUTCHours(0, 0, 0, 0);

      return {
        updateOne: {
          filter: { employee: employeeId, date: d },
          update: {
            $set: {
              shiftStart: r.shiftStart,
              shiftEnd: r.shiftEnd,
              requiredHours: r.requiredHours,
              allowedBreakMinutes: r.allowedBreakMinutes,
              status: r.status || "Working",
            },
          },
          upsert: true,
        },
      };
    });

    await Roster.bulkWrite(bulkOps);

    res.status(200).json({ success: true, message: "Rosters updated successfully." });
  } catch (error) {
    console.error("Error in upsertRoster:", error);
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// Get roster for a specific employee within a date range
export const getEmployeeRoster = async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    let query = { employee: id };
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const rosters = await Roster.find(query).sort({ date: 1 });
    res.status(200).json({ success: true, data: rosters });
  } catch (error) {
    console.error("Error in getEmployeeRoster:", error);
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// Get all rosters within a date range (for admins to view everyone's schedule)
export const getAllRosters = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let query = {};
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const rosters = await Roster.find(query)
      .populate("employee", "fullName email designation")
      .sort({ date: 1 });
      
    res.status(200).json({ success: true, data: rosters });
  } catch (error) {
    console.error("Error in getAllRosters:", error);
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};
