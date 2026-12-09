import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { useGoals } from '@/context';
import { kgToDisplay, WeightUnit } from '@/utils/units';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { useTraining } from '../hooks/useTraining';

export interface GymProfilesScreenProps {
  onBack: () => void;
  backLabel?: string;
  onCreateGym: () => void;
  onEditGym: (gymId: string) => void;
}

export const GymProfilesScreen: React.FC<GymProfilesScreenProps> = ({
  onBack,
  onCreateGym,
  onEditGym,
  backLabel = 'Back to training settings',
}) => {
  const { userGoals } = useGoals();
  const { gymProfiles, activeGym, setActiveGymId, deleteGymProfile } = useTraining();
  const visible = gymProfiles.filter(g => !g.deleted);
  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  return (
    <View style={styles.container} testID="gym-profiles-screen">
      <SubScreenHeader
        title="My places"
        subtitle="Where you train and what is there"
        backLabel={backLabel}
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <Button
          variant="training"
          icon="add"
          label="New place"
          onPress={onCreateGym}
          testID="new-gym-btn"
        />

        <View style={styles.list}>
          {visible.map(gym => {
            const isActive = gym.id === activeGym.id;
            return (
              <View key={gym.id} style={[styles.card, isActive && styles.cardActive]}>
                <PressableScale
                  onPress={() => setActiveGymId(gym.id)}
                  style={styles.topRow}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`${gym.name}${isActive ? ', active' : ''}. Tap to make active.`}
                >
                  <View style={styles.flex1}>
                    <View style={styles.titleRow}>
                      <Text style={styles.title}>{gym.name}</Text>
                      {isActive ? (
                        <View style={styles.activeBadge}>
                          <Text style={styles.activeBadgeText}>ACTIVE</Text>
                        </View>
                      ) : null}
                      {gym.preset !== 'Custom' ? (
                        <View style={styles.presetBadge}>
                          <Text style={styles.presetBadgeText}>{gym.preset}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.meta}>
                      {gym.equipment.join(' · ')} · Bar {kgToDisplay(gym.barKg, weightUnit)}{' '}
                      {weightUnit}
                    </Text>
                  </View>
                  <Ionicons
                    name={isActive ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={isActive ? Colors.training : Colors.textMuted}
                  />
                </PressableScale>

                <View style={styles.footerRow}>
                  <PressableScale
                    onPress={() => onEditGym(gym.id)}
                    style={styles.linkBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${gym.name}`}
                  >
                    <Text style={styles.linkText}>Edit Equipment & Plates</Text>
                  </PressableScale>
                  {visible.length > 1 ? (
                    <PressableScale
                      onPress={() => setPendingDelete({ id: gym.id, name: gym.name })}
                      style={styles.linkBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${gym.name}`}
                    >
                      <Text style={styles.deleteText}>Delete</Text>
                    </PressableScale>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <ConfirmationModal
        visible={pendingDelete !== null}
        title="Delete this gym?"
        message={`"${pendingDelete?.name ?? ''}" and its plate and bar setup will be removed.`}
        confirmText="Delete gym"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteGymProfile(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  flex1: { flex: 1 },
  list: {
    gap: 10,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  cardActive: {
    borderColor: Colors.training,
    backgroundColor: Colors.trainingLight,
  },
  topRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  activeBadge: {
    backgroundColor: Colors.training,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  activeBadgeText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.onPrimary,
  },
  presetBadge: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  presetBadgeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    color: Colors.textSecondary,
  },
  meta: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  linkBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  deleteText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.errorDark,
  },
});
