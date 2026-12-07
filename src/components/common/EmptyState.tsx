import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from './Button';

export interface EmptyStateAction {
  label: string;
  onPress: () => void;
  variant?: 'training' | 'secondary' | 'ghost' | 'primary' | 'destructive';
}

export interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actions?: EmptyStateAction[];
  tone?: 'training' | 'primary';
  testID?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'barbell-outline',
  title,
  body,
  actions = [],
  tone = 'training',
  testID,
}) => {
  const circleBg = tone === 'training' ? Colors.trainingLight : Colors.primaryLight;
  const circleFg = tone === 'training' ? Colors.trainingDark : Colors.primaryDeep;

  return (
    <View style={styles.card} testID={testID}>
      <View style={[styles.iconCircle, { backgroundColor: circleBg }]}>
        <Ionicons name={icon} size={24} color={circleFg} />
      </View>
      <Text style={[Typography.headlineSm, styles.title]}>{title}</Text>
      <Text style={[Typography.bodyMd, styles.body]}>{body}</Text>
      {actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map(action => (
            <Button
              key={action.label}
              label={action.label}
              onPress={action.onPress}
              variant={action.variant ?? 'training'}
              fullWidth
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: ControlRadii.card,
    paddingHorizontal: 18,
    paddingVertical: 28,
    alignItems: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    color: Colors.textPrimary,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.bold,
  },
  body: {
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 18,
  },
});
