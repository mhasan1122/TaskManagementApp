import { useTaskStore } from '../store/useTaskStore';
import { supabase } from '../services/supabase';
import { storage } from '../services/storage';

const mockDefaultSupabase = {
  select: jest.fn(() => ({
    order: jest.fn(() => Promise.resolve({ data: [], error: null })),
  })),
  insert: jest.fn(() => ({
    select: jest.fn(() => ({
      single: jest.fn(() => Promise.resolve({ data: {}, error: null })),
    })),
  })),
  update: jest.fn(() => ({
    eq: jest.fn(() => Promise.resolve({ data: null, error: null })),
  })),
  delete: jest.fn(() => ({
    eq: jest.fn(() => Promise.resolve({ data: null, error: null })),
  })),
};

// Mock services
jest.mock('../services/supabase', () => ({
  supabase: {
    from: jest.fn(() => mockDefaultSupabase),
  },
}));

jest.mock('../services/storage', () => ({
  storage: {
    saveTasks: jest.fn(() => Promise.resolve()),
    loadTasks: jest.fn(() => Promise.resolve([])),
    saveCategories: jest.fn(() => Promise.resolve()),
    loadCategories: jest.fn(() => Promise.resolve([])),
    saveLastRefreshed: jest.fn(() => Promise.resolve()),
    loadLastRefreshed: jest.fn(() => Promise.resolve(null)),
  },
}));

describe('useTaskStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (supabase.from as jest.Mock).mockImplementation(() => mockDefaultSupabase);
    useTaskStore.setState({
      tasks: [],
      categories: [],
      lastRefreshed: null,
      isOffline: false,
      isLoading: false,
      error: null,
    });
  });

  test('preserves local-only starred flag across background refresh', async () => {
    // 1. Set current store state with local tasks (one is starred, one is not)
    const initialTasks = [
      {
        id: 'task-1',
        title: 'Task One',
        description: null,
        category_id: 'cat-1',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-20T10:00:00Z',
        starred: true, // Local-only starred
      },
      {
        id: 'task-2',
        title: 'Task Two',
        description: null,
        category_id: 'cat-1',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-21T10:00:00Z',
        starred: false,
      },
    ];

    useTaskStore.setState({ tasks: initialTasks });

    // 2. Mock Supabase returning fresh tasks from the remote server
    const remoteTasks = [
      {
        id: 'task-1',
        title: 'Task One Updated Title',
        description: 'New Description',
        category_id: 'cat-1',
        is_completed: true, // Now completed on remote
        due_date: null,
        created_at: '2026-07-20T10:00:00Z',
      },
      {
        id: 'task-3', // Completely new task
        title: 'Task Three',
        description: null,
        category_id: 'cat-1',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-22T10:00:00Z',
      },
    ];

    (supabase.from as jest.Mock).mockImplementation(((table: string) => {
      if (table === 'tasks') {
        return {
          select: jest.fn(() => ({
            order: jest.fn(() => Promise.resolve({ data: remoteTasks, error: null })),
          })),
        };
      }
      return mockDefaultSupabase;
    }) as any);

    // 3. Trigger background fetch
    await useTaskStore.getState().fetchData();

    // 4. Verify results
    const updatedTasks = useTaskStore.getState().tasks;

    expect(updatedTasks).toHaveLength(2); // Only remote tasks task-1 and task-3 are retained

    // Task 1 should have updated title/status from remote but keep starred = true
    const task1 = updatedTasks.find((t) => t.id === 'task-1');
    expect(task1).toBeDefined();
    expect(task1?.title).toBe('Task One Updated Title');
    expect(task1?.is_completed).toBe(true);
    expect(task1?.starred).toBe(true); // PRESERVED!

    // Task 3 (new) should have starred = false by default
    const task3 = updatedTasks.find((t) => t.id === 'task-3');
    expect(task3).toBeDefined();
    expect(task3?.starred).toBe(false); // Default false

    // Verify cache was updated
    expect(storage.saveTasks).toHaveBeenCalledWith(updatedTasks);
  });

  test('toggles starred flag locally without remote calls', async () => {
    const initialTasks = [
      {
        id: 'task-1',
        title: 'Task One',
        description: null,
        category_id: 'cat-1',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-20T10:00:00Z',
        starred: false,
      },
    ];
    useTaskStore.setState({ tasks: initialTasks });

    // Toggle starred
    await useTaskStore.getState().toggleTaskStarred('task-1');

    // Check that state updated and saved to local cache
    expect(useTaskStore.getState().tasks[0].starred).toBe(true);
    expect(storage.saveTasks).toHaveBeenCalled();
    expect(supabase.from).not.toHaveBeenCalled(); // Local-only
  });

  test('deleting a category removes it and its associated tasks', async () => {
    const initialCategories = [
      { id: 'cat-1', name: 'Work', created_at: '2026-07-20T10:00:00Z' },
      { id: 'cat-2', name: 'Personal', created_at: '2026-07-20T10:00:00Z' },
    ];
    const initialTasks = [
      {
        id: 'task-1',
        title: 'Task One',
        description: null,
        category_id: 'cat-1',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-20T10:00:00Z',
        starred: false,
      },
      {
        id: 'task-2',
        title: 'Task Two',
        description: null,
        category_id: 'cat-2',
        is_completed: false,
        due_date: null,
        created_at: '2026-07-20T10:00:00Z',
        starred: false,
      },
    ];

    useTaskStore.setState({
      categories: initialCategories,
      tasks: initialTasks,
    });

    // Delete category
    await useTaskStore.getState().deleteCategory('cat-1');

    const state = useTaskStore.getState();

    // Verify category is removed
    expect(state.categories).toHaveLength(1);
    expect(state.categories[0].id).toBe('cat-2');

    // Verify task belonging to the deleted category is removed (cascade-delete simulation)
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0].id).toBe('task-2');

    // Verify caches are updated
    expect(storage.saveCategories).toHaveBeenCalledWith(state.categories);
    expect(storage.saveTasks).toHaveBeenCalledWith(state.tasks);
  });
});
