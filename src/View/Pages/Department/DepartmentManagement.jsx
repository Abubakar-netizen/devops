import React, { useState, useEffect } from "react";
import axios from "axios";
import { FaEdit, FaTrash, FaPlus, FaUsers } from "react-icons/fa";
import { toast } from "react-hot-toast";
import { API_BASE_URL } from "../../../config";
import PermissionGate from "../../../component/Auth/PermissionGate";

const DepartmentManagement = () => {
    const [departments, setDepartments] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentDepartment, setCurrentDepartment] = useState(null);
    const [formData, setFormData] = useState({
        name: "",
        head: "",
        description: "",
    });

    useEffect(() => {
        fetchDepartments();
        fetchEmployees();
    }, []);

    const fetchDepartments = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/departments`);
            setDepartments(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error("Error fetching departments:", error);
            setDepartments([]);
            toast.error("Failed to fetch departments");
        }
    };

    const fetchEmployees = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/employees`);
            setEmployees(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error("Error fetching employees:", error);
            setEmployees([]);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const openModal = (department = null) => {
        if (department) {
            setCurrentDepartment(department);
            setFormData({
                name: department.name,
                head: department.head?._id || "",
                description: department.description || "",
            });
        } else {
            setCurrentDepartment(null);
            setFormData({ name: "", head: "", description: "" });
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setCurrentDepartment(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...formData,
                head: formData.head || null,
                // In a real app, we'd get this from context/local storage
                createdBy: { userId: "admin_id_placeholder", userName: "Admin" },
            };

            if (currentDepartment) {
                await axios.put(
                    `${API_BASE_URL}/departments/${currentDepartment._id}`,
                    payload
                );
                toast.success("Department updated successfully");
            } else {
                await axios.post(`${API_BASE_URL}/departments`, payload);
                toast.success("Department created successfully");
            }
            fetchDepartments();
            closeModal();
        } catch (error) {
            console.error("Error saving department:", error);
            toast.error("Failed to save department");
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this department?")) return;
        try {
            await axios.delete(`${API_BASE_URL}/departments/${id}`);
            toast.success("Department deleted successfully");
            fetchDepartments();
        } catch (error) {
            console.error("Error deleting department:", error);
            toast.error(error.response?.data?.message || "Failed to delete department");
        }
    };

    return (
        <div className="p-6 bg-slate-50 min-h-screen">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-slate-800">Department Management</h1>
                <PermissionGate permissions={["departments:add"]}>
                    <button
                        onClick={() => openModal()}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 transition"
                    >
                        <FaPlus /> Add Department
                    </button>
                </PermissionGate>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.isArray(departments) && departments.map((dept) => (
                    <div key={dept._id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 hover:shadow-md transition">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xl font-semibold text-slate-800">{dept.name}</h3>
                            <div className="flex gap-2">
                                <PermissionGate permissions={["departments:edit"]}>
                                    <button
                                        onClick={() => openModal(dept)}
                                        className="text-slate-400 hover:text-indigo-600 transition"
                                    >
                                        <FaEdit />
                                    </button>
                                </PermissionGate>
                                <PermissionGate permissions={["departments:delete"]}>
                                    <button
                                        onClick={() => handleDelete(dept._id)}
                                        className="text-slate-400 hover:text-red-600 transition"
                                    >
                                        <FaTrash />
                                    </button>
                                </PermissionGate>
                            </div>
                        </div>

                        <div className="mb-4">
                            <p className="text-slate-500 text-sm mb-1">Department Head</p>
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-xs font-bold">
                                    {dept.head ? dept.head.fullName.charAt(0) : "?"}
                                </div>
                                <span className="text-slate-700 font-medium">
                                    {dept.head ? dept.head.fullName : "Unassigned"}
                                </span>
                            </div>
                        </div>

                        <p className="text-slate-500 text-sm">{dept.description || "No description provided."}</p>
                    </div>
                ))}
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-3 w-full max-w-5xl">
                        <h2 className="text-lg font-bold mb-3">
                            {currentDepartment ? "Edit Department" : "New Department"}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">
                                        Name
                                    </label>
                                    <input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        className="w-full border rounded px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">
                                        Department Head
                                    </label>
                                    <select
                                        name="head"
                                        value={formData.head}
                                        onChange={handleInputChange}
                                        className="w-full border rounded px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="">Select Head</option>
                                        {Array.isArray(employees) && employees.map((emp) => (
                                            <option key={emp._id} value={emp._id}>
                                                {emp.fullName}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs font-medium text-slate-700 mb-1">
                                        Description
                                    </label>
                                    <textarea
                                        name="description"
                                        value={formData.description}
                                        onChange={handleInputChange}
                                        className="w-full border rounded px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        rows="2"
                                    ></textarea>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 mt-3">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded hover:bg-indigo-700 transition"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DepartmentManagement;
