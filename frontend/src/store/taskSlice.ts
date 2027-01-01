import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, errorMessage } from '../api';
import type { Task, TaskFilters, TaskInput } from '../types';
import { logout } from './authSlice';

interface TaskState {
  items: Task[];
  loading: boolean;
  error: string | null;
  listRequestId: string | null;
  current: Task | null;
  currentError: string | null;
}

const initialState: TaskState = {
  items: [],
  loading: false,
  error: null,
  listRequestId: null,
  current: null,
  currentError: null,
};
type Config = { rejectValue: string };

const guard = async <T>(run: () => Promise<T>, reject: (message: string) => unknown) => {
  try {
    return await run();
  } catch (error) {
    return reject(errorMessage(error)) as never;
  }
};

export const fetchTasks = createAsyncThunk<Task[], TaskFilters, Config>('tasks/fetch', (filters, t) =>
  guard(() => api.tasks(filters), t.rejectWithValue)
);
export const fetchTask = createAsyncThunk<Task, number, Config>('tasks/fetchOne', (id, t) =>
  guard(() => api.task(id), t.rejectWithValue)
);
export const createTask = createAsyncThunk<Task, TaskInput, Config>('tasks/create', (body, t) =>
  guard(() => api.createTask(body), t.rejectWithValue)
);
export const updateTask = createAsyncThunk<Task, { id: number; body: Partial<TaskInput> }, Config>(
  'tasks/update',
  ({ id, body }, t) => guard(() => api.updateTask(id, body), t.rejectWithValue)
);
export const deleteTask = createAsyncThunk<{ id: number }, number, Config>('tasks/delete', (id, t) =>
  guard(() => api.deleteTask(id), t.rejectWithValue)
);

const taskSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.listRequestId = action.meta.requestId;
      })
      // Abaikan jawaban lama ketika filter/pencarian sudah berubah.
      .addCase(fetchTasks.fulfilled, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.items = [];
        state.error = action.payload ?? 'Gagal memuat tugas';
      })
      .addCase(fetchTask.pending, (state, action) => {
        state.currentError = null;
        if (state.current?.id !== action.meta.arg) state.current = null;
      })
      .addCase(fetchTask.fulfilled, (state, action) => {
        state.current = action.payload;
      })
      .addCase(fetchTask.rejected, (state, action) => {
        state.current = null;
        state.currentError = action.payload ?? 'Gagal memuat tugas';
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        state.current = action.payload;
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.items = state.items.filter((task) => task.id !== action.payload.id);
      })
      .addCase(logout.pending, () => initialState);
  },
});

export default taskSlice.reducer;
