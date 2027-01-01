import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import axios from 'axios';
import { api, errorMessage, setToken } from '../api';
import { cancelAllReminders } from '../notifications';
import { clearSession, loadSession, saveSession } from '../session';
import type { User } from '../types';

interface AuthState {
  ready: boolean;
  token: string | null;
  user: User | null;
  loading: boolean;
}

const initialState: AuthState = { ready: false, token: null, user: null, loading: false };

export const logout = createAsyncThunk('auth/logout', async () => {
  setToken(null);
  await Promise.allSettled([clearSession(), cancelAllReminders()]);
});

export const restoreSession = createAsyncThunk('auth/restore', async () => {
  const session = await loadSession();
  if (!session) return null;
  setToken(session.token);
  try {
    const { user } = await api.me();
    return { token: session.token, user };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      setToken(null);
      await clearSession();
      return null;
    }
    return session; // backend mati: tetap masuk, Home menampilkan pesan error
  }
});

export const login = createAsyncThunk<
  { token: string; user: User },
  { email: string; password: string },
  { rejectValue: string }
>('auth/login', async ({ email, password }, { rejectWithValue }) => {
  try {
    const session = await api.login(email, password);
    await saveSession(session);
    setToken(session.token);
    return session;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.ready = true;
        state.token = action.payload?.token ?? null;
        state.user = action.payload?.user ?? null;
      })
      .addCase(restoreSession.rejected, (state) => {
        state.ready = true;
      })
      .addCase(login.pending, (state) => {
        state.loading = true;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.token;
        state.user = action.payload.user;
      })
      .addCase(login.rejected, (state) => {
        state.loading = false;
      })
      .addCase(logout.pending, (state) => {
        state.token = null;
        state.user = null;
      });
  },
});

export default authSlice.reducer;
