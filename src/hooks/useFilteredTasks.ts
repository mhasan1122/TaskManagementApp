import { useState, useEffect, useMemo } from 'react';
import { Task } from '../types';

export type SortOption = 'due_date' | 'created_at';
export type StatusFilter = 'all' | 'open' | 'completed';

interface UseFilteredTasksParams {
  tasks: Task[];
  categoryId: string | null;
  statusFilter: StatusFilter;
  sortBy: SortOption;
  initialSearchQuery?: string;
}

export function useFilteredTasks({
  tasks,
  categoryId,
  statusFilter,
  sortBy,
  initialSearchQuery = '',
}: UseFilteredTasksParams) {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(initialSearchQuery);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => {
      clearTimeout(handler);
    };
  }, [searchQuery]);

  const filteredAndSortedTasks = useMemo(() => {
    let result = [...tasks];

    // Filter by Category
    if (categoryId) {
      result = result.filter((t) => t.category_id === categoryId);
    }

    // Filter by Status
    if (statusFilter === 'open') {
      result = result.filter((t) => !t.is_completed);
    } else if (statusFilter === 'completed') {
      result = result.filter((t) => t.is_completed);
    }

    // Filter by Search Query (Case Insensitive Title Match)
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase().trim();
      result = result.filter((t) => t.title.toLowerCase().includes(query));
    }

    // Sorting
    if (sortBy === 'due_date') {
      result.sort((a, b) => {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1; // Null due dates sorted to bottom
        if (!b.due_date) return -1;
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      });
    } else {
      // Default: created_at descending (newest first)
      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return result;
  }, [tasks, categoryId, statusFilter, sortBy, debouncedSearchQuery]);

  return {
    filteredTasks: filteredAndSortedTasks,
    searchQuery,
    setSearchQuery,
  };
}
