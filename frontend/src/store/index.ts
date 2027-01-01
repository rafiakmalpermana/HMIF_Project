import { configureStore } from '@reduxjs/toolkit';
import { setUnauthorizedHandler } from '../api';
import auth, { logout } from './authSlice';
import categories from './categorySlice';
import tasks from './taskSlice';

export const store = configureStore({ reducer: { auth, categories, tasks } });

setUnauthorizedHandler(() => void store.dispatch(logout()));

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
