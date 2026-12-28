import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import api, { setUnauthorizedHandler } from '../services/api';
import { cancelAllReminderNotificationsAsync } from '../services/notifications';
import * as Storage from '../utils/storage';

export interface User {
    id: number;
    email: string;
    username: string;
    full_name?: string | null;
    picture?: string | null;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    signIn: (idToken: string) => Promise<void>;
    signOut: () => Promise<void>;
    updateUserPicture: (picture: string | null) => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const signOut = useCallback(async () => {
        try {
            await cancelAllReminderNotificationsAsync();
            await Storage.deleteItem('token');
            setUser(null);
        } catch (e) {
            console.error('Sign out failed', e);
        }
    }, []);

    useEffect(() => {
        setUnauthorizedHandler(signOut);
        return () => {
            setUnauthorizedHandler(null);
        };
    }, [signOut]);

    useEffect(() => {
        loadUser();
    }, []);

    const loadUser = async () => {
        try {
            const token = await Storage.getItem('token');
            if (token) {
                // Token exists, fetch user details
                const response = await api.get('/auth/me');
                setUser(response.data);

                // Opportunistically roll the session forward in the background
                void api
                    .post<{ access_token?: string }>('/auth/refresh')
                    .then(async (refreshResponse) => {
                        const freshToken = refreshResponse.data?.access_token;
                        if (freshToken) {
                            await Storage.setItem('token', freshToken);
                        }
                    })
                    .catch(() => {
                        // Best-effort refresh; ignore errors (e.g. older backend without /auth/refresh)
                    });
            }
        } catch (e) {
            console.log('Failed to load user', e);
            if (axios.isAxiosError(e) && e.response?.status === 401) {
                await Storage.deleteItem('token');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const signIn = async (idToken: string) => {
        try {
            setIsLoading(true);
            const response = process.env.EXPO_PUBLIC_E2E === 'true' && idToken === 'test-token'
                ? await api.post(
                    '/auth/token',
                    new URLSearchParams({ username: 'testuser', password: 'e2e' }).toString(),
                    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
                )
                : await api.post('/auth/login', { id_token: idToken });
            const { access_token } = response.data;

            await Storage.setItem('token', access_token);

            // Fetch user details immediately
            const meResponse = await api.get('/auth/me');
            setUser(meResponse.data);
            await cancelAllReminderNotificationsAsync();

        } catch (e) {
            console.error('Sign in failed', e);
            throw e;
        } finally {
            setIsLoading(false);
        }
    };

    const updateUserPicture = (picture: string | null) => {
        setUser((prev) => (prev ? { ...prev, picture } : prev));
    };

    const refreshUser = async () => {
        try {
            const token = await Storage.getItem('token');
            if (token) {
                const response = await api.get('/auth/me');
                setUser(response.data);
            }
        } catch (e) {
            console.log('Failed to refresh user', e);
        }
    };

    return (
        <AuthContext.Provider value={{ user, isLoading, signIn, signOut, updateUserPicture, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
};
