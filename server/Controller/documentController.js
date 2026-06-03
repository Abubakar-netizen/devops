import Document from '../Model/document.js';
import Employee from '../Model/employee.js';

export const createDocument = async (req, res) => {
    try {
        const { title, link, department } = req.body;
        if (!title || !link) {
            return res.status(400).json({ message: "Title and link are required" });
        }

        const newDoc = new Document({
            title,
            link,
            department: department || null
        });

        await newDoc.save();
        const populatedDoc = await Document.findById(newDoc._id).populate('department', 'name');
        res.status(201).json(populatedDoc);
    } catch (error) {
        console.error("Error creating document:", error);
        res.status(500).json({ message: "Server Error" });
    }
};

export const getDocuments = async (req, res) => {
    try {
        const { employeeId } = req.query;

        if (employeeId) {
            // Employee view: only show documents for their department, and maybe global ones (null)
            const employee = await Employee.findById(employeeId);
            if (!employee) {
                return res.status(404).json({ message: "Employee not found" });
            }

            const query = {
                $or: [
                    { department: employee.department },
                    { department: null } // Optional: include public documents
                ]
            };
            const documents = await Document.find(query).populate('department', 'name').sort({ createdAt: -1 });
            return res.json(documents);
        } else {
            // Manager/Admin view: show all documents
            const documents = await Document.find().populate('department', 'name').sort({ createdAt: -1 });
            return res.json(documents);
        }
    } catch (error) {
        console.error("Error fetching documents:", error);
        res.status(500).json({ message: "Server Error" });
    }
};

export const deleteDocument = async (req, res) => {
    try {
        const { id } = req.params;
        await Document.findByIdAndDelete(id);
        res.status(200).json({ message: "Document deleted" });
    } catch (error) {
        console.error("Error deleting document:", error);
        res.status(500).json({ message: "Server Error" });
    }
};
