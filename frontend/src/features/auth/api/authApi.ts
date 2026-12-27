import { httpClient } from '@/shared/api/httpClient';
import type { AuthResponse, LoginRequest, RegisterRequest, UserDto } from '@/shared/types/api';

export const authApi = {
  login: async (payload: LoginRequest): Promise<AuthResponse> => {
    const res = await httpClient.post<AuthResponse>('/auth/login', payload);
    return res.data;
  },

  register: async (payload: RegisterRequest): Promise<AuthResponse> => {
    const res = await httpClient.post<AuthResponse>('/auth/register', payload);
    return res.data;
  },

  me: async (): Promise<UserDto> => {
    const res = await httpClient.get<UserDto>('/auth/me');
    return res.data;
  },

  logout: async (refreshToken: string | null): Promise<void> => {
    await httpClient.post('/auth/logout', { refreshToken });
  },
};
