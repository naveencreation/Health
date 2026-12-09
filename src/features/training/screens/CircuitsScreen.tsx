import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale } from '@/components/motion';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import { CircuitEditorSheet, blankCircuit } from '../components/CircuitEditorSheet';
import { CircuitPlayer } from '../components/CircuitPlayer';
import { PfEmpty } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { circuitTotalSec, clock } from '../services/circuitMath';
import { Circuit, circuitStore, newLocalId, prefsStore } from '../services/trainingLocal';

export interface CircuitsScreenProps {
  onBack: () => void;
  backLabel?: string;
}

/** Timed circuits: your list, the editor sheet and the full-screen player. */
export const CircuitsScreen: React.FC<CircuitsScreenProps> = ({ onBack, backLabel = 'Back' }) => {
  const { data, update } = useLocalStore(circuitStore);
  const prefs = useLocalStore(prefsStore).data;
  const [editing, setEditing] = useState<Circuit | null>(null);
  const [playing, setPlaying] = useState<Circuit | null>(null);

  const saveCircuit = (c: Circuit) => {
    update(cur => ({
      ...cur,
      circuits: cur.circuits.some(x => x.id === c.id)
        ? cur.circuits.map(x => (x.id === c.id ? c : x))
        : [...cur.circuits, c],
    }));
    setEditing(null);
  };

  return (
    <View style={styles.container} testID="circuits-screen">
      <SubScreenHeader
        title="Timed circuits"
        subtitle="Work and rest by the clock"
        backLabel={backLabel}
        onBack={onBack}
        right={
          <HeaderIconButton
            icon="add"
            label="New circuit"
            onPress={() => setEditing(blankCircuit())}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {data.circuits.map(c => (
          <View key={c.id} style={styles.card} testID={`circuit-${c.id}`}>
            <PressableScale
              onPress={() => setEditing(c)}
              style={styles.cardText}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${c.name}`}
            >
              <Text style={styles.name}>{c.name}</Text>
              <Text
                style={styles.meta}
              >{`${c.steps.length} exercises · ${c.rounds} rounds · ${clock(circuitTotalSec(c))}`}</Text>
              <Text style={styles.steps} numberOfLines={2}>
                {c.steps.map(s => s.name).join(' · ')}
              </Text>
            </PressableScale>
            <PressableScale
              onPress={() => setPlaying(c)}
              style={styles.play}
              accessibilityRole="button"
              accessibilityLabel={`Start ${c.name}`}
              testID={`play-${c.id}`}
            >
              <Ionicons name="play" size={22} color={Colors.onPrimary} />
            </PressableScale>
          </View>
        ))}
        {data.circuits.length === 0 ? (
          <PfEmpty
            icon="timer-outline"
            title="New circuit"
            body="Work and rest by the clock, round after round."
            action={{ label: 'New circuit', onPress: () => setEditing(blankCircuit()) }}
          />
        ) : null}
        {data.log.length ? (
          <Text
            style={styles.footer}
          >{`${data.log.length} circuit ${data.log.length === 1 ? 'run' : 'runs'} saved on this phone`}</Text>
        ) : null}
      </ScrollView>

      <CircuitEditorSheet
        circuit={editing}
        onClose={() => setEditing(null)}
        onSave={saveCircuit}
        onDelete={id => {
          update(cur => ({ ...cur, circuits: cur.circuits.filter(c => c.id !== id) }));
          setEditing(null);
        }}
      />

      {playing ? (
        <CircuitPlayer
          circuit={playing}
          leadSec={prefs.circuitLeadSec}
          dim={prefs.circuitDim}
          onClose={() => setPlaying(null)}
          onFinished={sec =>
            update(cur => ({
              ...cur,
              log: [
                { id: newLocalId('cl'), circuitName: playing.name, date: toDateString(), sec },
                ...cur.log,
              ].slice(0, 200),
            }))
          }
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  cardText: { flex: 1, gap: 2, minHeight: 56, justifyContent: 'center' },
  name: { fontFamily: Fonts.urbanist.bold, fontSize: 17, color: Colors.textPrimary },
  meta: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  steps: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textMuted },
  play: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.training,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  footer: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textMuted,
    paddingTop: 8,
  },
});
