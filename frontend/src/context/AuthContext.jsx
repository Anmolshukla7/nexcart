import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, userApi } from '../api/services';
import { tokenStorage } from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => tokenStorage.getUser());
  const [loading, setLoading] = useState(() => Boolean(tokenStorage.getAccessToken()));
  const queryClient = useQueryClient();

  const syncProfile = useCallback(async () => {
    if (!tokenStorage.getAccessToken()) {
      setLoading(false);
      return;
    }
    try {
      const profile = await userApi.getProfile();
      setUser(profile);
      tokenStorage.setSession({ user: profile });
    } catch {
      tokenStorage.clearSession();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncProfile();
  }, [syncProfile]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener('nexcart:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('nexcart:unauthorized', handleUnauthorized);
  }, [queryClient]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    tokenStorage.setSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    return data;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    tokenStorage.setSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try {
      if (tokenStorage.getAccessToken()) {
        await authApi.logout();
      }
    } catch {
      // ignore logout network errors
    } finally {
      tokenStorage.clearSession();
      setUser(null);
      queryClient.clear();
    }
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    tokenStorage.setSession({ user: updatedUser });
  };

  const isAuthenticated = Boolean(user);
  const isAdmin = Boolean(user?.roles?.includes('ROLE_ADMIN'));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated,
        isAdmin,
        login,
        register,
        logout,
        updateUserState,
        syncProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
