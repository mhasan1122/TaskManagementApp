import AsyncStorage from '@react-native-async-storage/async-storage';
import { Task, Category } from '../types';

const KEYS = {
  TASKS: 'task_manager_tasks_cache',
  CATEGORIES: 'task_manager_categories_cache',
  LAST_REFRESHED: 'task_manager_last_refreshed_cache',
};

export const storage = {
  async saveTasks(tasks: Task[]): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.TASKS, JSON.stringify(tasks));
    } catch (error) {
      console.error('Error saving tasks to AsyncStorage:', error);
    }
  },

  async loadTasks(): Promise<Task[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.TASKS);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error loading tasks from AsyncStorage:', error);
      return [];
    }
  },

  async saveCategories(categories: Category[]): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.CATEGORIES, JSON.stringify(categories));
    } catch (error) {
      console.error('Error saving categories to AsyncStorage:', error);
    }
  },

  async loadCategories(): Promise<Category[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.CATEGORIES);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error loading categories from AsyncStorage:', error);
      return [];
    }
  },

  async saveLastRefreshed(timestamp: string): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.LAST_REFRESHED, timestamp);
    } catch (error) {
      console.error('Error saving last refreshed to AsyncStorage:', error);
    }
  },

  async loadLastRefreshed(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(KEYS.LAST_REFRESHED);
    } catch (error) {
      console.error('Error loading last refreshed from AsyncStorage:', error);
      return null;
    }
  },

  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([KEYS.TASKS, KEYS.CATEGORIES, KEYS.LAST_REFRESHED]);
    } catch (error) {
      console.error('Error clearing AsyncStorage:', error);
    }
  },
};
