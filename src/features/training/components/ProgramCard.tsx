import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { TrainingProgram } from '../types/training.types';

export interface ProgramCardProps {
  program: TrainingProgram;
  isActive: boolean;
  onPress: () => void;
}

export const ProgramCard: React.FC<ProgramCardProps> = ({ program, isActive, onPress }) => (
  <PressableScale
    onPress={onPress}
    style={[styles.card, isActive && styles.cardActive]}
    size="large"
    accessibilityRole="button"
    testID={`program-card-${program.id}`}
  >
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Ionicons name="layers-outline" size={20} color={Colors.training} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{program.name}</Text>
          {isActive ? (
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>ACTIVE</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.goal}>{program.goal}</Text>
      </View>
      <Text style={styles.days}>{program.daysPerWeek} days</Text>
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </View>

    <View style={styles.chips}>
      <Tag text={`${program.daysPerWeek}d/wk`} />
      <Tag text={`${program.weeks} wks`} />
      <Tag text={program.level} />
      <Tag text={program.equipmentLabel} />
    </View>
  </PressableScale>
);

const Tag: React.FC<{ text: string }> = ({ text }) => (
  <View style={styles.tag}>
    <Text style={styles.tagText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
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
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  days: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.training,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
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
  goal: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.surfaceContainer,
  },
  tagText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
});
