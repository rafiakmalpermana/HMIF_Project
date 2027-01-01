import axios from 'axios';
import { Platform } from 'react-native';
import type { Category, CategoryInput, PickedPhoto, Task, TaskFilters, TaskInput, User } from './types';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api').replace(/\/+$/, '');

const http = axios.create({ baseURL: API_URL, timeout: 15000 });

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setToken = (value: string | null) => {
  token = value;
};
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};
export const authHeaders = (): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

http.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(undefined, (error) => {
  if (token && error.response?.status === 401 && error.config?.headers?.Authorization === `Bearer ${token}`) {
    onUnauthorized?.();
  }
  return Promise.reject(error);
});

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.response) return error.response.data?.message ?? `Server error (${error.response.status})`;
    return `Tidak dapat terhubung ke backend di ${API_URL}. Pastikan server aktif dan alamatnya benar.`;
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan';
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

const unwrap = async <T>(request: Promise<{ data: Envelope<T> }>): Promise<T> => (await request).data.data;

export const api = {
  register: (body: { name: string; nim: string; email: string; password: string }) =>
    unwrap<{ user: User }>(http.post('/auth/register', body)),
  login: (email: string, password: string) =>
    unwrap<{ token: string; user: User }>(http.post('/auth/login', { email, password })),
  me: () => unwrap<{ user: User }>(http.get('/auth/me')),

  categories: () => unwrap<Category[]>(http.get('/categories')),
  createCategory: (body: CategoryInput) => unwrap<Category>(http.post('/categories', body)),
  updateCategory: (id: number, body: Partial<CategoryInput>) => unwrap<Category>(http.put(`/categories/${id}`, body)),
  deleteCategory: (id: number) =>
    unwrap<{ id: number; deleted_task_ids: number[] }>(http.delete(`/categories/${id}`)),

  tasks: (filters: TaskFilters = {}) => unwrap<Task[]>(http.get('/tasks', { params: filters })),
  task: (id: number) => unwrap<Task>(http.get(`/tasks/${id}`)),
  createTask: (body: TaskInput) => unwrap<Task>(http.post('/tasks', body)),
  updateTask: (id: number, body: Partial<TaskInput>) => unwrap<Task>(http.put(`/tasks/${id}`, body)),
  deleteTask: (id: number) => unwrap<{ id: number }>(http.delete(`/tasks/${id}`)),

  uploadPhoto: async (id: number, photo: PickedPhoto) => {
    const form = new FormData();
    if (Platform.OS === 'web') {
      const response = await fetch(photo.uri);
      const blob = await response.blob();
      form.append('photo', blob, photo.name);
      return unwrap<Task>(http.post(`/tasks/${id}/photo`, form, { timeout: 60000 }));
    }

    form.append('photo', { uri: photo.uri, name: photo.name, type: photo.mimeType } as unknown as Blob);
    return unwrap<Task>(
      http.post(`/tasks/${id}/photo`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
    );
  },
  photoUrl: (task: Pick<Task, 'id' | 'photo_name'>) =>
    `${API_URL}/tasks/${task.id}/photo?v=${encodeURIComponent(task.photo_name ?? '')}`,
};