const fs = require('fs');

let code = fs.readFileSync('src/View/Pages/Department/AdminDepartment.jsx', 'utf8');

const modalStart = code.indexOf('{/* MODAL */}');
const modalEnd = code.indexOf('{/* DELETE CONFIRMATION */}');

if (modalStart !== -1 && modalEnd !== -1) {
    const newModal = `
            {/* MODAL */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[150] flex items-start sm:items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto">
                    <div
                        className={\`w-full max-w-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col my-4 border shadow-xl \${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"
                            }\`}
                    >
                        <div className={\`px-3 py-2 flex justify-between items-center border-b \${isDarkMode ? "border-slate-800 bg-slate-900" : "border-slate-100 bg-slate-50"}\`}>
                            <h2 className={\`text-sm font-semibold \${isDarkMode ? "text-white" : "text-slate-800"}\`}>
                                {isEdit ? "Edit Department" : "New Department"}
                            </h2>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className={\`p-1.5 rounded-md transition-colors \${isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200 text-slate-500"
                                    }\`}
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className={\`text-[10px] font-bold uppercase tracking-wider \${isDarkMode ? "text-slate-500" : "text-slate-400"}\`}>
                                        Department Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        required
                                        className={\`w-full px-3 py-2 rounded-lg border outline-none transition-all text-xs \${isDarkMode
                                            ? "bg-slate-950 border-slate-800 focus:border-blue-500 text-white"
                                            : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                            }\`}
                                        placeholder="e.g. Engineering"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className={\`text-[10px] font-bold uppercase tracking-wider \${isDarkMode ? "text-slate-500" : "text-slate-400"}\`}>
                                        Department Head
                                    </label>
                                    <div className="relative">
                                        <select
                                            name="head"
                                            value={formData.head}
                                            onChange={handleChange}
                                            className={\`w-full px-3 py-2 rounded-lg border outline-none appearance-none cursor-pointer transition-all text-xs \${isDarkMode
                                                ? "bg-slate-950 border-slate-800 focus:border-blue-500 text-white"
                                                : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                                }\`}
                                        >
                                            <option value="">Select a Manager</option>
                                            {eligibleEmployees.map((emp) => (
                                                <option key={emp._id} value={emp._id}>
                                                    {emp.fullName} ({emp.designation || "Employee"})
                                                </option>
                                            ))}
                                        </select>
                                        <FaUserTie className={\`absolute right-3 top-2.5 pointer-events-none \${isDarkMode ? "text-slate-500" : "text-slate-400"}\`} />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className={\`text-[10px] font-bold uppercase tracking-wider \${isDarkMode ? "text-slate-500" : "text-slate-400"}\`}>
                                    Description
                                </label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows="2"
                                    className={\`w-full px-3 py-2 rounded-lg border outline-none transition-all resize-none text-xs \${isDarkMode
                                        ? "bg-slate-950 border-slate-800 focus:border-blue-500 text-white"
                                        : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                        }\`}
                                    placeholder="What is this department responsible for?"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className={\`text-[10px] font-bold uppercase tracking-wider \${isDarkMode ? "text-slate-500" : "text-slate-400"}\`}>
                                    Assign Employees
                                </label>
                                <div className={\`w-full rounded-lg border overflow-hidden \${isDarkMode ? "border-slate-800 bg-slate-950" : "border-slate-200 bg-slate-50"}\`}>
                                    <div className={\`px-3 py-1.5 text-[10px] font-semibold border-b \${isDarkMode ? "border-slate-800 bg-slate-900 text-slate-400" : "border-slate-200 bg-slate-100 text-slate-500"}\`}>
                                        Select employees to add ({formData.members.length} selected)
                                    </div>
                                    <div className="max-h-32 overflow-y-auto custom-scrollbar p-1.5 space-y-1">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                        {eligibleEmployees
                                            .filter(emp => emp._id !== formData.head) // Exclude selected head
                                            .map(emp => {
                                                const isSelected = formData.members.includes(emp._id);
                                                return (
                                                    <div
                                                        key={emp._id}
                                                        onClick={() => handleMemberToggle(emp._id)}
                                                        className={\`flex items-center justify-between p-1.5 rounded-lg cursor-pointer transition-colors \${isSelected
                                                            ? (isDarkMode ? "bg-blue-500/20 text-blue-400" : "bg-blue-50 text-blue-600")
                                                            : (isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-600")
                                                            }\`}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <div className={\`w-5 h-5 rounded-full flex items-center justify-center \${isDarkMode ? "bg-slate-800" : "bg-slate-200"}\`}>
                                                                {emp.profilePicture ? (
                                                                    <img src={\`\${API_BASE_URL}\${emp.profilePicture}\`} alt="" className="w-full h-full rounded-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = \`https://ui-avatars.com/api/?name=\${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true\`; }} />
                                                                ) : (
                                                                    <span className="text-[9px] font-bold">{emp.fullName.charAt(0)}</span>
                                                                )}
                                                            </div>
                                                            <span className="text-xs font-medium">{emp.fullName}</span>
                                                        </div>
                                                        {isSelected && <FaUsers size={10} />}
                                                    </div>
                                                )
                                            })
                                        }
                                        </div>
                                        {eligibleEmployees.filter(emp => emp._id !== formData.head).length === 0 && (
                                            <p className="text-center text-[10px] text-gray-500 py-2">No eligible employees found.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </form>

                        <div className={\`p-3 border-t flex justify-end gap-2 \${isDarkMode ? "border-slate-800 bg-slate-900" : "border-slate-100 bg-slate-50"}\`}>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className={\`px-4 py-2 rounded-lg text-xs font-medium transition-colors \${isDarkMode ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                                    }\`}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-md transition-transform active:scale-95"
                            >
                                {isEdit ? "Update Department" : "Create Department"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            `;
    
    code = code.substring(0, modalStart) + newModal + code.substring(modalEnd);
    fs.writeFileSync('src/View/Pages/Department/AdminDepartment.jsx', code);
}
