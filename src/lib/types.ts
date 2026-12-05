export type Category = 'not_started' | 'active' | 'done'

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'not_started', label: 'Aktif değil' },
  { key: 'active', label: 'Aktif' },
  { key: 'done', label: 'Bitti' },
]

export const PRIORITIES: Record<number, { label: string; color: string }> = {
  1: { label: 'Acil', color: '#e5484d' },
  2: { label: 'Yüksek', color: '#f5a524' },
  3: { label: 'Normal', color: '#3b82f6' },
  4: { label: 'Düşük', color: '#8b95a5' },
}

export const PALETTE = [
  '#64748b', '#8b5cf6', '#6366f1', '#3b82f6', '#06b6d4', '#14b8a6',
  '#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444', '#ec4899',
]

export type Profile = { id: string; username: string; full_name: string | null; avatar_url?: string | null }
export type SignupRequest = { id: string; username: string; full_name: string; created_at: string }
export type Space = { id: string; name: string; color: string; position: number }
export type Board = { id: string; space_id: string; name: string; position: number }
export type Status = {
  id: string
  board_id: string
  name: string
  color: string
  category: Category
  position: number
}

// Editable task columns
export type TaskFields = {
  board_id: string
  status_id: string
  title: string
  description: string | null
  due_date: string | null
  completed_at: string | null
  priority: number | null
  position: number
}

export type Task = TaskFields & {
  id: string
  created_by: string | null
  created_at: string
  archived_at: string | null
  // embedded relations
  task_assignees: { profile_id: string }[]
  checklist_items: { id: string; done: boolean }[]
  comments: { count: number }[]
  task_dates: { id: string; label: string; date: string }[]
}

export const TASK_SELECT =
  '*, task_assignees(profile_id), checklist_items(id, done), comments(count), task_dates(id, label, date)'

export type ChecklistItem = { id: string; task_id: string; body: string; done: boolean; position: number }
export type TaskDate = { id: string; task_id: string; label: string; date: string }
export type Comment = { id: string; task_id: string; author_id: string | null; body: string; created_at: string }
