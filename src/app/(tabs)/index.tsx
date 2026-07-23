import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ActivityIndicator,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { Octicons } from '@expo/vector-icons';

import { useTaskStore } from '@/store/useTaskStore';
import { useFilteredTasks, StatusFilter, SortOption } from '@/hooks/useFilteredTasks';
import { Task } from '@/types';
import { Spacing, MaxContentWidth } from '@/constants/theme';

// Stable Task Item Component
const TaskItem = React.memo(({
  item,
  categoryName,
  onToggleComplete,
  onToggleStarred,
  onPress,
}: {
  item: Task;
  categoryName: string;
  onToggleComplete: (id: string, current: boolean) => void;
  onToggleStarred: (id: string) => void;
  onPress: (id: string) => void;
}) => {
  const isOverdue = item.due_date && new Date(item.due_date) < new Date() && !item.is_completed;
  const formattedDueDate = item.due_date
    ? new Date(item.due_date).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <Pressable
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [
        styles.taskCard,
        item.is_completed && styles.taskCardCompleted,
        pressed && styles.pressed,
      ]}>
      <View style={styles.taskCardMain}>
        {/* Completion Checkbox */}
        <TouchableOpacity
          onPress={() => onToggleComplete(item.id, item.is_completed)}
          style={[styles.checkbox, item.is_completed && styles.checkboxChecked]}
          activeOpacity={0.7}>
          {item.is_completed && <Text style={styles.checkboxCheckmark}>✓</Text>}
        </TouchableOpacity>

        {/* Text Content */}
        <View style={styles.taskCardContent}>
          <Text
            style={[styles.taskTitle, item.is_completed && styles.taskTitleCompleted]}
            numberOfLines={1}>
            {item.title}
          </Text>
          <View style={styles.taskMetaData}>
            <Text style={styles.categoryBadge}>{categoryName || 'No Category'}</Text>
            {formattedDueDate && (
              <Text style={[styles.dueDateText, isOverdue && styles.overdueText]}>
                📅 {formattedDueDate} {isOverdue ? '(Overdue)' : ''}
              </Text>
            )}
          </View>
        </View>

        {/* Star Icon */}
        <TouchableOpacity
          onPress={() => onToggleStarred(item.id)}
          style={styles.starButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}>
          <Text style={styles.starText}>{item.starred ? '★' : '☆'}</Text>
        </TouchableOpacity>
      </View>
    </Pressable>
  );
});

TaskItem.displayName = 'TaskItem';

