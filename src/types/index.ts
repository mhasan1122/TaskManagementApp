export interface Category {
  id: string;
  name: string;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  category_id: string;
  is_completed: boolean;
  due_date: string | null;
  created_at: string;
  // Local-only fields
  starred: boolean;
}

export interface TaskState {
  tasks: Task[];
  categories: Category[];
  lastRefreshed: string | null;
  isOffline: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchData: () => Promise<void>;
  loadFromCache: () => Promise<void>;
  createCategory: (name: string) => Promise<Category>;
  createTask: (task: {
    title: string;
    description: string | null;
    category_id: string;
    due_date: string | null;
  }) => Promise<Task>;
  updateTask: (
    id: string,
    updates: Partial<Omit<Task, 'id' | 'starred' | 'created_at'>>
  ) => Promise<void>;
  toggleTaskStarred: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  setOfflineStatus: (isOffline: boolean) => void;
}
