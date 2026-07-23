# Universal Task Manager App (Expo + Supabase)

A high-performance, offline-first Task Manager built using React Native Expo, Zustand, AsyncStorage, and Supabase.

---

## 1. Setup & Installation

### Prerequisites
- Node.js (v18+)
- npm or yarn

### Steps to Run
1. **Clone the Repository** and navigate to the project directory:
   ```bash
   cd Task_app
   ```

2. **Install Dependencies**:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root of the project and add the Supabase URL and anon key (already configured for this environment):
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://tbkumbrhwrsfvwylvtsh.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRia3VtYnJod3JzZnZ3eWx2dHNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ3NzE3NDQsImV4cCI6MjEwMDM0Nzc0NH0.eHouGbTooGtR1VauQLugqfl14bNh6uGkZn1IYOwEn-E
   ```

4. **Start the Application**:
   ```bash
   # Start the expo dev server
   npx expo start
   ```
   Press `w` to open in browser (web), or scan the QR code to run on iOS (Simulator/Device) or Android.

5. **Run Tests**:
   ```bash
   npm test
   ```

6. **Run Linter**:
   ```bash
   npm run lint
   ```

---

## 2. Backend Schema & Seed Data

### SQL Table Schema

Run the following SQL commands in your Supabase SQL Editor:

```sql
-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create Categories Table
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create Tasks Table
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  due_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Seed Data (3 Categories, 8 Tasks)

```sql
-- Seed Categories
INSERT INTO categories (id, name) VALUES
  ('a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', 'Work'),
  ('b2c3d4e5-f67a-8b9c-0d1e-2f3a4b5c6d7e', 'Personal'),
  ('c3d4e5f6-7a8b-9c0d-1e2f-3a4b5c6d7e8f', 'Shopping')
ON CONFLICT (name) DO NOTHING;

-- Seed Tasks
INSERT INTO tasks (title, description, category_id, is_completed, due_date, created_at) VALUES
  ('Design database schema', 'Draft final table relationships and index columns.', 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', false, now() + interval '2 days', now() - interval '3 hours'),
  ('Implement offline cache', 'Write AsyncStorage service to cache and load tasks.', 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', false, now() + interval '1 day', now() - interval '2 hours'),
  ('Setup Supabase config', 'Add environment variables and client setup.', 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', true, now() - interval '1 day', now() - interval '5 hours'),
  ('Go for a 5k run', 'Evening jog in the park.', 'b2c3d4e5-f67a-8b9c-0d1e-2f3a4b5c6d7e', false, now() + interval '4 hours', now() - interval '1 hour'),
  ('Buy milk and eggs', 'Pick up organic ingredients from grocery store.', 'c3d4e5f6-7a8b-9c0d-1e2f-3a4b5c6d7e8f', false, now() + interval '12 hours', now() - interval '10 minutes'),
  ('Buy new keyboard', 'Look for custom mechanical key switches.', 'c3d4e5f6-7a8b-9c0d-1e2f-3a4b5c6d7e8f', true, now() - interval '2 days', now() - interval '3 days'),
  ('Read 2 chapters of book', 'Currently reading Designing Data-Intensive Applications.', 'b2c3d4e5-f67a-8b9c-0d1e-2f3a4b5c6d7e', false, now() + interval '3 days', now() - interval '4 hours'),
  ('Refactor state store', 'Clean up actions and optimize selectors in Zustand.', 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d', false, now() + interval '4 days', now() - interval '1 day');
```

---

## 3. Architecture & Rationale

### Local Storage Choice
We chose `@react-native-async-storage/async-storage` as our caching storage mechanism. While solutions like MMKV provide faster synchronous reads/writes, they require native build tools and are complex to configure seamlessly across iOS, Android, and universal Web targets. AsyncStorage offers stable, asynchronous, out-of-the-box cross-platform support that is fully sufficient for loading and saving hundreds of text-based tasks/categories without blocking the UI thread.

### State Management Choice
We chose `Zustand` for state management. Zustand is extremely lightweight, uses a clean hooks-based API, and scales well without the verbose boilerplate of Redux or the context-wrapping overhead of React Context. It provides central mutable actions for remote calls while enabling us to decouple offline cache state synchronization and status tracking (like `lastRefreshed` and `isOffline`) cleanly away from the UI components.

---

## 4. Starred Flag Preservation

The `starred` status is local-only (stored per-device in the cache). When pulling new tasks from the remote Supabase database, we merge the lists using a key-matching strategy:
```typescript
const mergedTasks: Task[] = (tasksData || []).map((remoteTask) => {
  const localTask = currentTasks.find((t) => t.id === remoteTask.id);
  return {
    ...remoteTask,
    starred: localTask ? !!localTask.starred : false,
  };
});
```
This ensures that when a background refresh completes, the local `starred` flags are kept untouched and any new task fetched from the server defaults to unstarred. The combined lists (remote data + local star flags) are then persisted in AsyncStorage for future offline reads.

---

## 5. Testing Approach

We implemented 3 complete Jest test suites containing 12 unit tests:
1. **`useFilteredTasks.test.ts`**: Tests the search debounce (mocking Jest fake timers), status-based filtering (open/completed/all), category filtering, and double-key sorting logic (handling null due dates correctly). This logic runs fully decoupled from the react render tree in a memoized hook.
2. **`useTaskStore.test.ts`**: Verifies that the local-only `starred` flag is preserved after running a remote background fetch, and that toggling a star operates locally without generating network traffic.
3. **`storage.test.ts`**: Verifies that tasks, categories, and timestamps write and parse properly to and from local storage cache.

---

## 6. Known Limitations
- **Offline Writes**: Writes are rejected when offline. Offline queuing of mutations or automatic retry sync was marked as out-of-scope.
- **Due Date Format**: The due date input in the creation form expects a simple `YYYY-MM-DD` string check rather than a native date picker, keeping bundle dependencies light.
- **Pagination**: The app renders all cached tasks in a flat list; if the task counts exceeded thousands, we would need to implement cursor-based pagination.

---

## 7. What We Would Do Differently With Another Day
- **Optimistic Updates**: Update the local cache immediately before sending the API request, and roll back if the write fails.
- **Offline Writes Queue**: Save offline writes in a cache queue (e.g. queue stack in AsyncStorage) and trigger sync automatically when the connection is restored using NetInfo.
- **Date Picker**: Build a modern custom calendar date picker for due date selection on mobile.

---

## 8. AI Usage
- **AI-Assisted**: Setting up the custom flat-list navigation mock triggers, designing the Jest 29 version alignment downgrade command to bypass package tree peer conflicts, and troubleshooting the React 19 async `renderHook`/`act` testing warnings.
- **From Scratch**: Zustand sync/merge structure, vanilla stylesheet colors and layouts, hook-level sort/filter selectors, and netinfo listeners.
