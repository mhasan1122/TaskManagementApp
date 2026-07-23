import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Octicons } from '@expo/vector-icons';

import { useTaskStore } from '@/store/useTaskStore';
import { Spacing, MaxContentWidth } from '@/constants/theme';

export default function CategoriesScreen() {
  const { categories, isOffline, isLoading, createCategory, deleteCategory } = useTaskStore();
  const [newCategoryName, setNewCategoryName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const handleDeleteCategory = (id: string, name: string) => {
    if (isOffline) {
      Alert.alert('Offline', 'Cannot delete categories while offline.');
      return;
    }

    Alert.alert(
      'Delete Category',
      `Are you sure you want to delete "${name}"? All tasks associated with this category will also be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory(id);
              alert('Success: Category deleted successfully!');
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to delete category');
            }
          },
        },
      ]
    );
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      setError('Category name cannot be empty');
      return;
    }
    if (isOffline) {
      setError('Cannot add categories while offline');
      return;
    }

    setIsAdding(true);
    setError(null);

    try {
      await createCategory(newCategoryName.trim());
      setNewCategoryName('');
      alert('Success: Category created successfully!');
    } catch (err: any) {
      setError(err.message || 'Failed to create category');
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'left', 'right']}>
      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>⚠️ Offline Mode — Cannot Add Categories</Text>
        </View>
      )}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Categories</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        {/* Category List */}
        <FlatList
          style={styles.flatList}
          data={categories}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.categoryCard}>
              <View style={styles.categoryCardInfo}>
                <Text style={styles.categoryName}>{item.name}</Text>
                <Text style={styles.categoryDate}>
                  Added: {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleDeleteCategory(item.id, item.name)}
                style={styles.deleteButton}
                disabled={isOffline}>
                <Octicons
                  name="trash"
                  size={16}
                  color={isOffline ? '#cbd5e1' : '#ef4444'}
                />
              </TouchableOpacity>
            </View>
          )}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              {isLoading ? (
                <ActivityIndicator size="large" color="#4f46e5" />
              ) : (
                <Text style={styles.emptyText}>No categories found. Add one below!</Text>
              )}
            </View>
          }
        />

        {/* Add Category Section */}
        {!isOffline && (
          <View style={styles.addSection}>
            <Text style={styles.addTitle}>New Category</Text>
            {error && <Text style={styles.errorText}>{error}</Text>}
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Category Name..."
                placeholderTextColor="#9ca3af"
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                editable={!isAdding}
              />
              <TouchableOpacity
                style={[styles.addButton, isAdding && styles.addButtonDisabled]}
                onPress={handleAddCategory}
                disabled={isAdding}>
                {isAdding ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Add</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  keyboardContainer: {
    flex: 1,
  },
  flatList: {
    flex: 1,
  },
  listContainer: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  categoryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: Spacing.three,
    marginBottom: Spacing.two,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 2,
    elevation: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryCardInfo: {
    flex: 1,
  },
  deleteButton: {
    padding: Spacing.one,
    marginLeft: Spacing.two,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  categoryDate: {
    fontSize: 11,
    color: '#64748b',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 15,
  },
  addSection: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    padding: Spacing.three,
    paddingBottom: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  addTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#475569',
    marginBottom: Spacing.two,
    textTransform: 'uppercase',
  },
  inputRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
    fontSize: 15,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  addButton: {
    backgroundColor: '#4f46e5',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 70,
  },
  addButtonDisabled: {
    backgroundColor: '#818cf8',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    marginBottom: Spacing.two,
  },
});
