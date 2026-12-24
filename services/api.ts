import axios from 'axios';
import * as Storage from '../utils/storage';

let unauthorizedHandler: (() => void | Promise<void>) | null = null;
let unauthorizedInFlight: Promise<void> | null = null;

export function setUnauthorizedHandler(
    handler: (() => void | Promise<void>) | null
): void {
    unauthorizedHandler = handler;
}

const api = axios.create({
    baseURL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080',
    headers: {
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use(async (config) => {
    const token = await Storage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error?.response?.status === 401) {
            const normalizedPath = (error.config?.url ?? '')
                .split('?')[0]
                .replace(/^https?:\/\/[^/]+/i, '')
                .replace(/^\/+/, '');
            const isAuthLoginRequest =
                normalizedPath === 'auth/login' || normalizedPath === 'auth/token';

            if (!isAuthLoginRequest && unauthorizedHandler && !unauthorizedInFlight) {
                const handler = unauthorizedHandler;
                unauthorizedInFlight = Promise.resolve()
                    .then(() => handler())
                    .catch((handlerError) => {
                        console.error('Unauthorized handler failed', handlerError);
                    })
                    .finally(() => {
                        unauthorizedInFlight = null;
                    });
            }
        }
        return Promise.reject(error);
    }
);

export default api;
