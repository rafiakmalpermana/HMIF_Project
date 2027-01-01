export type CategoryType = 'departemen' | 'divisi' | 'program_kerja' | 'timeline_proker';
export type Priority = 'low' | 'medium' | 'high';
export type Status = 'todo' | 'in_progress' | 'done';

export interface User {
  id: number;
  name: string;
  nim: string | null;
  email: string;
}

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  color_hex: string;
  start_date: string | null;
  end_date: string | null;
}

export interface CategoryInput {
  name: string;
  type: CategoryType;
  start_date?: string | null;
  end_date?: string | null;
}

export interface Task {
  id: number;
  category_id: number;
  title: string;
  description: string | null;
  deadline: string; // 'YYYY-MM-DD HH:mm:ss' (waktu lokal)
  priority: Priority;
  status: Status;
  photo_name: string | null;
  reminder_at: string | null;
  category_name: string;
  category_type: CategoryType;
}

export interface TaskInput {
  category_id: number;
  title: string;
  description: string | null;
  deadline: string;
  priority: Priority;
  status: Status;
  reminder_at: string | null;
}

export interface TaskFilters {
  type?: CategoryType;
  status?: Status;
  search?: string;
}

export interface PickedPhoto {
  uri: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png';
}