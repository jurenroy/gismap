import axios from "axios";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "./constants";
import { jwtDecode } from "jwt-decode";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
});

// List of endpoints that don't require authentication
const publicEndpoints = [
    '/auth/users/create/',
    '/auth/users/activation/',
    '/auth/users/resend_activation/',
    '/auth/jwt/create/',
    '/auth/jwt/refresh/',
    '/auth/users/reset_password/',
    '/auth/users/reset_username/',
    '/staff/login/',
    '/staff/register/'
];

// Function to check if a token is for an admin session
const isAdminSession = (token) => {
    try {
        const decoded = jwtDecode(token);
        return decoded.is_staff === true;
    } catch {
        return false;
    }
};

// Function to get the appropriate token based on the request
const getAuthToken = (config) => {
    // For admin endpoints or admin pages, try admin token first
    const isAdminPath = config.url.startsWith('/admin/') || window.location.pathname.startsWith('/admin/');
    
    if (isAdminPath) {
        const adminToken = localStorage.getItem('adminAccessToken');
        if (!adminToken) {
            console.log('No admin token found for admin path');
            return null;
        }
        if (!isAdminSession(adminToken)) {
            console.log('Token is not an admin token');
            return null;
        }
        return adminToken;
    }
    
    // For user endpoints, use user token
    return localStorage.getItem(ACCESS_TOKEN);
};

// Request interceptor
api.interceptors.request.use(
    (config) => {
        // Check if the endpoint requires authentication
        const isPublicEndpoint = publicEndpoints.some(endpoint => 
            config.url === endpoint || config.url.startsWith('/auth/jwt/')
        );

        if (!isPublicEndpoint) {
            const token = getAuthToken(config);
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // If the error is 401 and we haven't retried yet
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                // Determine which refresh token to use based on the endpoint
                const isAdminPath = originalRequest.url.startsWith('/admin/') || window.location.pathname.startsWith('/admin/');
                const refreshToken = isAdminPath 
                    ? localStorage.getItem('adminRefreshToken')
                    : localStorage.getItem(REFRESH_TOKEN);

                if (refreshToken) {
                    const response = await api.post('/auth/jwt/refresh/', {
                        refresh: refreshToken
                    });

                    if (response.data.access) {
                        // Store the new access token in the appropriate place
                        if (isAdminPath) {
                            localStorage.setItem('adminAccessToken', response.data.access);
                        } else {
                            localStorage.setItem(ACCESS_TOKEN, response.data.access);
                        }
                        
                        // Update the failed request's Authorization header
                        originalRequest.headers.Authorization = `Bearer ${response.data.access}`;
                        
                        // Retry the original request
                        return api(originalRequest);
                    }
                }
            } catch (refreshError) {
                console.error('Token refresh failed:', refreshError);
                // If refresh fails, redirect to appropriate login page
                const isAdminPath = window.location.pathname.startsWith('/admin/');
                if (isAdminPath) {
                    // Clear admin tokens
                    localStorage.removeItem('adminAccessToken');
                    localStorage.removeItem('adminRefreshToken');
                    localStorage.removeItem('isAdmin');
                    localStorage.removeItem('adminUsername');
                }
                window.location.href = isAdminPath ? '/admin' : '/';
            }
        }

        return Promise.reject(error);
    }
);

export default api;