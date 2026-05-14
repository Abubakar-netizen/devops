import { createContext, useState, useContext, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config";
import { socket } from "../socket";
import { PushNotifications } from '@capacitor/push-notifications';
import { Capacitor } from '@capacitor/core';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [initialized, setInitialized] = useState(false); // <-- new

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setInitialized(true);

    // Listen for real-time permission updates and forced logout
    const handlePermissionsUpdated = (data) => {
      setUser((prevUser) => {
        if (prevUser && prevUser._id === data.employeeId) {
          const updatedUser = {
            ...prevUser,
            permissions: data.permissions || prevUser.permissions,
            designation: data.designation || prevUser.designation,
            role: data.role || prevUser.role
          };
          localStorage.setItem("user", JSON.stringify(updatedUser));
          return updatedUser;
        }
        return prevUser;
      });
    };

    const handleForceLogout = (data) => {
      const currentUser = JSON.parse(localStorage.getItem("user"));
      if (currentUser && currentUser._id === data.employeeId) {
        if (data.tokenVersion > (currentUser.tokenVersion || 0)) {
          logout();
          // Optionally show a toast or alert here
          // toast.error("Your password has been changed. Please login again.");
        }
      }
    };

    const handleForceReload = (data) => {
      console.log("[Auth] Force reload signal received. Reloading...", data);
      window.location.reload();
    };

    socket.on("permissions_updated", handlePermissionsUpdated);
    socket.on("force_logout", handleForceLogout);
    socket.on("force_reload", handleForceReload);

    // Initial session check
    const checkSession = async () => {
      if (storedUser) {
        const userObj = JSON.parse(storedUser);
        try {
          const res = await axios.get(`${API_BASE_URL}/employees/${userObj._id}`);
          if (res.data.employee) {
            // Check if token version matches
            // If the user in DB has a higher version than local, logout
            const serverTokenVersion = res.data.employee.tokenVersion || 0;
            const localTokenVersion = userObj.tokenVersion || 0;

            if (serverTokenVersion > localTokenVersion) {
              console.log("Session invalid: Password changed");
              logout();
            } else {
              // Update local with latest data just in case
              // Preserve the token if you had one, but here we just have user data
              const updatedUser = { ...userObj, ...res.data.employee };
              setUser(updatedUser);
              localStorage.setItem("user", JSON.stringify(updatedUser));
            }
          }
        } catch (err) {
          // If 404 or other error, might want to logout or just ignore if network error
          if (err.response && err.response.status === 404) {
            logout();
          }
        }
      }
      setInitialized(true);
    };

    checkSession();

    return () => {
      socket.off("permissions_updated", handlePermissionsUpdated);
      socket.off("force_logout", handleForceLogout);
      socket.off("force_reload", handleForceReload);
    };
  }, []);

  const login = async (username, password) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth-verify`, {
        username,
        password,
      });

      if (response.status === 200 && response.data.employee) {
        const userData = {
          ...response.data.employee,
          tokenVersion: response.data.tokenVersion // Ensure this is saved
        };
        setUser(userData);
        localStorage.setItem("user", JSON.stringify(userData));

        // Register push notifications on login
        registerPushNotifications(userData._id);

        return { success: true };
      }
    } catch (error) {
      if (error.response) {
        return { success: false, message: error.response.data.message };
      }
      return { 
        success: false, 
        message: `Network Error: ${error.message} (${error.code || 'Timeout'}) - Check if IP requires http://` 
      };
    }
  };

  const logout = async () => {
    try {
      let currentUserId = user?._id;
      if (!currentUserId) {
        const stored = localStorage.getItem("user");
        if (stored) {
          const parsed = JSON.parse(stored);
          currentUserId = parsed._id;
        }
      }

      // Remove FCM token if on mobile
      if (Capacitor.isNativePlatform()) {
        try {
          await PushNotifications.removeAllListeners();
        } catch (e) {
          console.error("FCM Deregistration Error:", e);
        }
      }

      if (currentUserId) {
        await axios.post(`${API_BASE_URL}/timer/logout-stop`, {
          employeeId: currentUserId,
        });
      }
    } catch (err) {
      console.error("Error stopping timers during logout:", err);
    }
    setUser(null);
    localStorage.removeItem("user");
  };

  // Push Notification Registration Logic
  const registerPushNotifications = async (uId) => {
    if (!Capacitor.isNativePlatform()) return;

    try {
      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive === 'prompt') {
        permStatus = await PushNotifications.requestPermissions();
      }
      if (Capacitor.getPlatform() === 'android') {
        await PushNotifications.createChannel({
          id: 'default',
          name: 'Default notifications',
          description: 'General notifications for tasks and updates',
          importance: 5, // High
          visibility: 1, // Public
          vibration: true,
        });
      }

      await PushNotifications.register();

      // Listen for registration (gets token)
      PushNotifications.addListener('registration', async (token) => {
        console.log('[Push] Registration success, token:', token.value);
        try {
          await axios.post(`${API_BASE_URL}/api/notifications/register-token`, {
            employeeId: uId,
            token: token.value,
            platform: Capacitor.getPlatform()
          });
        } catch (err) {
          console.error('[Push] Token registration failed on server:', err);
        }
      });

      PushNotifications.addListener('registrationError', (err) => {
        console.error('[Push] Registration error:', err.error);
      });

      PushNotifications.addListener('pushNotificationReceived', (notification) => {
        console.log('[Push] Notification received:', notification);
        // Toast is already handled by presentationOptions in capacitor.config.json for foreground
      });

      PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
        console.log('[Push] Action performed:', notification);
        // Deep linking logic can go here (e.g. navigate to task)
      });

    } catch (e) {
      console.error("[Push] Initialization failed:", e);
    }
  };

  // Re-register on init if user exists
  useEffect(() => {
    if (user?._id) {
      registerPushNotifications(user._id);
    }
  }, [user?._id]);

  const updateUser = (userData) => {
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
  };

  return (
    <AuthContext.Provider
      value={{ user, login, logout, initialized, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
