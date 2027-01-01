import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, errorMessage } from '../api';
import type { Category, CategoryInput } from '../types';
import { logout } from './authSlice';

interface CategoryState {
  items: Category[];
  error: string | null;
}

const initialState: CategoryState = { items: [], error: null };
type Config = { rejectValue: string };

export const fetchCategories = createAsyncThunk<Category[], void, Config>(
  'categories/fetch',
  async (_, { rejectWithValue }) => {
    try {
      return await api.categories();
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  }
);

export const addCategory = createAsyncThunk<Category, CategoryInput, Config>(
  'categories/add',
  async (body, { rejectWithValue }) => {
    try {
      return await api.createCategory(body);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  }
);

export const updateCategory = createAsyncThunk<Category, { id: number; body: Partial<CategoryInput> }, Config>(
  'categories/update',
  async ({ id, body }, { rejectWithValue }) => {
    try {
      return await api.updateCategory(id, body);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  }
);

export const removeCategory = createAsyncThunk<{ id: number; deleted_task_ids: number[] }, number, Config>(
  'categories/remove',
  async (id, { rejectWithValue }) => {
    try {
      return await api.deleteCategory(id);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  }
);

const categorySlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.items = action.payload;
        state.error = null;
      })
      .addCase(fetchCategories.rejected, (state, action) => {
        state.error = action.payload ?? 'Gagal memuat kategori';
      })
      .addCase(addCategory.fulfilled, (state, action) => {
        state.error = null;
        if (!state.items.some((item) => item.id === action.payload.id)) {
          state.items.push(action.payload);
        }
      })
      .addCase(updateCategory.fulfilled, (state, action) => {
        state.error = null;
        const idx = state.items.findIndex((item) => item.id === action.payload.id);
        if (idx >= 0) state.items[idx] = action.payload;
      })
      .addCase(removeCategory.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload.id);
      })
      .addCase(logout.pending, () => initialState);
  },
});

export default categorySlice.reducer;