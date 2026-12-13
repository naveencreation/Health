import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDailyLog, useFoodData } from '@/context';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { MEAL_BY_ID } from '@/services/domain/meals';
import { scaleNutrition } from '@/services/domain/nutritionMath';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { formatLoggedServing } from '../services/portion';

interface FoodDetailScreenProps {
  itemId: string;
  date: string;
  onBack: () => void;
}

/** A draft for one logged item; Done commits the quantity to the selected day. */
export const FoodDetailScreen: React.FC<FoodDetailScreenProps> = ({ itemId, date, onBack }) => {
  const insets = useSafeAreaInsets();
  const { dailyLogs, currentLog, selectedDate, updateMealQuantity, removeMealItem } = useDailyLog();
  const { foodDatabase } = useFoodData();
  const log = dailyLogs?.[date] ?? (selectedDate === date ? currentLog : undefined);
  const item = log?.meals?.find(food => food.id === itemId);
  const [quantity, setQuantity] = useState(() => item?.quantity || 1);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const canEdit = Boolean(item && selectedDate === date);

  // Match the existing log mutation's fallback for older entries without baseNutrition.
  const catalogFood = item && foodDatabase.find(food => food.id === item.foodId);
  const base = item && (item.baseNutrition ?? catalogFood ?? {
    calories: item.calories / (item.quantity || 1),
    protein: item.protein / (item.quantity || 1),
    carbs: item.carbs / (item.quantity || 1),
    fat: item.fat / (item.quantity || 1),
    fiber: (item.fiber || 0) / (item.quantity || 1),
  });
  const nutrition = base ? scaleNutrition(base, quantity) : null;
  const save = () => {
    if (!item || !canEdit) return;
    if (quantity !== item.quantity) updateMealQuantity(item.id, quantity);
    onBack();
  };
  const decrease = () => setQuantity(value => value > 1 ? Math.round((value - 1) * 10) / 10 : 0.5);
  const increase = () => setQuantity(value => Math.min(20, value === 0.5 ? 1 : Math.round((value + 1) * 10) / 10));

  return (
    <View style={styles.screen}>
      <View style={styles.nav}>
        <Pressable onPress={onBack} style={styles.navButton} accessibilityRole="button" accessibilityLabel="Back to today">
          <Ionicons name="arrow-back" size={21} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.navTitle}>Food details</Text>
        {item && canEdit ? <Pressable onPress={() => setConfirmRemove(true)} style={styles.navButton} accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`}>
          <Ionicons name="trash-outline" size={20} color={Colors.dangerDark} />
        </Pressable> : <View style={styles.navButton} />}
      </View>
      {!item || !nutrition ? <View style={styles.unavailable}><Text style={styles.unavailableTitle}>Food no longer available</Text><Text style={styles.muted}>Return to your meals and choose another food.</Text></View> : <>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            {item.imageUrl && !imageFailed ? <Image source={{ uri: item.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setImageFailed(true)} /> : <View style={styles.heroFallback}><Ionicons name="restaurant-outline" size={42} color={Colors.primaryDark} /></View>}
          </View>
          <View style={styles.identity}>
            <View style={styles.mealPill}><Text style={styles.mealPillText}>{MEAL_BY_ID[item.mealType]?.label ?? 'Meal'}</Text></View>
            <Text style={styles.title} accessibilityRole="header">{item.name}</Text>
            <Text style={styles.muted}>Logged serving · {formatLoggedServing(quantity, item.servingUnit)}</Text>
            <View style={styles.portionRow}>
              <View style={styles.portionCopy}><Text style={styles.sectionLabel}>Servings</Text><Text style={styles.portionHint}>Adjust the amount eaten</Text></View>
              <View style={styles.stepper}>
                <Pressable style={styles.stepButton} onPress={decrease} disabled={!canEdit || quantity <= 0.5} accessibilityRole="button" accessibilityLabel="Decrease serving" accessibilityState={{ disabled: !canEdit || quantity <= 0.5 }}><Ionicons name="remove" size={19} color={quantity <= 0.5 ? Colors.textLight : Colors.textPrimary} /></Pressable>
                <Text style={styles.quantity} accessibilityLabel={`${quantity} servings`}>{quantity}</Text>
                <Pressable style={styles.stepButton} onPress={increase} disabled={!canEdit || quantity >= 20} accessibilityRole="button" accessibilityLabel="Increase serving" accessibilityState={{ disabled: !canEdit || quantity >= 20 }}><Ionicons name="add" size={19} color={quantity >= 20 ? Colors.textLight : Colors.textPrimary} /></Pressable>
              </View>
            </View>
          </View>
          <View style={styles.nutrition}>
            <View style={styles.calorieRow}><View><Text style={styles.sectionLabel}>Calories</Text><Text style={styles.portionHint}>For this serving</Text></View><Text style={styles.calories}>{nutrition.calories.toLocaleString()} <Text style={styles.calorieUnit}>kcal</Text></Text></View>
            <View style={styles.macroGrid}>{[
              { label: 'Protein', amount: nutrition.protein, color: Colors.protein, bg: Colors.proteinLight },
              { label: 'Fat', amount: nutrition.fat, color: Colors.fat, bg: Colors.fatLight },
              { label: 'Carbs', amount: nutrition.carbs, color: Colors.carbsDark, bg: Colors.carbsLight },
              { label: 'Fibre', amount: nutrition.fiber, color: Colors.fiber, bg: Colors.fiberLight },
            ].map(macro => <View key={macro.label} style={styles.macro}><View style={[styles.macroDot, { backgroundColor: macro.bg }]}><View style={[styles.dot, { backgroundColor: macro.color }]} /></View><Text style={styles.macroLabel}>{macro.label}</Text><Text style={styles.macroValue}>{macro.amount} <Text style={styles.gram}>g</Text></Text></View>)}</View>
          </View>
          {!canEdit && <Text style={styles.warning}>Return to the selected day to edit this food.</Text>}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}><Pressable onPress={save} disabled={!canEdit} style={[styles.done, !canEdit && styles.doneDisabled]} accessibilityRole="button" accessibilityLabel="Save food changes"><Text style={styles.doneText}>Done</Text></Pressable></View>
        <ConfirmationModal visible={confirmRemove} title="Remove food?" message={`${item.name} will be removed from ${MEAL_BY_ID[item.mealType]?.label ?? 'this meal'}.`} confirmText="Remove" cancelText="Keep" confirmStyle="destructive" iconName="trash-outline" onCancel={() => setConfirmRemove(false)} onConfirm={() => { if (canEdit) { setConfirmRemove(false); removeMealItem(item.id); onBack(); } }} />
      </>}
    </View>
  );
};

const styles = StyleSheet.create({
  screen:{flex:1,backgroundColor:Colors.background},nav:{height:60,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16},navButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},navTitle:{fontFamily:Fonts.urbanist.bold,fontSize:17,color:Colors.textPrimary},content:{paddingHorizontal:16,paddingBottom:24,gap:12},hero:{height:150,borderRadius:16,overflow:'hidden',backgroundColor:Colors.primaryLight},heroFallback:{flex:1,alignItems:'center',justifyContent:'center'},identity:{backgroundColor:Colors.card,borderWidth:1,borderColor:Colors.borderWhisper,borderRadius:16,padding:18},mealPill:{alignSelf:'flex-start',paddingHorizontal:10,paddingVertical:5,borderRadius:8,backgroundColor:Colors.primaryLight},mealPillText:{fontFamily:Fonts.urbanist.semiBold,fontSize:12,color:Colors.primaryDeep},title:{fontFamily:Fonts.urbanist.bold,fontSize:26,lineHeight:31,color:Colors.textPrimary,marginTop:12},muted:{fontFamily:Fonts.urbanist.regular,fontSize:14,color:Colors.textSecondary,marginTop:5},portionRow:{flexDirection:'row',alignItems:'center',marginTop:20},portionCopy:{flex:1},sectionLabel:{fontFamily:Fonts.urbanist.bold,fontSize:15,color:Colors.textPrimary},portionHint:{fontFamily:Fonts.urbanist.regular,fontSize:12,color:Colors.textSecondary,marginTop:3},stepper:{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:Colors.borderMedium,borderRadius:12},stepButton:{width:42,height:42,alignItems:'center',justifyContent:'center'},quantity:{minWidth:32,textAlign:'center',fontFamily:Fonts.urbanist.bold,fontSize:16,color:Colors.textPrimary},nutrition:{backgroundColor:Colors.card,borderWidth:1,borderColor:Colors.borderWhisper,borderRadius:16,padding:18},calorieRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},calories:{fontFamily:Fonts.urbanist.bold,fontSize:30,color:Colors.textPrimary},calorieUnit:{fontFamily:Fonts.urbanist.semiBold,fontSize:13,color:Colors.textSecondary},macroGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:18},macro:{flexBasis:'48%',flexGrow:1,backgroundColor:Colors.surfaceLow,borderRadius:12,padding:12},macroDot:{width:22,height:22,borderRadius:11,alignItems:'center',justifyContent:'center'},dot:{width:8,height:8,borderRadius:4},macroLabel:{fontFamily:Fonts.urbanist.medium,fontSize:12,color:Colors.textSecondary,marginTop:7},macroValue:{fontFamily:Fonts.urbanist.bold,fontSize:18,color:Colors.textPrimary,marginTop:2},gram:{fontFamily:Fonts.urbanist.medium,fontSize:12,color:Colors.textSecondary},footer:{backgroundColor:Colors.background,paddingHorizontal:16,paddingTop:10},done:{height:50,borderRadius:12,backgroundColor:Colors.primary,alignItems:'center',justifyContent:'center'},doneDisabled:{opacity:.45},doneText:{fontFamily:Fonts.urbanist.bold,fontSize:16,color:Colors.onPrimary},warning:{fontFamily:Fonts.urbanist.medium,fontSize:13,color:Colors.warningDark},unavailable:{padding:24},unavailableTitle:{fontFamily:Fonts.urbanist.bold,fontSize:18,color:Colors.textPrimary},
});
