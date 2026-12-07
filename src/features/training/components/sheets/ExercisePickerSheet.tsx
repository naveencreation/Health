import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Chip } from '@/components/common/Chip';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ExerciseDefinition } from '../../types/training.types';

export interface ExercisePickerSheetProps {
  visible: boolean;
  mode: 'add' | 'swap';
  query: string;
  results: ExerciseDefinition[];
  sameMuscleOnly: boolean;
  myGymOnly: boolean;
  onChangeQuery: (q: string) => void;
  onToggleSameMuscle: () => void;
  onToggleMyGym: () => void;
  onPick: (exercise: ExerciseDefinition) => void;
  onClose: () => void;
}

/** Search-and-pick sheet. Owns its FlatList (BottomSheet runs in non-scroll mode). */
export const ExercisePickerSheet: React.FC<ExercisePickerSheetProps> = ({
  visible,
  mode,
  query,
  results,
  sameMuscleOnly,
  myGymOnly,
  onChangeQuery,
  onToggleSameMuscle,
  onToggleMyGym,
  onPick,
  onClose,
}) => (
  <BottomSheet
    visible={visible}
    onClose={onClose}
    title={mode === 'swap' ? 'Swap exercise' : 'Add exercise'}
    scrollable={false}
    testID="exercise-picker-sheet"
  >
    <View style={styles.searchWrap}>
      <Ionicons name="search" size={20} color={Colors.textMuted} />
      <TextInput
        value={query}
        onChangeText={onChangeQuery}
        placeholder="Search exercises"
        placeholderTextColor={Colors.textMuted}
        style={styles.searchInput}
        accessibilityLabel="Search exercises"
        returnKeyType="search"
        autoCorrect={false}
        testID="exercise-picker-search"
      />
    </View>
    {mode === 'swap' ? (
      <View style={styles.filters}>
        <Chip
          label="Same muscle"
          tone="training"
          selected={sameMuscleOnly}
          onPress={onToggleSameMuscle}
          testID="swap-filter-same-muscle"
        />
        <Chip
          label="My gym only"
          tone="training"
          selected={myGymOnly}
          onPress={onToggleMyGym}
          testID="swap-filter-my-gym"
        />
      </View>
    ) : null}
    <FlatList
      data={results}
      keyExtractor={item => item.id}
      style={styles.list}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<Text style={styles.empty}>No exercises match that search.</Text>}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => onPick(item)}
          style={styles.row}
          accessibilityRole="button"
          accessibilityLabel={`${mode === 'swap' ? 'Swap to' : 'Add'} ${item.name}, ${item.equipment}, ${item.primaryMuscle}`}
          testID={`picker-row-${item.id}`}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.rowMeta} numberOfLines={1}>
              {item.equipment} · {item.primaryMuscle}
            </Text>
          </View>
          <Ionicons name="add-circle" size={24} color={Colors.training} />
        </Pressable>
      )}
    />
  </BottomSheet>
);

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceLow,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 48,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  list: {
    flexGrow: 0,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowCopy: { flex: 1 },
  rowTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  rowMeta: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  empty: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    paddingVertical: 24,
    textAlign: 'center',
  },
});
