import { renderHook, act } from '@testing-library/react-native';
import { useFilteredTasks } from '../hooks/useFilteredTasks';
import { Task } from '../types';

// Mock Tasks
const mockTasks: Task[] = [
  {
    id: '1',
    title: 'Buy groceries',
    description: null,
    category_id: 'cat-shopping',
    is_completed: false,
    due_date: '2026-08-01T12:00:00Z',
    created_at: '2026-07-20T10:00:00Z',
    starred: false,
  },
  {
    id: '2',
    title: 'Finish React Native project',
    description: null,
    category_id: 'cat-work',
    is_completed: true,
    due_date: '2026-07-25T12:00:00Z',
    created_at: '2026-07-22T10:00:00Z',
    starred: true,
  },
  {
    id: '3',
    title: 'Read a book',
    description: null,
    category_id: 'cat-personal',
    is_completed: false,
    due_date: null,
    created_at: '2026-07-21T10:00:00Z',
    starred: false,
  },
];

describe('useFilteredTasks hook', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('filters tasks by category ID', async () => {
    const { result } = await renderHook(() =>
      useFilteredTasks({
        tasks: mockTasks,
        categoryId: 'cat-work',
        statusFilter: 'all',
        sortBy: 'created_at',
      })
    );

    expect(result.current.filteredTasks).toHaveLength(1);
    expect(result.current.filteredTasks[0].id).toBe('2');
  });

  test('filters tasks by open status', async () => {
    const { result } = await renderHook(() =>
      useFilteredTasks({
        tasks: mockTasks,
        categoryId: null,
        statusFilter: 'open',
        sortBy: 'created_at',
      })
    );

    expect(result.current.filteredTasks).toHaveLength(2);
    expect(result.current.filteredTasks.map((t) => t.id)).toEqual(
      expect.arrayContaining(['1', '3'])
    );
  });

  test('filters tasks by completed status', async () => {
    const { result } = await renderHook(() =>
      useFilteredTasks({
        tasks: mockTasks,
        categoryId: null,
        statusFilter: 'completed',
        sortBy: 'created_at',
      })
    );

    expect(result.current.filteredTasks).toHaveLength(1);
    expect(result.current.filteredTasks[0].id).toBe('2');
  });

  test('debounces and filters tasks by search query', async () => {
    const { result } = await renderHook(() =>
      useFilteredTasks({
        tasks: mockTasks,
        categoryId: null,
        statusFilter: 'all',
        sortBy: 'created_at',
      })
    );

    // Initial load: all tasks match
    expect(result.current.filteredTasks).toHaveLength(3);

    // Update search query
    await act(async () => {
      result.current.setSearchQuery('groceries');
    });

    // Before 300ms, still shows all tasks (due to debounce)
    expect(result.current.filteredTasks).toHaveLength(3);

    // Advance timers by 300ms
    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    // After 300ms, only "Buy groceries" should match
    expect(result.current.filteredTasks).toHaveLength(1);
    expect(result.current.filteredTasks[0].id).toBe('1');
  });

  test('sorts tasks by created_at descending (newest first) by default', async () => {
    const { result } = await renderHook(() =>
      useFilteredTasks({
        tasks: mockTasks,
        categoryId: null,
        statusFilter: 'all',
        sortBy: 'created_at',
      })
    );

    // Order should be: Task 2 (July 22), Task 3 (July 21), Task 1 (July 20)
    expect(result.current.filteredTasks.map((t) => t.id)).toEqual(['2', '3', '1']);
  });

  test('sorts tasks by due_date ascending (closest first) putting nulls at the end', async () => {
    const { result } = await renderHook(() =>
      useFilteredTasks({
        tasks: mockTasks,
        categoryId: null,
        statusFilter: 'all',
        sortBy: 'due_date',
      })
    );

    // Order should be: Task 2 (July 25), Task 1 (August 1), Task 3 (no due date)
    expect(result.current.filteredTasks.map((t) => t.id)).toEqual(['2', '1', '3']);
  });
});
