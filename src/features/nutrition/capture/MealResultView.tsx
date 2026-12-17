import React, { useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale, StaggerIn } from '@/components/motion';
import { Fonts } from '@/theme/typography';
import { Enter, MotionDurations } from '@/theme/motion';
import { mealLabel } from '@/services/domain/meals';
import { ContextChips } from './ContextChips';
import { ImmersiveBackdrop } from './ImmersiveBackdrop';
import { Immersive, immersiveLayout, immersiveText } from './immersiveStyles';
import { formatPortion, itemGrams, resultTotals, scaleItem } from './mealPhotoMath';
import { DayImpactPanel, ResultMetrics } from './ResultMetrics';
import type { MealResultViewProps, ResultItem } from './types';

function FoodRow({
  item,
  canRemove,
  onOpenPortion,
  onRemove,
}: {
  item: ResultItem;
  canRemove: boolean;
  onOpenPortion: (key: string) => void;
  onRemove: (key: string) => void;
}) {
  const { base, qty } = item;
  const kcal = scaleItem(base, qty).calories;
  const portion = formatPortion(qty, base.unit);
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {base.name}
        </Text>
        <Text style={styles.rowDetail}>{`${itemGrams(base, qty)} g · ${kcal} kcal`}</Text>
      </View>
      <PressableScale
        onPress={() => onOpenPortion(item.key)}
        style={[styles.portion, base.confidence === 'low' && styles.portionWarn]}
        accessibilityRole="button"
        accessibilityLabel={`${base.name}, ${portion}. Change portion`}
        hitSlop={6}
      >
        <Text style={styles.portionText}>{portion}</Text>
        <Ionicons name="chevron-down" size={12} color={Immersive.white72} />
      </PressableScale>
      {canRemove ? (
        <PressableScale
          onPress={() => onRemove(item.key)}
          style={styles.remove}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${base.name}`}
          hitSlop={6}
        >
          <Ionicons name="close" size={18} color={Immersive.white50} />
        </PressableScale>
      ) : (
        <View style={styles.remove} />
      )}
    </View>
  );
}

export function MealResultView(props: MealResultViewProps) {
  const { photoUri, result, items, mealSlot, isSaving, dayImpact } = props;
  const insets = useSafeAreaInsets();
  const totals = useMemo(() => resultTotals(items), [items]);
  const slot = mealLabel(mealSlot);
  const conf = result.confidence;

  return (
    <View style={immersiveLayout.fill}>
      <ImmersiveBackdrop photoUri={photoUri} />
      <Animated.View style={styles.flex} entering={Enter.fade(MotionDurations.sheet)}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 170 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.toolbar}>
            <PressableScale
              onPress={props.onClose}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={4}
            >
              <Ionicons name="chevron-down" size={24} color={Immersive.white} />
            </PressableScale>
          </View>
          <ContextChips
            mealSlot={mealSlot}
            place={props.place}
            cooking={props.cooking}
            fromBarcode={props.fromBarcode}
            onChangeMealSlot={props.onChangeMealSlot}
            onChangePlace={props.onChangePlace}
            onChangeCooking={props.onChangeCooking}
          />
          <Text style={[immersiveText.title, styles.title]} accessibilityRole="header">
            {result.name}
          </Text>
          {conf !== 'high' ? (
            <Text style={[styles.conf, conf === 'low' && styles.confLow]}>
              {conf === 'low' ? 'Not sure — check the amounts' : 'Fairly sure'}
            </Text>
          ) : null}
          <StaggerIn style={styles.items}>
            {items.map(item => (
              <FoodRow
                key={item.key}
                item={item}
                canRemove={items.length > 1}
                onOpenPortion={props.onOpenPortion}
                onRemove={props.onRemoveItem}
              />
            ))}
          </StaggerIn>
          <PressableScale
            onPress={props.onAddMissing}
            style={styles.add}
            accessibilityRole="button"
            accessibilityLabel="Add something it missed"
          >
            <Ionicons name="add" size={18} color={Immersive.white50} />
            <Text style={styles.addText}>Add something it missed</Text>
          </PressableScale>
          <ResultMetrics totals={totals} />
          <DayImpactPanel impact={dayImpact} totals={totals} notes={result.notes} />
        </ScrollView>
      </Animated.View>
      <View
        style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 10 }]}
        pointerEvents="box-none"
      >
        <Svg
          style={StyleSheet.absoluteFill}
          width="100%"
          height="100%"
          preserveAspectRatio="none"
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={Immersive.base} stopOpacity={0} />
              <Stop offset="0.3" stopColor={Immersive.base} stopOpacity={0.9} />
              <Stop offset="1" stopColor={Immersive.base} stopOpacity={0.95} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#bar)" />
        </Svg>
        <PressableScale
          onPress={props.onLog}
          disabled={isSaving}
          size="large"
          style={[immersiveLayout.primaryPill, isSaving && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel={`Log to ${slot}, ${totals.calories.toLocaleString('en-US')} kilocalories`}
          accessibilityState={{ disabled: isSaving, busy: isSaving }}
        >
          {isSaving ? (
            <ActivityIndicator color={Immersive.ink} />
          ) : (
            <>
              <Text style={immersiveText.pillText}>{`Log to ${slot}`}</Text>
              <Text
                style={[immersiveText.pillText, styles.kcal]}
              >{`· ${totals.calories.toLocaleString('en-US')} kcal`}</Text>
            </>
          )}
        </PressableScale>
        <PressableScale
          onPress={props.onRetake}
          style={styles.retake}
          accessibilityRole="button"
          accessibilityLabel="Retake photo"
          hitSlop={8}
        >
          <Text style={styles.retakeText}>Retake</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 22 },
  toolbar: { height: 52, flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: 48,
    height: 48,
    marginLeft: -4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 22 },
  conf: {
    marginTop: 6,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: '#B9E3BC',
  },
  confLow: { color: Immersive.amber },
  items: { marginTop: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowText: { flex: 1 },
  rowName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: Immersive.white,
  },
  rowDetail: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    marginTop: 1,
    color: Immersive.white50,
  },
  portion: {
    height: 38,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 19,
    backgroundColor: Immersive.glass,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  portionWarn: { borderWidth: 1.5, borderColor: Immersive.amberRing },
  portionText: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Immersive.white },
  remove: { width: 28, height: 38, alignItems: 'center', justifyContent: 'center' },
  add: {
    marginTop: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: Immersive.glass2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  addText: { fontFamily: Fonts.urbanist.medium, fontSize: 15, color: Immersive.white50 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 22,
    paddingTop: 14,
  },
  disabled: { opacity: 0.8 },
  kcal: { color: Immersive.grey, fontFamily: Fonts.urbanist.semiBold },
  retake: { alignSelf: 'center', minHeight: 40, justifyContent: 'center', marginTop: 4 },
  retakeText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Immersive.white72 },
});
