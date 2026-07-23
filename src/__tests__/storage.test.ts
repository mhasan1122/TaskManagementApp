import AsyncStorage from '@react-native-async-storage/async-storage';
import { storage } from '../services/storage';
import { Task, Category } from '../types';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(() => Promise.resolve()),
  getItem: jest.fn(() => Promise.resolve(null)),
  multiRemove: jest.fn(() => Promise.resolve()),
}));

describe('storage service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('saves and loads tasks correctly', async () => {
    const tasks: Task[] = [
      {
        id: '1',
        title: 'Task A',
        description: 'Description A',
        category_id: 'cat-1',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-20T10:00:00Z',
        starred: true,
      },
    ];

    await storage.saveTasks(tasks);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'task_manager_tasks_cache',
      JSON.stringify(tasks)
    );

    // Mock getItem to return tasks
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(tasks));

    const loadedTasks = await storage.loadTasks();
    expect(loadedTasks).toEqual(tasks);
    expect(AsyncStorage.getItem).toHaveBeenCalledWith('task_manager_tasks_cache');
  });

  test('returns empty array when tasks are missing in cache', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);

    const loadedTasks = await storage.loadTasks();
    expect(loadedTasks).toEqual([]);
  });

  test('saves and loads categories correctly', async () => {
    const categories: Category[] = [{ id: 'cat-1', name: 'Work', created_at: '2026-07-20T10:00:00Z' }];

    await storage.saveCategories(categories);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'task_manager_categories_cache',
      JSON.stringify(categories)
    );

    // Mock getItem to return categories
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(categories));

    const loadedCategories = await storage.loadCategories();
    expect(loadedCategories).toEqual(categories);
  });

  test('saves and loads last refreshed timestamp', async () => {
    const timestamp = '2026-07-23T10:00:00Z';

    await storage.saveLastRefreshed(timestamp);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith('task_manager_last_refreshed_cache', timestamp);

    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(timestamp);

    const loadedTimestamp = await storage.loadLastRefreshed();
    expect(loadedTimestamp).toBe(timestamp);
  });
});
