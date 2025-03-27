import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL, ACCESS_TOKEN } from '../constants';

const PermissionContext = createContext();

export function usePermissions() {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionProvider');
  }
  return context;
}

export function PermissionProvider({ children }) {
  const [userRole, setUserRole] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPermissions = async () => {
      try {
        // First try to get from localStorage
        const storedPermissions = localStorage.getItem('userPermissions');
        if (storedPermissions) {
          const { role, permissions: perms } = JSON.parse(storedPermissions);
          setUserRole(role);
          setPermissions(perms || []);
          setLoading(false);
          return;
        }

        // If not in localStorage, fetch from API
        const token = localStorage.getItem(ACCESS_TOKEN);
        if (!token) {
          setLoading(false);
          return;
        }

        const response = await axios.get(`${API_URL}/user/permissions/`, {
          headers: {
            Authorization: `JWT ${token}`,
          },
        });

        const { role, permissions: perms } = response.data;
        setUserRole(role);
        setPermissions(perms || []);
        
        // Store in localStorage for future use
        localStorage.setItem('userPermissions', JSON.stringify(response.data));
      } catch (error) {
        console.error('Error loading permissions:', error);
      } finally {
        setLoading(false);
      }
    };

    loadPermissions();
  }, []);

  const hasPermission = (requiredPermission) => {
    // If no permission is required, allow access
    if (!requiredPermission) return true;
    
    // If still loading, deny access temporarily
    if (loading) return false;
    
    // If permissions array is empty but we have a role, grant basic access
    if (permissions.length === 0 && userRole) {
      const basicPermissions = {
        'user': ['view_requests', 'create_requests'],
        'staff': ['view_requests', 'create_requests', 'approve_requests', 'reject_requests'],
        'admin': ['view_requests', 'create_requests', 'approve_requests', 'reject_requests', 'manage_users']
      };
      
      return basicPermissions[userRole]?.includes(requiredPermission) || false;
    }
    
    return permissions.includes(requiredPermission);
  };

  const value = {
    userRole,
    permissions,
    loading,
    hasPermission,
    isAdmin: userRole === 'admin',
    isStaff: userRole === 'staff',
    isUser: userRole === 'user'
  };

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
}
