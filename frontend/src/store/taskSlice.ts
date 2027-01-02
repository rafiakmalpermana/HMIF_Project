import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api, errorMessage } from '../api';
import { getTaskCategories, type Category, type Task, type TaskFilters, type TaskInput } from '../types';
import { logout } from './authSlice';
import { removeCategory, updateCategory } from './categorySlice';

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

function stripCategoryFromTask(task: Task, removedCategoryId: number): Task {
  const existing = getTaskCategories(task);
  if (!existing.some((c) => c.id === removedCategoryId)) return task;

  const remaining = existing.filter((c) => c.id !== removedCategoryId);
  if (remaining.length === 0) {
    return { ...task, categories: [] };
  }

  const primary = remaining[0];
  return {
    ...task,
    category_id: primary.id,
    category_name: primary.name,
    category_type: primary.type,
    categories: remaining,
  };
}

function replaceCategoryInTask(task: Task, updated: Category): Task {
  const existing = getTaskCategories(task);
  if (!existing.some((c) => c.id === updated.id)) return task;

  const nextCategories = existing.map((c) => (c.id === updated.id ? updated : c));
  const sorted = getTaskCategories({ ...task, categories: nextCategories });
  const primary = sorted[0];

  return {
    ...task,
    category_id: primary ? primary.id : task.category_id,
    category_name: primary ? primary.name : task.category_name,
    category_type: primary ? primary.type : task.category_type,
    categories: sorted,
  };
}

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
  reducers: {
    syncTask(state, action: PayloadAction<Task>) {
      const updated = action.payload;
      if (state.current?.id === updated.id) {
        state.current = updated;
      }
      const idx = state.items.findIndex((task) => task.id === updated.id);
      if (idx >= 0) {
        state.items[idx] = updated;
      }
    },
  },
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
      .addCase(createTask.fulfilled, (state, action) => {
        if (!state.items.some((task) => task.id === action.payload.id)) {
          state.items.unshift(action.payload);
        }
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        state.current = action.payload;
        const idx = state.items.findIndex((task) => task.id === action.payload.id);
        if (idx >= 0) {
          state.items[idx] = action.payload;
        }
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.items = state.items.filter((task) => task.id !== action.payload.id);
        if (state.current?.id === action.payload.id) {
          state.current = null;
        }
      })
      .addCase(updateCategory.fulfilled, (state, action) => {
        state.items = state.items.map((task) => replaceCategoryInTask(task, action.payload));
        if (state.current) {
          state.current = replaceCategoryInTask(state.current, action.payload);
        }
      })
      .addCase(removeCategory.fulfilled, (state, action) => {
        const deletedCategoryId = action.payload.id;
        const removedTaskIds = new Set(action.payload.deleted_task_ids);
        state.items = state.items
          .filter((task) => !removedTaskIds.has(task.id))
          .map((task) => stripCategoryFromTask(task, deletedCategoryId));

        if (state.current) {
          if (removedTaskIds.has(state.current.id)) {
            state.current = null;
          } else {
            state.current = stripCategoryFromTask(state.current, deletedCategoryId);
          }
        }
      })
      .addCase(logout.pending, () => initialState);
  },
});

export const { syncTask } = taskSlice.actions;
export default taskSlice.reducer;
