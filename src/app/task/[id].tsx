import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';

import { useTaskStore } from '@/store/useTaskStore';
import { Spacing, MaxContentWidth } from '@/constants/theme';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tasks, categories, isOffline, updateTask, toggleTaskStarred, deleteTask } = useTaskStore();

  const task = tasks.find((t) => t.id === id);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task?.title || '');
  const [editDesc, setEditDesc] = useState(task?.description || '');
  const [editCatId, setEditCatId] = useState(task?.category_id || '');
  const [editDueDate, setEditDueDate] = useState(task?.due_date ? new Date(task.due_date).toISOString().split('T')[0] : '');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!task) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Task not found.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const category = categories.find((c) => c.id === task.category_id);

  const handleToggleComplete = async () => {
    try {
      await updateTask(task.id, { is_completed: !task.is_completed });
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  const handleToggleStarred = async () => {
    // Starred is local-only, so this always works regardless of connectivity!
    await toggleTaskStarred(task.id);
  };

  const handleSave = async () => {
    if (!editTitle.trim()) {
      setError('Title cannot be empty');
      return;
    }
    if (!editCatId) {
      setError('Category is required');
      return;
    }
    if (isOffline) {
      setError('Cannot modify tasks while offline.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await updateTask(task.id, {
        title: editTitle.trim(),
        description: editDesc.trim() || null,
        category_id: editCatId,
        due_date: editDueDate ? new Date(editDueDate).toISOString() : null,
      });
      setIsEditing(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isOffline) {
      alert('Cannot delete tasks while offline.');
      return;
    }

    const performDelete = async () => {
      setIsDeleting(true);
      try {
        await deleteTask(task.id);
        router.back();
      } catch (err: any) {
        alert(err.message || 'Failed to delete task');
        setIsDeleting(false);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to delete this task?')) {
        performDelete();
      }
    } else {
      Alert.alert('Delete Task', 'Are you sure you want to delete this task?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDelete },
      ]);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.content}>
        {/* Offline Banner */}
        {isOffline && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerText}>
              ⚠️ Offline Mode — Star toggle is active, other edits are disabled.
            </Text>
          </View>
        )}

        {error && <Text style={styles.errorTextBanner}>{error}</Text>}

        {isEditing ? (
          // Edit Mode
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Edit Task</Text>

            <Text style={styles.label}>Title *</Text>
            <TextInput
              style={styles.input}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Task Title"
              placeholderTextColor="#9ca3af"
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.descInput]}
              value={editDesc}
              onChangeText={setEditDesc}
              placeholder="Description"
              placeholderTextColor="#9ca3af"
              multiline
            />

            <Text style={styles.label}>Category *</Text>
            <View style={styles.pickerContainer}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => setEditCatId(cat.id)}
                  style={[
                    styles.catOption,
                    editCatId === cat.id && styles.catOptionSelected,
                  ]}>
                  <Text
                    style={[
                      styles.catOptionText,
                      editCatId === cat.id && styles.catOptionTextSelected,
                    ]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Due Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={editDueDate}
              onChangeText={setEditDueDate}
              placeholder="e.g. 2026-08-31"
              placeholderTextColor="#9ca3af"
            />

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnSecondary]}
                onPress={() => {
                  setIsEditing(false);
                  setError(null);
                }}
                disabled={isSaving}>
                <Text style={styles.btnTextSecondary}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btn, styles.btnPrimary]}
                onPress={handleSave}
                disabled={isSaving}>
                {isSaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.btnTextPrimary}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          // View Mode
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{task.title}</Text>
              <TouchableOpacity onPress={handleToggleStarred} style={styles.starButton}>
                <Text style={styles.starText}>{task.starred ? '★' : '☆'}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.categoryBadge}>{category?.name || 'Unknown'}</Text>
              <Text
                style={[
                  styles.statusBadge,
                  task.is_completed ? styles.statusCompleted : styles.statusOpen,
                ]}>
                {task.is_completed ? 'Completed' : 'Open'}
              </Text>
            </View>

            {task.due_date && (
              <Text style={styles.dueDate}>
                Due Date: {new Date(task.due_date).toLocaleDateString()}
              </Text>
            )}

            <Text style={styles.createdDate}>
              Created: {new Date(task.created_at).toLocaleString()}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.descriptionLabel}>Description</Text>
            <Text style={styles.descriptionText}>
              {task.description || 'No description provided.'}
            </Text>

            <View style={styles.divider} />

            {/* Task View Actions */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.btn, task.is_completed ? styles.btnReopen : styles.btnComplete]}
                onPress={handleToggleComplete}
                disabled={isOffline}>
                <Text style={styles.btnTextPrimary}>
                  {task.is_completed ? 'Reopen Task' : 'Complete Task'}
                </Text>
              </TouchableOpacity>

              {!isOffline && (
                <TouchableOpacity
                  style={[styles.btn, styles.btnEdit]}
                  onPress={() => {
                    setEditTitle(task.title);
                    setEditDesc(task.description || '');
                    setEditCatId(task.category_id);
                    setEditDueDate(task.due_date ? new Date(task.due_date).toISOString().split('T')[0] : '');
                    setIsEditing(true);
                  }}>
                  <Text style={styles.btnTextSecondary}>Edit Details</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.btn, styles.btnDelete]}
                onPress={handleDelete}
                disabled={isOffline || isDeleting}>
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.btnTextPrimary}>Delete Task</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
    backgroundColor: '#f8fafc',
    paddingBottom: Spacing.four,
  },
  content: {
    padding: Spacing.four,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  errorText: {
    fontSize: 16,
    color: '#ef4444',
    marginBottom: Spacing.two,
  },
  backBtn: {
    backgroundColor: '#4f46e5',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: 8,
  },
  backBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  offlineBanner: {
    backgroundColor: '#f59e0b',
    padding: Spacing.two,
    borderRadius: 8,
    marginBottom: Spacing.three,
  },
  offlineBannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  errorTextBanner: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: Spacing.three,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: Spacing.four,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0f172a',
    flex: 1,
  },
  starButton: {
    padding: Spacing.one,
  },
  starText: {
    fontSize: 28,
    color: '#fbbf24',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
    marginBottom: Spacing.two,
  },
  categoryBadge: {
    fontSize: 12,
    fontWeight: 'bold',
    backgroundColor: '#e0e7ff',
    color: '#4338ca',
    paddingVertical: Spacing.one / 2,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
  },
  statusBadge: {
    fontSize: 12,
    fontWeight: 'bold',
    paddingVertical: Spacing.one / 2,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
  },
  statusOpen: {
    backgroundColor: '#fee2e2',
    color: '#ef4444',
  },
  statusCompleted: {
    backgroundColor: '#d1fae5',
    color: '#10b981',
  },
  dueDate: {
    fontSize: 13,
    color: '#64748b',
    marginTop: Spacing.one,
  },
  createdDate: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: Spacing.one,
  },
  divider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: Spacing.three,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748b',
    textTransform: 'uppercase',
    marginBottom: Spacing.one,
  },
  descriptionText: {
    fontSize: 15,
    color: '#334155',
    lineHeight: 22,
  },
  actionButtons: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  btn: {
    paddingVertical: Spacing.two + 2,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnComplete: {
    backgroundColor: '#10b981',
  },
  btnReopen: {
    backgroundColor: '#6366f1',
  },
  btnEdit: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  btnDelete: {
    backgroundColor: '#ef4444',
  },
  btnPrimary: {
    backgroundColor: '#4f46e5',
    flex: 1,
  },
  btnSecondary: {
    backgroundColor: '#f1f5f9',
    flex: 1,
  },
  btnTextPrimary: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 15,
  },
  btnTextSecondary: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 15,
  },
  label: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#475569',
    marginBottom: Spacing.one,
    marginTop: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginBottom: Spacing.one,
  },
  descInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginBottom: Spacing.one,
  },
  catOption: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catOptionSelected: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  catOptionText: {
    fontSize: 12,
    color: '#475569',
  },
  catOptionTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
});
