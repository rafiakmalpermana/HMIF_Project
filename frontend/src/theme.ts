import type { CategoryType, Priority, Status } from './types';

export const colors = {
  navy: '#0E213D',
  gold: '#A98643',
  goldSoft: '#F6ECD8',
  maroon: '#541320',
  crimson: '#A30B2E',
  crimsonSoft: '#FBE8ED',
  cream: '#F4EBDC',
  surface: '#FAFAFA',
  textLight: '#FAFAFA',
  textCream: '#F4EBDC',

  bg: '#F4EBDC',
  card: '#FAFAFA',
  text: '#0E213D',
  muted: '#5C6470',
  border: '#E8DEC8',
  primary: '#0E213D',
  danger: '#A30B2E',
  dangerBg: '#FBE8ED',
};

export const gradients = {
  auth: ['#0E213D', '#541320', '#8A6B38'] as const,
  header: ['#0E213D', '#541320'] as const,
};

export const CATEGORY_TYPE_ORDER: CategoryType[] = [
  'departemen',
  'divisi',
  'program_kerja',
  'timeline_proker',
];

export const typeInfo: Record<CategoryType, { label: string; color: string; bg: string }> = {
  departemen: { label: 'Departemen', color: '#0E213D', bg: '#E6ECF5' },
  divisi: { label: 'Divisi', color: '#541320', bg: '#F4E4E8' },
  program_kerja: { label: 'Program Kerja', color: '#8F6D2E', bg: '#F6ECD8' },
  timeline_proker: { label: 'Timeline Program Kerja', color: '#A30B2E', bg: '#FBE8ED' },
};

export const priorityInfo: Record<Priority, { label: string; color: string }> = {
  low: { label: 'Rendah', color: '#2F6F4E' },
  medium: { label: 'Sedang', color: '#A98643' },
  high: { label: 'Tinggi', color: '#A30B2E' },
};

export const statusInfo: Record<Status, { label: string; color: string }> = {
  todo: { label: 'Belum Dikerjakan', color: '#5C6470' },
  in_progress: { label: 'Dikerjakan', color: '#541320' },
  done: { label: 'Selesai', color: '#2F6F4E' },
};