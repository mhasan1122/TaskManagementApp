import { create } from 'zustand';
import { TaskState, Task, Category } from '../types';
import { supabase } from '../services/supabase';
import { storage } from '../services/storage';

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  categories: [],
  lastRefreshed: null,
  isOffline: false,
  isLoading: false,
  error: null,

  loadFromCache: async () => {
    const cachedTasks = await storage.loadTasks();
    const cachedCategories = await storage.loadCategories();
    const cachedLastRefreshed = await storage.loadLastRefreshed();
    set({
      tasks: cachedTasks,
      categories: cachedCategories,
      lastRefreshed: cachedLastRefreshed,
    });
  },

  fetchData: async () => {
    set({ isLoading: true, error: null });
    try {
      // First, load from cache if state is currently empty to ensure instant display
      if (get().tasks.length === 0 && get().categories.length === 0) {
        await get().loadFromCache();
      }

      if (get().isOffline) {
        set({ isLoading: false });
        return;
      }

      // Fetch from Supabase
      const { data: categoriesData, error: catError } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true });

      if (catError) throw catError;

      const { data: tasksData, error: taskError } = await supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false });

      if (taskError) throw taskError;

      const currentTasks = get().tasks;

      // Merge remote tasks with local tasks to preserve "starred" flag
      const mergedTasks: Task[] = (tasksData || []).map((remoteTask: any) => {
        const localTask = currentTasks.find((t) => t.id === remoteTask.id);
        return {
          id: remoteTask.id,
          title: remoteTask.title,
          description: remoteTask.description,
          category_id: remoteTask.category_id,
          is_completed: remoteTask.is_completed,
          due_date: remoteTask.due_date,
          created_at: remoteTask.created_at,
          starred: localTask ? !!localTask.starred : false,
        };
      });

      const refreshTime = new Date().toISOString();

      // Update cache
      await storage.saveCategories(categoriesData || []);
      await storage.saveTasks(mergedTasks);
      await storage.saveLastRefreshed(refreshTime);

      set({
        categories: categoriesData || [],
        tasks: mergedTasks,
        lastRefreshed: refreshTime,
        isLoading: false,
      });
    } catch (err: any) {
      console.error('Error fetching data from remote:', err);
      // Keep showing cached data, just report error or reset loading
      set({
        error: err.message || 'Failed to refresh data',
        isLoading: false,
      });
    }
  },

  createCategory: async (name: string) => {
    if (get().isOffline) {
      throw new Error('Cannot create categories while offline.');
    }
    const { data, error } = await supabase
      .from('categories')
      .insert([{ name }])
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    const newCategory: Category = data;
    const updatedCategories = [...get().categories, newCategory];

    // Update state and cache
    set({ categories: updatedCategories });
    await storage.saveCategories(updatedCategories);

    return newCategory;
  },

  createTask: async (taskDetails) => {
    if (get().isOffline) {
      throw new Error('Cannot create tasks while offline.');
    }
    const { data, error } = await supabase
      .from('tasks')
      .insert([
        {
          title: taskDetails.title,
          description: taskDetails.description,
          category_id: taskDetails.category_id,
          due_date: taskDetails.due_date,
          is_completed: false,
        },
      ])
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    const newTask: Task = {
      id: data.id,
      title: data.title,
      description: data.description,
      category_id: data.category_id,
      is_completed: data.is_completed,
      due_date: data.due_date,
      created_at: data.created_at,
      starred: false, // Default is local-only unstarred
    };

    const updatedTasks = [newTask, ...get().tasks];

    // Update state and cache
    set({ tasks: updatedTasks });
    await storage.saveTasks(updatedTasks);

    return newTask;
  },

  updateTask: async (id, updates) => {
    if (get().isOffline) {
      throw new Error('Cannot update tasks while offline.');
    }
    // Perform remote write first
    const { error } = await supabase.from('tasks').update(updates).eq('id', id);

    if (error) {
      throw new Error(error.message);
    }

    // Update local state and cache
    const updatedTasks = get().tasks.map((t) => {
      if (t.id === id) {
        return { ...t, ...updates };
      }
      return t;
    });

    set({ tasks: updatedTasks });
    await storage.saveTasks(updatedTasks);
  },

  toggleTaskStarred: async (id) => {
    // Starred is a local-only field, so we write directly to the local store & cache
    const updatedTasks = get().tasks.map((t) => {
      if (t.id === id) {
        return { ...t, starred: !t.starred };
      }
      return t;
    });

    set({ tasks: updatedTasks });
    await storage.saveTasks(updatedTasks);
  },

  deleteTask: async (id) => {
    if (get().isOffline) {
      throw new Error('Cannot delete tasks while offline.');
    }
    const { error } = await supabase.from('tasks').delete().eq('id', id);

    if (error) {
      throw new Error(error.message);
    }

    const updatedTasks = get().tasks.filter((t) => t.id !== id);
    set({ tasks: updatedTasks });
    await storage.saveTasks(updatedTasks);
  },

  deleteCategory: async (id) => {
    if (get().isOffline) {
      throw new Error('Cannot delete categories while offline.');
    }
    const { error } = await supabase.from('categories').delete().eq('id', id);

    if (error) {
      throw new Error(error.message);
    }

    const updatedCategories = get().categories.filter((c) => c.id !== id);
    const updatedTasks = get().tasks.filter((t) => t.category_id !== id);

    set({
      categories: updatedCategories,
      tasks: updatedTasks,
    });

    await storage.saveCategories(updatedCategories);
    await storage.saveTasks(updatedTasks);
  },

  setOfflineStatus: (isOffline) => {
    set({ isOffline });
    if (isOffline) {
      // If we go offline, make sure we show cached data immediately
      get().loadFromCache();
    }
  },
}));
