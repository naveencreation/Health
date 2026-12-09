import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ToolCalculator } from '../components/ToolCalculators';
import { getTool } from '../services/toolsCatalog';

export interface ToolDetailScreenProps {
  toolId?: string;
  onBack: () => void;
  backLabel?: string;
}

/** One calculator: result card, inputs (steppers + ruler sheets), extras and a note. */
export const ToolDetailScreen: React.FC<ToolDetailScreenProps> = ({
  toolId,
  onBack,
  backLabel = 'Back to tools',
}) => {
  const tool = getTool(toolId);
  return (
    <View style={styles.container} testID="tool-detail-screen">
      <SubScreenHeader title={tool.title} backLabel={backLabel} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ToolCalculator key={tool.id} toolId={tool.id} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
});