export default function TaskListScreen() {
  const {
    tasks,
    categories,
    isLoading,
    isOffline,
    lastRefreshed,
    fetchData,
    loadFromCache,
    setOfflineStatus,
    updateTask,
    toggleTaskStarred,
    createTask,
  } = useTaskStore();

  // Filters State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('created_at');

  // New Task Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCatId, setNewCatId] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Hook for debounced search, filtering, and sorting
  const { filteredTasks, searchQuery, setSearchQuery } = useFilteredTasks({
    tasks,
    categoryId: selectedCategoryId,
    statusFilter,
    sortBy,
  });

  // Load cache & setup network listener
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false;
      setOfflineStatus(offline);
      if (!offline) {
        fetchData();
      }
    });

    loadFromCache().then(() => {
      fetchData();
    });

    return () => unsubscribe();
  }, [fetchData, loadFromCache, setOfflineStatus]);

  const handleToggleComplete = async (id: string, currentStatus: boolean) => {
    try {
      await updateTask(id, { is_completed: !currentStatus });
    } catch (err: any) {
      alert(`Failed to update task: ${err.message}`);
    }
  };

  const handleToggleStarred = async (id: string) => {
    await toggleTaskStarred(id);
  };

  const handleNavigateDetail = (id: string) => {
    router.push(`/task/${id}`);
  };

  const handleCreateTask = async () => {
    if (!newTitle.trim()) {
      setCreateError('Task title is required');
      return;
    }
    if (!newCatId) {
      setCreateError('Please select a category');
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      await createTask({
        title: newTitle.trim(),
        description: newDesc.trim() || null,
        category_id: newCatId,
        due_date: newDueDate ? new Date(newDueDate).toISOString() : null,
      });

      // Clear form
      setNewTitle('');
      setNewDesc('');
      setNewCatId('');
      setNewDueDate('');
      setIsModalOpen(false);
      alert('Success: Task created successfully!');
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create task');
    } finally {
      setIsCreating(false);
    }
  };

  const getCategoryName = (id: string) => {
    const cat = categories.find((c) => c.id === id);
    return cat ? cat.name : 'Unknown';
  };

  const formattedLastRefreshed = lastRefreshed
    ? new Date(lastRefreshed).toLocaleTimeString()
    : 'Never';

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'left', 'right']}>
      {/* Offline Indicator Banner */}
      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>⚠️ Offline Mode — Showing Cached Tasks</Text>
        </View>
      )}

      {/* Header Panel */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Tasks</Text>
          {isLoading ? (
            <ActivityIndicator size="small" color="#6366f1" />
          ) : (
            <TouchableOpacity
              onPress={() => fetchData()}
              disabled={isOffline}
              style={[styles.refreshContainer, isOffline && styles.disabledContainer]}>
              <Octicons
                name="sync"
                size={13}
                color={isOffline ? '#9ca3af' : '#4f46e5'}
              />
              <Text style={[styles.refreshText, isOffline && styles.disabledText]}>
                Refresh
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.syncStatusText}>
          Last Sync: {formattedLastRefreshed}
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search task title..."
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Filter Options */}
      <View style={styles.filterSection}>
        {/* Category Horizontal Filter List */}
        <Text style={styles.filterLabel}>Category</Text>
        <ScrollViewHorizontal>
          <TouchableOpacity
            onPress={() => setSelectedCategoryId(null)}
            style={[
              styles.filterChip,
              selectedCategoryId === null && styles.filterChipSelected,
            ]}>
            <Text
              style={[
                styles.filterChipText,
                selectedCategoryId === null && styles.filterChipTextSelected,
              ]}>
              All
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              onPress={() => setSelectedCategoryId(cat.id)}
              style={[
                styles.filterChip,
                selectedCategoryId === cat.id && styles.filterChipSelected,
              ]}>
              <Text
                style={[
                  styles.filterChipText,
                  selectedCategoryId === cat.id && styles.filterChipTextSelected,
                ]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollViewHorizontal>

        {/* Status Filters & Sorting */}
        <View style={styles.rowFilters}>
          {/* Status filter segments */}
          <View style={styles.segmentContainer}>
            {(['all', 'open', 'completed'] as StatusFilter[]).map((filter) => (
              <TouchableOpacity
                key={filter}
                onPress={() => setStatusFilter(filter)}
                style={[
                  styles.segmentButton,
                  statusFilter === filter && styles.segmentButtonSelected,
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    statusFilter === filter && styles.segmentTextSelected,
                  ]}>
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Sort selection toggle */}
          <TouchableOpacity
            style={styles.sortToggle}
            onPress={() => setSortBy(sortBy === 'created_at' ? 'due_date' : 'created_at')}>
            <Text style={styles.sortToggleText}>
              ⇅ {sortBy === 'created_at' ? 'Sort: Created' : 'Sort: Due Date'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tasks List */}
      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TaskItem
            item={item}
            categoryName={getCategoryName(item.category_id)}
            onToggleComplete={handleToggleComplete}
            onToggleStarred={handleToggleStarred}
            onPress={handleNavigateDetail}
          />
        )}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No tasks found matching current filters.</Text>
          </View>
        }
      />

      {/* Floating Action Button for New Task */}
      {!isOffline && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setIsModalOpen(true)}
          activeOpacity={0.8}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}

      {/* Create Task Modal */}
      <Modal
        visible={isModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsModalOpen(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Create New Task</Text>

              {createError && <Text style={styles.errorText}>{createError}</Text>}

              <TextInput
                style={styles.input}
                placeholder="Task Title *"
                placeholderTextColor="#9ca3af"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              <TextInput
                style={[styles.input, styles.descInput]}
                placeholder="Description"
                placeholderTextColor="#9ca3af"
                value={newDesc}
                onChangeText={setNewDesc}
                multiline
              />

              <Text style={styles.label}>Select Category *</Text>
              <View style={styles.pickerContainer}>
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setNewCatId(cat.id)}
                    style={[
                      styles.catSelectionOption,
                      newCatId === cat.id && styles.catSelectionOptionSelected,
                    ]}>
                    <Text
                      style={[
                        styles.catSelectionText,
                        newCatId === cat.id && styles.catSelectionTextSelected,
                      ]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={styles.input}
                placeholder="Due Date (YYYY-MM-DD) - Optional"
                placeholderTextColor="#9ca3af"
                value={newDueDate}
                onChangeText={setNewDueDate}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  onPress={() => setIsModalOpen(false)}
                  style={[styles.btn, styles.btnSecondary]}
                  disabled={isCreating}>
                  <Text style={styles.btnTextSecondary}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleCreateTask}
                  style={[styles.btn, styles.btnPrimary]}
                  disabled={isCreating}>
                  {isCreating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.btnTextPrimary}>Create</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// Simple Horizontal Scroll Component that works cross-platform
function ScrollViewHorizontal({ children }: { children: React.ReactNode }) {
  return (
    <FlatList
      horizontal
      showsHorizontalScrollIndicator={false}
      data={React.Children.toArray(children)}
      renderItem={({ item }) => <View style={{ marginRight: Spacing.two }}>{item as any}</View>}
      keyExtractor={(_, index) => String(index)}
      style={styles.horizontalScroll}
    />
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  offlineBanner: {
    backgroundColor: '#f59e0b',
    paddingVertical: Spacing.one,
    alignItems: 'center',
  },
  offlineBannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  header: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  refreshContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
  },
  disabledContainer: {
    backgroundColor: '#f8fafc',
  },
  refreshText: {
    color: '#4f46e5',
    fontWeight: '600',
    fontSize: 13,
  },
  disabledText: {
    color: '#9ca3af',
  },
  syncStatusText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: Spacing.half,
  },
  searchSection: {
    padding: Spacing.three,
    backgroundColor: '#ffffff',
  },
  searchInput: {
    backgroundColor: '#f1f5f9',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
    fontSize: 15,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterSection: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748b',
    marginBottom: Spacing.one,
    textTransform: 'uppercase',
  },
  horizontalScroll: {
    marginBottom: Spacing.two,
  },
  filterChip: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipSelected: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  filterChipText: {
    fontSize: 13,
    color: '#475569',
  },
  filterChipTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  rowFilters: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.one,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 2,
  },
  segmentButton: {
    paddingVertical: 6,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
  },
  segmentButtonSelected: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  segmentText: {
    fontSize: 12,
    color: '#475569',
  },
  segmentTextSelected: {
    fontWeight: 'bold',
    color: '#0f172a',
  },
  sortToggle: {
    paddingVertical: 6,
    paddingHorizontal: Spacing.two,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  sortToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  listContainer: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: Spacing.three,
    marginBottom: Spacing.two,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  taskCardCompleted: {
    opacity: 0.6,
    backgroundColor: '#f8fafc',
  },
  taskCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.two,
  },
  checkboxChecked: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  checkboxCheckmark: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  taskCardContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#94a3b8',
  },
  taskMetaData: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.half,
    gap: Spacing.two,
  },
  categoryBadge: {
    fontSize: 11,
    fontWeight: 'bold',
    backgroundColor: '#e0e7ff',
    color: '#4338ca',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  dueDateText: {
    fontSize: 11,
    color: '#64748b',
  },
  overdueText: {
    color: '#ef4444',
    fontWeight: 'bold',
  },
  starButton: {
    padding: Spacing.one,
  },
  starText: {
    fontSize: 22,
    color: '#fbbf24',
  },
  pressed: {
    opacity: 0.8,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 15,
  },
  fab: {
    position: 'absolute',
    right: Spacing.four,
    bottom: Spacing.four + 40,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4f46e5',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  fabText: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '300',
    marginTop: -2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 450,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: Spacing.three,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
    color: '#0f172a',
    marginBottom: Spacing.two,
    backgroundColor: '#f8fafc',
  },
  descInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  label: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#475569',
    marginBottom: Spacing.one,
  },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginBottom: Spacing.three,
  },
  catSelectionOption: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catSelectionOptionSelected: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  catSelectionText: {
    fontSize: 12,
    color: '#475569',
  },
  catSelectionTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  btn: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  btnPrimary: {
    backgroundColor: '#4f46e5',
  },
  btnSecondary: {
    backgroundColor: '#f1f5f9',
  },
  btnTextPrimary: {
    color: '#ffffff',
    fontWeight: '600',
  },
  btnTextSecondary: {
    color: '#475569',
    fontWeight: '600',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginBottom: Spacing.two,
  },
});
