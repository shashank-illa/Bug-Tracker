import { type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { AuthContext, type AuthUser } from './AuthContext';
import { queryKeys } from '../lib/queryKeys';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const authQuery = useQuery({
    queryKey: queryKeys.authMe,
    queryFn: async () => {
      try {
        const response = await api.get<{ user: AuthUser }>('/api/auth/me');
        return response.data.user;
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
  const user = authQuery.data ?? null;
  const loading = authQuery.isPending;

  const refreshMe = async () => {
    await authQuery.refetch();
  };

  const login = async (email: string, password: string) => {
    const response = await api.post<{ user: AuthUser }>('/api/auth/login', { email, password });
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    queryClient.setQueryData(queryKeys.authMe, response.data.user);
    return response.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
      queryClient.setQueryData(queryKeys.authMe, null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}
