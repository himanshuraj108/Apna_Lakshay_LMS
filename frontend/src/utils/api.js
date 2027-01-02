import axios from 'axios';

export const BASE_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
const API_URL = `${BASE_URL}/api`;

// Create axios instance
const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Request interceptor to add auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token && !config.url.includes('public')) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        if (config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor to handle errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Handle Simulated System Crash
        // Handle Server Maintenance (503)
        if (error.response?.status === 503 || (error.response?.status === 500 && error.response?.data?.maintenanceMode)) {
            if (window.location.pathname !== '/maintenance') {
                window.location.href = '/maintenance';
            }
            return Promise.reject(error);
        }

        // An incorrect app PIN is a retryable form error. An expired session still redirects.
        if (error.config?.url === '/student/pin/verify' && error.response?.data?.message === 'Incorrect PIN') {
            return Promise.reject(error);
        }
        if (error.response?.status === 401 && !error.config.url.includes('public')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export const getDeterministicAvatar = (id, gender) => {
    if (!id) return '/uploads/avatars/avatar1.svg';
    const str = String(id);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash += str.charCodeAt(i);
    }
    const index = (hash % 10) + 1;
    const g = (gender || '').toLowerCase() || 'male';
    if (g === 'female') {
        return `/uploads/avatars/avatar_female${index}.svg`;
    } else if (g === 'other') {
        return hash % 2 === 0 
            ? `/uploads/avatars/avatar_female${index}.svg` 
            : `/uploads/avatars/avatar_male${index}.svg`;
    } else {
        return `/uploads/avatars/avatar_male${index}.svg`;
    }
};

export default api;
