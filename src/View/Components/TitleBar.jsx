import React from "react";
import { FaMinus, FaRegSquare, FaTimes } from "react-icons/fa";
import { useTheme } from "../../context/ThemeContext";

const TitleBar = () => {
    const { isDarkMode } = useTheme();

    // Only render if running in Electron
    if (!window.electron) return null;

    const handleMinimize = () => {
        window.electron.windowControls.minimize();
    };

    const handleMaximize = () => {
        window.electron.windowControls.maximize();
    };

    const handleClose = () => {
        window.electron.windowControls.close();
    };

    return (
        <div
            className={`h-10 flex justify-between items-center select-none transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-400" : "bg-white text-gray-500"
                }`}
            style={{ WebkitAppRegion: "drag" }} // Allows dragging the window
        >
            {/* Title / Logo Area */}
            <div className="px-4 flex items-center gap-2">
                <img src="/logo.png" alt="Logo" className="w-5 h-5 object-contain" />
                <span className="text-xs font-bold uppercase tracking-widest">
                    Productive Timer
                </span>
            </div>

            {/* Window Controls */}
            <div
                className="flex h-full"
                style={{ WebkitAppRegion: "no-drag" }} // Buttons must be clickable, not draggable
            >
                <button
                    onClick={handleMinimize}
                    className={`px-4 h-full flex items-center justify-center hover:bg-opacity-10 transition-colors ${isDarkMode ? "hover:bg-white" : "hover:bg-black"
                        }`}
                    title="Minimize"
                >
                    <FaMinus size={10} />
                </button>
                <button
                    onClick={handleMaximize}
                    className={`px-4 h-full flex items-center justify-center hover:bg-opacity-10 transition-colors ${isDarkMode ? "hover:bg-white" : "hover:bg-black"
                        }`}
                    title="Maximize"
                >
                    <FaRegSquare size={10} />
                </button>
                <button
                    onClick={handleClose}
                    className="px-4 h-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors"
                    title="Close"
                >
                    <FaTimes size={12} />
                </button>
            </div>
        </div>
    );
};

export default TitleBar;
