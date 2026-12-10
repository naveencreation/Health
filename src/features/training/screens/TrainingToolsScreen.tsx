import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, StaggerIn } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import type { TrainingHubRoute } from '../types/training.types';
import { PfGroup, PfLabel, PfRow } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { circuitStore, gymPassStore, journalStore, prefsStore } from '../services/trainingLocal';
import { TOOLS, ToolId } from '../services/toolsCatalog';

export interface TrainingToolsScreenProps {
  onBack: () => void;
  backLabel?: string;
  hideHeader?: boolean;
  onOpenTool?: (id: ToolId) => void;
  onOpenRoute?: (route: TrainingHubRoute) => void;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The calculators grid and the shortcuts to the rest of Training (journal, places, pass, circuits, recovery). */
export const TrainingToolsScreen: React.FC<TrainingToolsScreenProps> = ({
  onBack,
  hideHeader = false,
  backLabel = 'Back to training',
  onOpenTool,
  onOpenRoute,
}) => {
  const notes = useLocalStore(journalStore).data.notes.length;
  const passes = useLocalStore(gymPassStore).data.passes.length;
  const circuits = useLocalStore(circuitStore).data.circuits.length;
  const recoveryOn = useLocalStore(prefsStore).data.recoveryEnabled;

  const more: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    hint: string;
    route: TrainingHubRoute;
  }[] = [
    {
      icon: 'person-circle-outline',
      label: 'Training profile',
      hint: 'Your numbers and totals',
      route: 'profile',
    },
    { icon: 'journal-outline', label: 'Journal', hint: plural(notes, 'note'), route: 'notes' },
    {
      icon: 'location-outline',
      label: 'My places',
      hint: 'Plates, dumbbells and gear',
      route: 'gymProfiles',
    },
    { icon: 'qr-code-outline', label: 'Gym pass', hint: `${passes} saved`, route: 'gymPass' },
    {
      icon: 'timer-outline',
      label: 'Timed circuits',
      hint: plural(circuits, 'circuit'),
      route: 'circuits',
    },
    ...(recoveryOn
      ? [
          {
            icon: 'snow-outline' as const,
            label: 'Recovery',
            hint: 'Sauna, cold, breathing',
            route: 'recovery' as const,
          },
        ]
      : []),
  ];

  // Explicit two-column rows: a width on a StaggerIn child would resolve against its wrapper
  const toolRows = TOOLS.reduce<(typeof TOOLS)[number][][]>((rows, t, i) => {
    if (i % 2 === 0) rows.push([t]);
    else rows[rows.length - 1].push(t);
    return rows;
  }, []);

  return (
    <View style={styles.container} testID="training-tools-screen">
      {!hideHeader ? <SubScreenHeader title="Tools" backLabel={backLabel} onBack={onBack} /> : null}
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lead}>12 calculators for your training</Text>
        <StaggerIn style={styles.grid}>
          {toolRows.map(row => (
            <View key={row[0].id} style={styles.gridRow}>
              {row.map(t => (
                <PressableScale
                  key={t.id}
                  onPress={() => onOpenTool?.(t.id)}
                  size="large"
                  style={styles.tool}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.name}, ${t.desc}`}
                  testID={`tool-card-${t.id}`}
                >
                  <View style={styles.toolIcon}>
                    <Ionicons name={t.icon} size={24} color={Colors.trainingDark} />
                  </View>
                  <Text style={styles.toolName}>{t.name}</Text>
                  <Text style={styles.toolDesc}>{t.desc}</Text>
                </PressableScale>
              ))}
              {row.length === 1 ? <View style={styles.toolSpacer} /> : null}
            </View>
          ))}
        </StaggerIn>
        <PfLabel>MORE FROM TRAINING</PfLabel>
        <PfGroup>
          {more.map(m => (
            <PfRow
              key={m.route}
              icon={m.icon}
              label={m.label}
              hint={m.hint}
              chevron
              onPress={() => onOpenRoute?.(m.route)}
              testID={`more-${m.route}`}
            />
          ))}
        </PfGroup>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  lead: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
  toolSpacer: { flex: 1 },
  tool: {
    flex: 1,
    minHeight: 124,
    padding: 14,
    gap: 4,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  toolName: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  toolDesc: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
});
