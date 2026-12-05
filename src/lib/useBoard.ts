import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { between } from './format'
import { useDialogs } from '../components/dialogs'
import type { Status, Task, TaskFields } from './types'
import { TASK_SELECT } from './types'

export function useBoard(boardId: string | undefined) {
  const { toast } = useDialogs()
  const [statuses, setStatuses] = useState<Status[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loaded, setLoaded] = useState(false)
  const tasksRef = useRef<Task[]>([])
  tasksRef.current = tasks
  // While dragging, live reloads would yank the card out of the user's hand
  const dragging = useRef(false)

  const load = useCallback(async () => {
    if (!boardId) return
    const [s, t] = await Promise.all([
      supabase.from('statuses').select('*').eq('board_id', boardId).order('position'),
      supabase.from('tasks').select(TASK_SELECT).eq('board_id', boardId).is('archived_at', null).order('position'),
    ])
    setStatuses(s.data ?? [])
    setTasks((t.data as Task[]) ?? [])
    setLoaded(true)
  }, [boardId])

  useEffect(() => {
    setLoaded(false)
    setTasks([])
    setStatuses([])
    load()
  }, [load])

  // Live sync: teammates' changes arrive within a moment
  useEffect(() => {
    if (!boardId) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => { if (!dragging.current) load() }, 350)
    }
    const ch = supabase.channel(`board-${boardId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `board_id=eq.${boardId}` }, soon)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'tasks' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'statuses', filter: `board_id=eq.${boardId}` }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_assignees' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'checklist_items' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_dates' }, soon)
      .subscribe()
    const onFocus = () => soon()
    window.addEventListener('focus', onFocus)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
      supabase.removeChannel(ch)
    }
  }, [boardId, load])

  const refreshTask = useCallback(async (id: string) => {
    const { data } = await supabase.from('tasks').select(TASK_SELECT).eq('id', id).maybeSingle()
    setTasks((ts) => {
      if (!data || data.board_id !== boardId || data.archived_at) return ts.filter((t) => t.id !== id)
      return ts.some((t) => t.id === id) ? ts.map((t) => (t.id === id ? (data as Task) : t)) : [...ts, data as Task]
    })
  }, [boardId])

  // Optimistic: show the change at once, then sync with the server's row
  // (the server fills completed_at when a task enters a "done" status)
  const updateTask = useCallback(async (id: string, patch: Partial<TaskFields>) => {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    const { error } = await supabase.from('tasks').update(patch).eq('id', id)
    if (error) toast(`Kaydedilemedi: ${error.message}`, { kind: 'error' })
    refreshTask(id)
  }, [refreshTask, toast])

  // The card appears immediately with a temporary id, replaced by the real row
  const createTask = useCallback(async (statusId: string, title: string) => {
    if (!boardId) return
    const last = tasksRef.current.filter((t) => t.status_id === statusId).sort((a, b) => a.position - b.position).at(-1)
    const position = between(last?.position)
    const tmpId = `tmp-${crypto.randomUUID()}`
    const draft: Task = {
      id: tmpId, board_id: boardId, status_id: statusId, title, position, description: null,
      due_date: null, completed_at: null, priority: null, archived_at: null,
      created_by: null, created_at: new Date().toISOString(),
      task_assignees: [], checklist_items: [], comments: [], task_dates: [],
    }
    tasksRef.current = [...tasksRef.current, draft]
    setTasks((ts) => [...ts, draft])
    const { data, error } = await supabase.from('tasks')
      .insert({ board_id: boardId, status_id: statusId, title, position })
      .select(TASK_SELECT).single()
    setTasks((ts) => (error || !data ? ts.filter((t) => t.id !== tmpId) : ts.map((t) => (t.id === tmpId ? (data as Task) : t))))
    if (error) toast(`Eklenemedi: ${error.message}`, { kind: 'error' })
  }, [boardId, toast])

  const restore = useCallback(async (snap: unknown) => {
    const { error } = await supabase.rpc('restore_task', { snap })
    if (error) toast(`Geri alınamadı: ${error.message}`, { kind: 'error' })
    load()
  }, [load, toast])

  // Deleted on the server right away; the server hands back a snapshot of the
  // task with its checklist, comments, people and dates, and "Geri al" writes
  // that snapshot back with the same ids.
  const deleteTask = useCallback(async (id: string) => {
    const task = tasksRef.current.find((t) => t.id === id)
    setTasks((ts) => ts.filter((t) => t.id !== id))
    const { data: snap, error } = await supabase.rpc('delete_task', { task: id })
    if (error) {
      if (task) setTasks((ts) => [...ts, task])
      return toast(`Silinemedi: ${error.message}`, { kind: 'error' })
    }
    toast(`"${snap?.task?.title ?? task?.title}" silindi.`, {
      action: { label: 'Geri al', run: () => restore(snap) },
    })
  }, [restore, toast])

  // Archive: off the board, still in the database, back from the Arşiv list
  const setArchived = useCallback(async (ids: string[], archived: boolean) => {
    if (!ids.length) return
    if (archived) setTasks((ts) => ts.filter((t) => !ids.includes(t.id)))
    const { error } = await supabase.from('tasks')
      .update({ archived_at: archived ? new Date().toISOString() : null }).in('id', ids)
    if (error) {
      toast(`Kaydedilemedi: ${error.message}`, { kind: 'error' })
      return load()
    }
    if (!archived) return load()
    const one = ids.length === 1 ? tasksRef.current.find((t) => t.id === ids[0]) : undefined
    toast(one ? `"${one.title}" arşivlendi.` : `${ids.length} görev arşivlendi.`, {
      action: { label: 'Geri al', run: () => setArchived(ids, false) },
    })
  }, [load, toast])

  const setAssignees = useCallback(async (taskId: string, ids: string[]) => {
    setTasks((ts) => ts.map((t) => (t.id === taskId ? { ...t, task_assignees: ids.map((profile_id) => ({ profile_id })) } : t)))
    // Diff, not delete-all + insert: quick successive clicks must not collide
    const del = supabase.from('task_assignees').delete().eq('task_id', taskId)
    await (ids.length ? del.not('profile_id', 'in', `(${ids.join(',')})`) : del)
    if (ids.length) await supabase.from('task_assignees').upsert(
      ids.map((profile_id) => ({ task_id: taskId, profile_id })), { ignoreDuplicates: true })
    refreshTask(taskId)
  }, [refreshTask])

  // Move to another board: same-named status there, else first of the same
  // group, else its first status; goes to the bottom of that column
  const moveToBoard = useCallback(async (task: Task, targetBoardId: string, targetName: string) => {
    const { data: target } = await supabase.from('statuses').select('*').eq('board_id', targetBoardId).order('position')
    const current = statuses.find((s) => s.id === task.status_id)
    const list = (target ?? []) as Status[]
    const dest = list.find((s) => s.name === current?.name)
      ?? list.find((s) => s.category === current?.category) ?? list[0]
    if (!dest) return toast('Hedef panoda hiç durum yok.', { kind: 'error' })
    const { data: last } = await supabase.from('tasks').select('position').eq('status_id', dest.id)
      .order('position', { ascending: false }).limit(1)
    const { error } = await supabase.from('tasks').update({
      board_id: targetBoardId, status_id: dest.id, position: between(last?.[0]?.position),
    }).eq('id', task.id)
    if (error) return toast(`Taşınamadı: ${error.message}`, { kind: 'error' })
    setTasks((ts) => ts.filter((t) => t.id !== task.id))
    toast(`"${task.title}" → ${targetName} / ${dest.name}`)
  }, [statuses, toast])

  return {
    statuses, tasks, loaded, setTasks, load, refreshTask, dragging,
    updateTask, createTask, deleteTask, setArchived, setAssignees, moveToBoard,
  }
}

export type BoardApi = ReturnType<typeof useBoard>
