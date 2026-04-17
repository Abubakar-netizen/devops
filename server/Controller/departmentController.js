import Department from "../Model/department.js";
import Employee from "../Model/employee.js";
import Project from "../Model/project.js";

// Create a new department
export const createDepartment = async (req, res) => {
    try {
        const { name, head, description, members } = req.body;

        const existingDepartment = await Department.findOne({ name });
        if (existingDepartment) {
            return res.status(400).json({ message: "Department already exists" });
        }

        const newDepartment = new Department({
            name,
            head: head || null,
            description,
            createdBy: req.body.createdBy || undefined,
        });

        await newDepartment.save();

        // Assign Department to Head
        if (head) {
            await Employee.findByIdAndUpdate(head, { department: newDepartment._id });
        }

        // Assign Department to Members
        if (members && Array.isArray(members) && members.length > 0) {
            await Employee.updateMany(
                { _id: { $in: members } },
                { $set: { department: newDepartment._id } }
            );
        }

        res.status(201).json(newDepartment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get all departments
export const getAllDepartments = async (req, res) => {
    try {
        const departments = await Department.find().populate("head", "fullName email");
        res.status(200).json(departments);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get a single department by ID
export const getDepartmentById = async (req, res) => {
    try {
        const department = await Department.findById(req.params.id).populate("head", "fullName email");
        if (!department) {
            return res.status(404).json({ message: "Department not found" });
        }
        res.status(200).json(department);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Update a department
export const updateDepartment = async (req, res) => {
    try {
        const { name, head, description, members } = req.body;

        const department = await Department.findById(req.params.id);
        if (!department) {
            return res.status(404).json({ message: "Department not found" });
        }

        department.name = name || department.name;
        department.head = head || department.head; // Allow null? If user sends null. logic below handles it.
        if (head === "") department.head = null; // Handle clearing

        department.description = description || department.description;

        if (req.body.lastModifiedBy) {
            department.lastModifiedBy = req.body.lastModifiedBy;
        } else {
            department.lastModifiedBy = {
                timestamp: Date.now()
            };
        }

        await department.save();

        // Handle Members Update
        if (members && Array.isArray(members)) {
            // 1. Remove this department from ALL employees currently assigned to it
            await Employee.updateMany({ department: department._id }, { $unset: { department: "" } });

            // 2. Add this department to the new list of members
            if (members.length > 0) {
                await Employee.updateMany(
                    { _id: { $in: members } },
                    { $set: { department: department._id } }
                );
            }
        }

        // Ensure Head is assigned to this department (overrides previous unset if Head was not in members list)
        if (department.head) {
            await Employee.findByIdAndUpdate(department.head, { department: department._id });
        }

        res.status(200).json(department);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Delete a department
export const deleteDepartment = async (req, res) => {
    try {
        const department = await Department.findById(req.params.id);
        if (!department) {
            return res.status(404).json({ message: "Department not found" });
        }

        // Check if there are employees in this department
        const employees = await Employee.find({ department: req.params.id });
        if (employees.length > 0) {
            return res.status(400).json({ message: "Cannot delete department with assigned employees" });
        }

        await Department.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: "Department deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
// Add members to a department
export const addMembersToDepartment = async (req, res) => {
    try {
        const { id } = req.params;
        const { employeeIds } = req.body; // Array of employee IDs

        if (!employeeIds || !Array.isArray(employeeIds) || employeeIds.length === 0) {
            return res.status(400).json({ message: "No employees selected" });
        }

        const department = await Department.findById(id);
        if (!department) {
            return res.status(404).json({ message: "Department not found" });
        }

        // Update employees' department field
        await Employee.updateMany(
            { _id: { $in: employeeIds } },
            { $set: { department: id } }
        );

        res.status(200).json({ message: "Members added successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Remove members from a department
export const removeMembersFromDepartment = async (req, res) => {
    try {
        const { id } = req.params;
        const { employeeIds } = req.body;

        if (!employeeIds || !Array.isArray(employeeIds) || employeeIds.length === 0) {
            return res.status(400).json({ message: "No employees selected" });
        }

        // Remove department from employees (set to null or undefined)
        await Employee.updateMany(
            { _id: { $in: employeeIds }, department: id },
            { $unset: { department: "" } }
        );

        res.status(200).json({ message: "Members removed successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get members of a department
export const getDepartmentMembers = async (req, res) => {
    try {
        const { id } = req.params;
        const members = await Employee.find({ department: id }).select("fullName email designation profilePicture");
        res.status(200).json(members);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get projects associated with a department
export const getDepartmentProjects = async (req, res) => {
    try {
        const { id } = req.params;
        // Find projects where the departments array contains an object with the department field matching the ID
        const projects = await Project.find({ "departments.department": id })
            .select("name client status teamLead startDate endDate")
            .populate("client", "companyName")
            .populate("teamLead", "fullName");

        res.status(200).json(projects);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
