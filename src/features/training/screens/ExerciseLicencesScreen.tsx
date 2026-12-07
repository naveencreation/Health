import React, { useMemo, useState } from 'react';
import { FlatList, Linking, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { EXERCISE_MANIFEST } from '../data/exerciseManifest';

export interface ExerciseLicencesScreenProps {
  onBack: () => void;
  backLabel?: string;
}

export const ExerciseLicencesScreen: React.FC<ExerciseLicencesScreenProps> = ({
  onBack,
  backLabel = 'Back to training settings',
}) => {
  const [showAllCredits, setShowAllCredits] = useState(false);

  const visibleEntries = useMemo(
    () => (showAllCredits ? EXERCISE_MANIFEST : EXERCISE_MANIFEST.slice(0, 18)),
    [showAllCredits]
  );

  return (
    <View style={styles.root} testID="exercise-licences-screen">
      <SubScreenHeader title="Exercise art & licences" backLabel={backLabel} onBack={onBack} />

      <FlatList
        data={visibleEntries}
        keyExtractor={item => item.slug}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <View style={styles.card}>
              <Text style={Typography.headlineSm}>Workout Guide and Everkinetic artwork</Text>
              <Text style={[Typography.bodyMd, styles.muted, styles.mt8]}>
                Exercise demonstration illustrations ({EXERCISE_MANIFEST.length} exercises, 2 to 3
                poses each) come from Workout Guide by Bryl Lim, adapting foundational vector
                artwork from Everkinetic under Creative Commons Attribution-ShareAlike 4.0
                International (CC BY-SA 4.0).
              </Text>
              <Text style={[Typography.bodySm, styles.muted, styles.mt8]}>
                Changes made: XML headers stripped, paths converted to relative commands on a coarse
                one-unit grid, each exercise cropped to a square view around its kept poses, frames
                with much heavier lines left out, line weight boosted at render time, and the
                remaining poses cross-faded in slate ink. The adapted artwork is shared under the
                same CC BY-SA 4.0 licence.
              </Text>
              <View style={styles.mt12}>
                <Button
                  label="View CC BY-SA 4.0 licence"
                  variant="secondary"
                  size="sm"
                  icon="open-outline"
                  accessibilityLabel="Open the CC BY-SA 4.0 licence in your browser"
                  onPress={() =>
                    Linking.openURL('https://creativecommons.org/licenses/by-sa/4.0/').catch(
                      () => {}
                    )
                  }
                />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={Typography.headlineSm}>Body map and interface assets</Text>
              <Text style={[Typography.bodyMd, styles.muted, styles.mt8]}>
                Interactive male and female anatomy SVG polygons come from
                react-native-body-highlighter (MIT licence), recoloured to the app&apos;s indigo and
                slate tokens.
              </Text>
              <Text style={[Typography.bodySm, styles.muted, styles.mt8]}>
                Typography: Urbanist (SIL Open Font Licence 1.1). Icons: Ionicons (MIT licence). All
                written exercise steps and cues are original copy written for this app.
              </Text>
            </View>

            <View style={styles.rowBetween}>
              <Text style={Typography.headlineSm}>
                Per-exercise credits ({EXERCISE_MANIFEST.length})
              </Text>
              <Button
                label={showAllCredits ? 'Show fewer' : `Show all ${EXERCISE_MANIFEST.length}`}
                variant="ghost"
                size="sm"
                accessibilityLabel={showAllCredits ? 'Show fewer credits' : 'Show all credits'}
                onPress={() => setShowAllCredits(prev => !prev)}
              />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.creditRow}>
            <Text style={styles.creditName}>{item.name}</Text>
            <Text style={[Typography.bodySm, styles.muted]}>
              {item.attribution.creator} · {item.attribution.license}
              {item.attribution.sourceName ? ` · Adapted from ${item.attribution.sourceName}` : ''}
            </Text>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 10,
  },
  headerStack: {
    gap: 12,
    marginBottom: 8,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  creditRow: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
  },
  creditName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  muted: {
    color: Colors.textSecondary,
  },
  mt8: {
    marginTop: 8,
  },
  mt12: {
    marginTop: 12,
  },
});
