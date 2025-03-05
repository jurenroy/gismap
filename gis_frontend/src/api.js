import axios from "axios";
import { ACCESS_TOKEN, REFRESH_TOKEN } from "./constants";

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

// Request interceptor
api.interceptors.request.use(
    (config) => {
        // Check if the endpoint requires authentication
        const isPublicEndpoint = publicEndpoints.some(endpoint => 
            config.url === endpoint
        );

        // Always add Authorization header if token exists, unless it's a public endpoint
        const token = localStorage.getItem(ACCESS_TOKEN);
        if (token && !isPublicEndpoint) {
            config.headers.Authorization = `JWT ${token}`;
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
                // Try to refresh the token
                const refreshToken = localStorage.getItem(REFRESH_TOKEN) || localStorage.getItem('staffRefreshToken');
                if (refreshToken) {
                    const response = await api.post('/auth/jwt/refresh/', {
                        refresh: refreshToken
                    });

                    if (response.data.access) {
                        localStorage.setItem(ACCESS_TOKEN, response.data.access);
                        localStorage.setItem('staffAccessToken', response.data.access); // Update both token locations
                        
                        // Update the failed request's Authorization header
                        originalRequest.headers.Authorization = `JWT ${response.data.access}`;
                        
                        // Retry the original request
                        return api(originalRequest);
                    }
                }
            } catch (refreshError) {
                console.error('Token refresh failed:', refreshError);
            }
        }

        return Promise.reject(error);
    }
);

export default api;