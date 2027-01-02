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
  sync_task_deadlines?: boolean;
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
  categories?: Category[];
}

export interface TaskInput {
  category_id: number;
  category_ids?: number[];
  title: string;
  description: string | null;
  deadline: string;
  priority: Priority;
  status: Status;
  reminder_at: string | null;
}

export interface TaskFilters {
  type?: CategoryType;
  category_id?: number;
  status?: Status;
  search?: string;
}

export interface PickedPhoto {
  uri: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png';
  width?: number;
  height?: number;
}

const CATEGORY_TYPE_RANK: Record<CategoryType, number> = {
  departemen: 0,
  divisi: 1,
  program_kerja: 2,
  timeline_proker: 3,
};

const FALLBACK_CATEGORY_COLOR: Record<CategoryType, string> = {
  departemen: '#0E213D',
  divisi: '#541320',
  program_kerja: '#8F6D2E',
  timeline_proker: '#A30B2E',
};

/**
 * Mengambil daftar lengkap kategori yang tertaut ke tugas secara terurut.
 * Tetap kompatibel dengan respons backend lama yang hanya mengirim 1 category_id.
 */
export function getTaskCategories(task: Task): Category[] {
  if (Array.isArray(task.categories) && task.categories.length > 0) {
    return [...task.categories].sort(
      (a, b) => (CATEGORY_TYPE_RANK[a.type] ?? 99) - (CATEGORY_TYPE_RANK[b.type] ?? 99)
    );
  }

  if (task.category_id && task.category_name && task.category_type) {
    return [
      {
        id: task.category_id,
        name: task.category_name,
        type: task.category_type,
        color_hex: FALLBACK_CATEGORY_COLOR[task.category_type] ?? '#0E213D',
        start_date: null,
        end_date: null,
      },
    ];
  }

  return [];
}
