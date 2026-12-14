import React, { useState, useMemo, useEffect, useCallback, useDeferredValue, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  Pressable,
  ScrollView,
  FlatList,
  Platform,
  KeyboardAvoidingView,
  Alert,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Enter, Exit, Layout, MotionCurves, MotionDurations } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { FoodItem, MealType, LoggedMealItem } from '@/types';
import { useFoodData, useDailyLog } from '@/context';
import { useUndoToast } from '@/hooks/useUndoToast';
import { PressableScale } from '@/components/motion/PressableScale';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { useFrozenWhileClosing, usePresence } from '@/components/motion/usePresence';
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodIconBadge } from '@/components/common/FoodIconBadge';
import { getFoodDescription } from '@/data/foodDatabase';
import {
  DEFAULT_FOOD_FILTER,
  MEAL_FILTERS,
  categoryOfFilter,
  defaultCategoryForMeal,
  type FoodFilterId,
} from '@/data/foodCatalog';
import {
  HeaderIconButton,
  ProfileButton,
  SheetHeader,
  SubScreenHeader,
} from '@/components/profile/ProfileUI';
import { useNutrition } from '../hooks/useNutrition';
import { allowanceKcal, sumMeals } from '@/services/domain/nutritionMath';
import { mealLabel, mealTarget as mealTargetKcal } from '@/services/domain/meals';
import {
  CATALOG_PORTION,
  buildCustomFood,
  canSaveCustomFood,
  filterFoods,
  foodFromLoggedItem,
  formatServingUnit,
  logDayLabel,
  loggedQuantities,
  mealItemsOnPreviousDay,
  portionNutrition,
  portionUnitLabel,
} from '../services';
import {
  LabeledInput,
  MacroSummary,
  MealBudgetBar,
  MealImpact,
  MealSwitcher,
  PortionStepper,
  SectionLabel,
  foodUiStyles as ui,
  formatQty,
} from '../components/FoodLogUI';

const noop = () => {};

interface FoodLogModalProps {
  visible: boolean;
  mealType: MealType;
  onClose: () => void;
  onOpenFoodVision?: () => void;
  onOpenBarcodeScanner?: () => void;
  prefillBarcode?: string | null;
  /**
   * True when the sheet reopens after the barcode scanner or camera: keep the query and chip
   * the user had. Any other opening (a meal's +) starts clean.
   */
  resumeSession?: boolean;
}

const HIT_SLOP_4 = { top: 4, bottom: 4, left: 4, right: 4 };
// 38 px tinted trigger + 3 px each side = 44 px target
const HIT_SLOP_3 = { top: 3, bottom: 3, left: 3, right: 3 };

/** "×N" count; pops in (0.6 to 1) when the food gets logged for the first time while the row is visible. */
const CountBadge: React.FC<{ label: string; animate: boolean }> = ({ label, animate }) => {
  const reduced = useReducedMotionPref();
  const scale = useSharedValue(animate && !reduced ? 0.6 : 1);
  useEffect(() => {
    if (animate && !reduced) {
      scale.value = withTiming(1, {
        duration: MotionDurations.standard,
        easing: MotionCurves.decelerate,
      });
    }
  }, [animate, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.countBadge, style]} testID="food-count-badge">
      <Text style={styles.countBadgeText}>{label}</Text>
    </Animated.View>
  );
};

interface FoodItemRowProps {
  item: FoodItem;
  loggedCount: number;
  isFirst: boolean;
  isLast: boolean;
  onSelect: (item: FoodItem) => void;
  onQuickAdd: (item: FoodItem) => void;
}

const FoodItemRow = React.memo<FoodItemRowProps>(
  ({ item, loggedCount, isFirst, isLast, onSelect, onQuickAdd }) => {
    const logged = loggedCount > 0;
    // Rows that scroll into view already logged never pop; only a first log while on screen does
    const loggedOnMount = useRef(logged);
    return (
      <View
        style={[
          styles.listCardSlice,
          isFirst && styles.listCardTop,
          isLast && styles.listCardBottom,
        ]}
      >
        {!isFirst ? <View style={ui.divider} /> : null}
        {/* Quick add is a sibling, not a child: nested buttons are invalid on web and for screen readers */}
        <View style={styles.foodRowWrap}>
          <Pressable
            style={({ pressed }) => [styles.foodRow, pressed && styles.rowPressed]}
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${formatServingUnit(item.servingUnit)}, ${item.calories} calories${logged ? `, logged ${formatQty(loggedCount)} times` : ''}. Opens details`}
          >
            <FoodIconBadge item={item} size={48} />
            <View style={styles.foodText}>
              <View style={styles.foodNameRow}>
                <Text style={styles.foodName} numberOfLines={1}>
                  {item.name}
                </Text>
                {logged ? (
                  <CountBadge
                    label={`×${formatQty(loggedCount)}`}
                    animate={!loggedOnMount.current}
                  />
                ) : null}
              </View>
              <Text style={ui.rowSubtitle} numberOfLines={1}>
                {formatServingUnit(item.servingUnit)} ·{' '}
                <Text style={styles.foodKcal}>{item.calories} kcal</Text>
                {item.protein >= 1 ? ` · ${Math.round(item.protein)} g protein` : ''}
              </Text>
            </View>
          </Pressable>
          <PressableScale
            size="small"
            haptic="light"
            style={[styles.addBtn, logged && styles.addBtnLogged]}
            onPress={() => onQuickAdd(item)}
            hitSlop={HIT_SLOP_3}
            accessibilityRole="button"
            accessibilityLabel={`Quick add 1 serving of ${item.name}`}
          >
            <Ionicons
              name="add"
              size={20}
              color={logged ? Colors.textSlate600 : Colors.primaryDark}
            />
          </PressableScale>
        </View>
      </View>
    );
  }
);
FoodItemRow.displayName = 'FoodItemRow';

/** One tappable row inside an options card (no-match and empty states). */
const OptionRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  accessibilityLabel: string;
  divider?: boolean;
}> = ({ icon, title, subtitle, onPress, accessibilityLabel, divider }) => (
  <>
    {divider ? <View style={ui.divider} /> : null}
    <Pressable
      style={({ pressed }) => [ui.row, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[ui.tile, { backgroundColor: Colors.primaryContainer }]}>
        <Ionicons name={icon} size={18} color={Colors.primaryDark} />
      </View>
      <View style={styles.flex1}>
        <Text style={ui.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={ui.rowSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
    </Pressable>
  </>
);

/** Chips that pick a list of foods by when/whose they are; the rest are food categories. */
const TIME_FILTER_IDS: readonly string[] = ['popular', 'recent', 'yesterday', 'all', 'custom'];

/** Time and ownership chips first (Popular, Recent, Yesterday, All, My foods), then categories. */
const groupFilters = (list: readonly { id: FoodFilterId; label: string }[]) => {
  const tagged = list.map(f => ({ ...f, isTime: TIME_FILTER_IDS.includes(f.id) }));
  return [...tagged.filter(f => f.isTime), ...tagged.filter(f => !f.isTime)];
};

/** A search with this few results also offers the ways to add what is missing. */
const THIN_RESULTS = 2;

type Toast = { title: string; detail: string; items: LoggedMealItem[] };

const FoodLogModalComponent: React.FC<FoodLogModalProps> = ({
  visible,
  mealType,
  onClose,
  onOpenFoodVision,
  onOpenBarcodeScanner,
  prefillBarcode,
  resumeSession = false,
}) => {
  const insets = useSafeAreaInsets();
  const { foodDatabase, addCustomFood } = useFoodData();
  const { dailyLogs, selectedDate } = useDailyLog();
  const { addMealItem, removeMealItem, mealCalories, mealsByType, calorieBudget, caloriesBurned } =
    useNutrition();

  const [selectedMealType, setSelectedMealType] = useState<MealType>(mealType);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FoodFilterId>(DEFAULT_FOOD_FILTER);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isCustomMode, setIsCustomMode] = useState(false);

  // Worked out while rendering (not in an effect after paint), so the first frame of an opening
  // already shows the fresh state instead of the previous query, filter or detail view.
  // A fresh opening (from a meal's +) clears the last search; coming back from the scanner keeps it.
  const [prevVisible, setPrevVisible] = useState(visible);
  const [prevMealType, setPrevMealType] = useState(mealType);
  // The food list mounts after the modal has slid in, so the slide is not shared with its first render
  const [listReady, setListReady] = useState(false);
  if (prevVisible !== visible || prevMealType !== mealType) {
    setPrevVisible(visible);
    setPrevMealType(mealType);
    setSelectedMealType(mealType);
    if (visible && !prevVisible) {
      setListReady(false);
      if (!resumeSession) {
        setSearchQuery('');
        setSelectedCategory(DEFAULT_FOOD_FILTER);
        setSelectedFood(null);
        setQuantity(1);
      }
    }
  }
  const handleShown = useCallback(() => setListReady(true), []);
  useEffect(() => {
    if (!visible || listReady) return;
    // Backstop when the platform never reports onShow
    const t = setTimeout(() => setListReady(true), MotionDurations.sheet + 120);
    return () => clearTimeout(t);
  }, [visible, listReady]);

  const mealTitle = mealLabel(selectedMealType);
  const categoriesList = MEAL_FILTERS[selectedMealType];

  const [customName, setCustomName] = useState('');
  const [customUnit, setCustomUnit] = useState('');
  const [customCals, setCustomCals] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customFiber, setCustomFiber] = useState('');
  const [customPhotoUri, setCustomPhotoUri] = useState<string | null>(null);
  const [customBarcode, setCustomBarcode] = useState<string | null>(null);

  // A barcode Open Food Facts didn't know: the user types the label in; the code is context, not a name
  useEffect(() => {
    if (prefillBarcode) {
      setCustomBarcode(prefillBarcode);
      setIsCustomMode(true);
    }
  }, [prefillBarcode]);

  const {
    toast,
    visible: toastVisible,
    show: showUndoToast,
    dismiss: handleDismissToast,
  } = useUndoToast<Toast>();
  const isReducedMotion = useReducedMotionPref();

  // Meal target: this meal's share of the day's allowance (budget + burned)
  const mealTarget = mealTargetKcal(allowanceKcal(calorieBudget, caloriesBurned), selectedMealType);
  const currentMealLogged = mealCalories[selectedMealType] || 0;

  const showToast = useCallback(
    (title: string, addedCals: number, items: LoggedMealItem[]) => {
      const left = mealTarget - (currentMealLogged + addedCals);
      const tail =
        left >= 0
          ? `${left} left for ${selectedMealType}`
          : `${-left} over for ${selectedMealType}`;
      showUndoToast({ title, detail: `+${addedCals} kcal · ${tail}`, items });
    },
    [mealTarget, currentMealLogged, selectedMealType, showUndoToast]
  );

  const handlePickCustomPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission required',
          'Please grant photo library access to add a custom food photo.'
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        setCustomPhotoUri(result.assets[0].uri);
      }
    } catch (err: any) {
      console.warn('Custom photo pick error:', err);
    }
  };

  // The input stays responsive; the list follows with the deferred query
  const deferredQuery = useDeferredValue(searchQuery);
  const filteredFoods = useMemo(
    () =>
      filterFoods({
        foods: foodDatabase,
        query: deferredQuery,
        filter: selectedCategory,
        meal: selectedMealType,
        logs: dailyLogs,
        selectedDate,
      }),
    [foodDatabase, deferredQuery, selectedCategory, selectedMealType, dailyLogs, selectedDate]
  );

  const handleSelectFood = useCallback((food: FoodItem) => {
    // The search field sits under the detail view now: drop the keyboard as it slides over
    Keyboard.dismiss();
    setSelectedFood(food);
    setQuantity(1);
  }, []);

  const handleBackFromDetail = useCallback(() => {
    // The portion is reset when the next food opens, so the closing view keeps its value
    setSelectedFood(null);
  }, []);

  const handleUndo = () => {
    toast?.items.forEach(item => removeMealItem(item.id));
    handleDismissToast();
  };

  const handleConfirmLog = () => {
    if (!selectedFood) return;
    const added = addMealItem(selectedMealType, selectedFood, quantity);
    showToast(`Added ${selectedFood.name}`, portionNutrition(selectedFood, quantity).calories, [
      added,
    ]);
    setSelectedFood(null);
  };

  const handleQuickAdd = useCallback(
    (food: FoodItem) => {
      const added = addMealItem(selectedMealType, food, 1);
      showToast(`Added ${food.name}`, food.calories, [added]);
    },
    [addMealItem, selectedMealType, showToast]
  );

  const currentMealItems = mealsByType[selectedMealType];
  const loggedMap = useMemo(() => loggedQuantities(currentMealItems), [currentMealItems]);

  const yesterdayMealItems = useMemo(
    () => mealItemsOnPreviousDay(dailyLogs, selectedDate, selectedMealType),
    [dailyLogs, selectedDate, selectedMealType]
  );

  const yesterdayMealTotalCals = useMemo(
    () => sumMeals(yesterdayMealItems).calories,
    [yesterdayMealItems]
  );

  const handleRepeatYesterdayMeal = useCallback(() => {
    if (yesterdayMealItems.length === 0) return;
    let totalAddedCals = 0;
    const added = yesterdayMealItems.map(meal => {
      totalAddedCals += meal.calories;
      return addMealItem(
        selectedMealType,
        foodFromLoggedItem(meal, foodDatabase),
        meal.quantity || 1
      );
    });
    showToast(`Logged yesterday's ${selectedMealType}`, totalAddedCals, added);
  }, [yesterdayMealItems, foodDatabase, addMealItem, selectedMealType, showToast]);

  const openCustom = useCallback((name = '') => {
    Keyboard.dismiss();
    setCustomName(name);
    setIsCustomMode(true);
  }, []);

  const closeCustom = () => {
    setIsCustomMode(false);
    setCustomBarcode(null);
  };

  const query = searchQuery.trim();
  const listTitle = query
    ? `Results for "${query}"`
    : selectedCategory === 'popular'
      ? `Popular for ${selectedMealType}`
      : categoriesList.find(c => c.id === selectedCategory)?.label || 'Foods';

  const renderFoodItem = useCallback(
    ({ item, index }: { item: FoodItem; index: number }) => (
      <FoodItemRow
        item={item}
        loggedCount={loggedMap.get(item.id) || 0}
        isFirst={index === 0}
        isLast={index === filteredFoods.length - 1}
        onSelect={handleSelectFood}
        onQuickAdd={handleQuickAdd}
      />
    ),
    [handleSelectFood, handleQuickAdd, loggedMap, filteredFoods.length]
  );

  const showRepeat = yesterdayMealItems.length > 0 && !query && selectedCategory !== 'yesterday';

  const renderListHeader = () => (
    <View>
      {showRepeat ? (
        <View style={styles.repeatCard}>
          <View style={[ui.tile, styles.repeatTile]}>
            <Ionicons name="refresh" size={18} color={Colors.primaryDark} />
          </View>
          <View style={styles.flex1}>
            <Text style={ui.rowTitle} numberOfLines={1}>
              {`Same as yesterday's ${selectedMealType}`}
            </Text>
            <Text style={ui.rowSubtitle}>
              {yesterdayMealItems.length} item{yesterdayMealItems.length > 1 ? 's' : ''} ·{' '}
              {yesterdayMealTotalCals} kcal
            </Text>
          </View>
          <PressableScale
            size="small"
            haptic="success"
            style={styles.repeatBtn}
            onPress={handleRepeatYesterdayMeal}
            accessibilityRole="button"
            accessibilityLabel={`Log all of yesterday's ${mealTitle}, ${yesterdayMealTotalCals} calories`}
          >
            <Text style={styles.repeatBtnText}>Log all</Text>
          </PressableScale>
        </View>
      ) : null}
      {filteredFoods.length > 0 ? <SectionLabel title={listTitle} /> : null}
    </View>
  );

  const renderListFooter = () =>
    query && filteredFoods.length > 0 && filteredFoods.length <= THIN_RESULTS ? (
      <View style={[ui.card, styles.thinCard]}>
        <OptionRow
          icon="add"
          title={`Create "${query}"`}
          subtitle="Enter calories once, reuse it later"
          onPress={() => openCustom(query)}
          accessibilityLabel="Create custom food"
        />
        {onOpenBarcodeScanner ? (
          <OptionRow
            divider
            icon="barcode-outline"
            title="Scan a barcode"
            subtitle="For packaged food"
            onPress={onOpenBarcodeScanner}
            accessibilityLabel="Scan barcode"
          />
        ) : null}
      </View>
    ) : filteredFoods.length > 0 ? (
      <Pressable
        style={({ pressed }) => [styles.createRow, pressed && ui.pressed]}
        onPress={() => openCustom(query)}
        accessibilityRole="button"
        accessibilityLabel="Create custom food"
      >
        <Ionicons name="add-circle-outline" size={18} color={Colors.primaryDark} />
        <Text style={styles.createRowText}>Not listed? Create a food</Text>
      </Pressable>
    ) : null;

  const renderListEmpty = () => {
    const searching = Boolean(query);
    const empty = searching
      ? {
          icon: 'search' as const,
          title: `No match for "${query}"`,
          body: 'Check the spelling, or add it yourself. It takes under a minute.',
        }
      : selectedCategory === 'yesterday'
        ? {
            icon: 'time-outline' as const,
            title: `No ${selectedMealType} logged yesterday`,
            body: 'What you log today shows up here tomorrow for one-tap logging.',
          }
        : selectedCategory === 'recent'
          ? {
              icon: 'time-outline' as const,
              title: 'No recent foods yet',
              body: 'Foods you log over the past 7 days appear here, whichever meal they were for.',
            }
          : selectedCategory === 'custom'
            ? {
                icon: 'create-outline' as const,
                title: 'No foods of your own yet',
                body: 'Foods you create are saved here for next time.',
              }
            : {
                icon: 'restaurant-outline' as const,
                title: 'Nothing in this category',
                body: 'Try another category, or search above.',
              };

    const options: React.ComponentProps<typeof OptionRow>[] = [];
    if (searching) {
      // Creating it is the sure way out, so it leads
      options.push({
        icon: 'add',
        title: `Create "${query}"`,
        subtitle: 'Enter calories once, reuse it later',
        onPress: () => openCustom(query),
        accessibilityLabel: 'Create custom food',
      });
    }
    if (searching && onOpenBarcodeScanner) {
      options.push({
        icon: 'barcode-outline',
        title: 'Scan a barcode',
        subtitle: 'For packaged food',
        onPress: onOpenBarcodeScanner,
        accessibilityLabel: 'Scan barcode',
      });
    }
    if (searching && onOpenFoodVision) {
      options.push({
        icon: 'camera-outline',
        title: 'Snap a photo',
        subtitle: 'Nomzo estimates it from your plate',
        onPress: onOpenFoodVision,
        accessibilityLabel: 'Scan food with AI camera',
      });
    }
    if (!searching && selectedCategory !== 'custom') {
      options.push({
        icon: 'star-outline',
        title: 'Browse popular foods',
        subtitle: `Common picks for ${selectedMealType}`,
        onPress: () => setSelectedCategory(DEFAULT_FOOD_FILTER),
        accessibilityLabel: 'Browse popular foods',
      });
    }
    if (!searching) {
      options.push({
        icon: 'add',
        title: 'Create a food',
        subtitle: 'Enter calories once, reuse it later',
        onPress: () => openCustom(query),
        accessibilityLabel: 'Create custom food',
      });
    }

    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Ionicons name={empty.icon} size={24} color={Colors.textSecondary} />
        </View>
        <Text style={styles.emptyTitle} accessibilityRole="header">
          {empty.title}
        </Text>
        <Text style={[ui.body, styles.center]}>{empty.body}</Text>
        <View style={[ui.card, styles.emptyCard]}>
          {options.map((o, i) => (
            <OptionRow key={o.title} {...o} divider={i > 0} />
          ))}
        </View>
      </View>
    );
  };

  const customForm = {
    name: customName,
    unit: customUnit,
    calories: customCals,
    carbs: customCarbs,
    protein: customProtein,
    fat: customFat,
    fiber: customFiber,
    photoUri: customPhotoUri,
  };
  const canSaveCustom = canSaveCustomFood(customForm);

  const handleCreateCustomFood = () => {
    if (!canSaveCustom) return;
    // Filed under the chip the user is browsing, else the meal's own category
    const category = categoryOfFilter(selectedCategory) ?? defaultCategoryForMeal(selectedMealType);
    const newFood = addCustomFood(buildCustomFood(customForm, category));

    const added = addMealItem(selectedMealType, newFood, 1);
    showToast(`Added ${newFood.name}`, newFood.calories, [added]);

    closeCustom();
    setCustomName('');
    setCustomUnit('');
    setCustomPhotoUri(null);
    setCustomCals('');
    setCustomCarbs('');
    setCustomProtein('');
    setCustomFat('');
    setCustomFiber('');
  };

  const footerPad = { paddingBottom: Math.max(16, insets.bottom + 8) };
  const projectedAddedCals = selectedFood ? portionNutrition(selectedFood, quantity).calories : 0;

  const renderDetail = (food: FoodItem) => {
    const unit = portionUnitLabel(food.servingUnit);
    const scaled = portionNutrition(food, quantity);
    return (
      <SafeAreaView style={styles.root} edges={['top']}>
        <View style={styles.detailTopBar}>
          <HeaderIconButton
            icon="chevron-back"
            label="Back to food list"
            onPress={handleBackFromDetail}
          />
        </View>
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.detailHero}>
            <FoodIconBadge item={food} size={84} />
            <View style={styles.flex1}>
              <Text style={ui.title} numberOfLines={2} accessibilityRole="header">
                {food.name}
              </Text>
              <Text style={styles.detailServing}>
                {formatServingUnit(food.servingUnit)} · {food.calories} kcal
              </Text>
              {food.categoryLabel ? (
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryBadgeText}>
                    {food.isCustom ? 'My food' : food.categoryLabel}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <View>
            <SectionLabel title={`Nutrition (for ${formatQty(quantity)} ${unit})`} />
            <MacroSummary
              calories={projectedAddedCals}
              protein={scaled.protein}
              carbs={scaled.carbs}
              fat={scaled.fat}
            />
          </View>

          <View>
            <SectionLabel title="Portion" />
            <PortionStepper
              value={quantity}
              unit={unit}
              onChange={setQuantity}
              presets={[...CATALOG_PORTION.presets]}
              step={CATALOG_PORTION.step}
              min={CATALOG_PORTION.min}
              max={CATALOG_PORTION.max}
            />
          </View>

          <Text style={[ui.body, styles.descText]}>{getFoodDescription(food)}</Text>
        </ScrollView>

        <View style={[styles.footer, footerPad]}>
          <MealImpact logged={currentMealLogged} adding={projectedAddedCals} target={mealTarget} />
          <ProfileButton
            label={`Add to ${mealTitle} · ${projectedAddedCals} kcal`}
            variant="primary"
            haptic="success"
            onPress={handleConfirmLog}
            accessibilityLabel={`Add to ${mealTitle}, ${projectedAddedCals} calories`}
          />
        </View>
      </SafeAreaView>
    );
  };

  const renderCustomForm = () => (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SubScreenHeader
        title="New food"
        subtitle={
          customBarcode
            ? `Barcode ${customBarcode} · saved to My foods`
            : 'Saved to My foods for next time'
        }
        onBack={closeCustom}
        backLabel="Back to food list"
      />
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {customPhotoUri ? (
            <View style={styles.photoPreview}>
              <Image source={{ uri: customPhotoUri }} style={styles.photoImg} contentFit="cover" />
              <Pressable
                style={({ pressed }) => [styles.photoRemove, pressed && ui.pressed]}
                onPress={() => setCustomPhotoUri(null)}
                hitSlop={HIT_SLOP_4}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
              >
                <Ionicons name="close" size={16} color={Colors.textInverse} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.photoSlot, pressed && styles.rowPressed]}
              onPress={handlePickCustomPhoto}
              accessibilityRole="button"
              accessibilityLabel="Pick photo for custom food"
            >
              <Ionicons name="image-outline" size={22} color={Colors.primaryDark} />
              <Text style={styles.photoSlotText}>Add a photo (optional)</Text>
            </Pressable>
          )}

          <View style={styles.formGroup}>
            <LabeledInput
              label="Name (required)"
              accessibilityLabel="Name"
              placeholder="e.g. Mom's besan chilla"
              value={customName}
              onChangeText={setCustomName}
              autoFocus={!!customBarcode}
            />
            <LabeledInput
              label="Serving"
              placeholder="e.g. piece, katori, bowl"
              value={customUnit}
              onChangeText={setCustomUnit}
            />
            <LabeledInput
              label="Calories per serving (required)"
              accessibilityLabel="Calories per serving"
              unit="kcal"
              keyboardType="numeric"
              placeholder="e.g. 150"
              value={customCals}
              onChangeText={setCustomCals}
            />
          </View>

          <View>
            <SectionLabel title="Macros (optional)" />
            <View style={styles.macroGrid}>
              {(
                [
                  ['Protein', customProtein, setCustomProtein, '6'],
                  ['Carbs', customCarbs, setCustomCarbs, '20'],
                  ['Fat', customFat, setCustomFat, '4'],
                  ['Fibre', customFiber, setCustomFiber, '2'],
                ] as const
              ).map(([label, value, setter, placeholder]) => (
                <View key={label} style={styles.macroCell}>
                  <LabeledInput
                    label={label}
                    unit="g"
                    keyboardType="numeric"
                    placeholder={`e.g. ${placeholder}`}
                    value={value}
                    onChangeText={setter}
                  />
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
        <View style={[styles.footer, footerPad]}>
          <ProfileButton
            label={`Save and add to ${mealTitle}`}
            variant="primary"
            onPress={handleCreateCustomFood}
            disabled={!canSaveCustom}
          />
          {!canSaveCustom ? (
            <Text style={styles.formHint}>Add a name and calories to save.</Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  const noMatch = Boolean(query) && filteredFoods.length === 0;

  const renderCatalog = () => (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SheetHeader
        title="Log food"
        subtitle={selectedDate ? logDayLabel(selectedDate) : undefined}
        onClose={onClose}
        closeLabel="Close food logger"
      />
      <View style={styles.top}>
        <MealSwitcher
          value={selectedMealType}
          onChange={m => {
            setSelectedMealType(m);
            setSelectedCategory(DEFAULT_FOOD_FILTER);
          }}
        />
        <View
          style={styles.budgetRow}
          accessible
          accessibilityLabel={`${mealTitle}: ${currentMealLogged} of ${mealTarget} calories`}
        >
          <MealBudgetBar logged={currentMealLogged} target={mealTarget} />
          <Text style={styles.budgetText}>
            <Text style={styles.budgetStrong}>{currentMealLogged}</Text> of {mealTarget} kcal
          </Text>
        </View>

        <View style={[styles.search, noMatch && styles.searchActive]}>
          <Ionicons name="search" size={18} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder={
              selectedMealType === 'breakfast'
                ? 'Search idli, dosa, eggs, oats'
                : 'Search roti, dal, paneer, rice'
            }
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={Colors.textMuted}
            returnKeyType="search"
            accessibilityLabel="Search foods"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              style={styles.searchIconBtn}
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search input"
            >
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </Pressable>
          ) : (
            <>
              {onOpenBarcodeScanner || onOpenFoodVision ? (
                <View style={styles.searchDivider} />
              ) : null}
              {onOpenBarcodeScanner ? (
                <Pressable
                  style={({ pressed }) => [styles.searchIconBtn, pressed && ui.pressed]}
                  onPress={onOpenBarcodeScanner}
                  accessibilityRole="button"
                  accessibilityLabel="Scan barcode on packaged food"
                >
                  <Ionicons name="barcode-outline" size={21} color={Colors.textPrimary} />
                </Pressable>
              ) : null}
              {onOpenFoodVision ? (
                <Pressable
                  style={({ pressed }) => [styles.searchIconBtn, pressed && ui.pressed]}
                  onPress={onOpenFoodVision}
                  accessibilityRole="button"
                  accessibilityLabel="Scan food with AI camera"
                >
                  <Ionicons name="camera-outline" size={21} color={Colors.primary} />
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </View>

      {query ? null : (
        <Animated.View
          entering={isReducedMotion ? undefined : Enter.fade(MotionDurations.micro)}
          exiting={isReducedMotion ? undefined : Exit.fade(MotionDurations.micro)}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroll}
            contentContainerStyle={styles.chips}
          >
            {groupFilters(categoriesList).map((cat, index, all) => {
              const on = selectedCategory === cat.id;
              const startsCategories = index > 0 && all[index - 1].isTime && !cat.isTime;
              return (
                <React.Fragment key={cat.id}>
                  {startsCategories ? <View style={styles.chipDivider} /> : null}
                  <Pressable
                    style={({ pressed }) => [
                      styles.chip,
                      on && styles.chipOn,
                      pressed && ui.pressed,
                    ]}
                    onPress={() => setSelectedCategory(cat.id)}
                    hitSlop={HIT_SLOP_4}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`Filter by ${cat.label}`}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{cat.label}</Text>
                  </Pressable>
                </React.Fragment>
              );
            })}
          </ScrollView>
        </Animated.View>
      )}

      {/* The list glides up into the space the chip row leaves while searching */}
      <Animated.View style={styles.flex1} layout={isReducedMotion ? undefined : Layout.reflow()}>
        {listReady ? (
          <FlatList
            style={styles.flex1}
            data={filteredFoods}
            keyExtractor={item => item.id}
            contentContainerStyle={[styles.listContent, { paddingBottom: 96 + insets.bottom }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            renderItem={renderFoodItem}
            ListHeaderComponent={renderListHeader()}
            ListFooterComponent={renderListFooter()}
            ListEmptyComponent={renderListEmpty()}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={5}
          />
        ) : null}
      </Animated.View>
    </SafeAreaView>
  );

  // The catalog stays mounted under the detail and custom views, which slide over it. The detail
  // keeps its food while it slides out, and the custom form stays mounted until it has gone.
  const { width: windowWidth } = useWindowDimensions();
  const subScreenWidth = Math.min(windowWidth, 480);
  const detailFood = useFrozenWhileClosing(selectedFood, MotionDurations.emphasized + 80);
  const customPresence = usePresence(isCustomMode, MotionDurations.emphasized + 80);
  const catalogCovered = selectedFood !== null || isCustomMode;

  return (
    <Modal
      visible={visible}
      animationType={isReducedMotion ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={selectedFood ? handleBackFromDetail : isCustomMode ? closeCustom : onClose}
      onShow={handleShown}
      statusBarTranslucent={true}
    >
      <StatusBar style="dark" />
      <View style={styles.root} accessibilityViewIsModal aria-modal>
        <View
          style={styles.flex1}
          accessibilityElementsHidden={catalogCovered}
          importantForAccessibility={catalogCovered ? 'no-hide-descendants' : 'auto'}
        >
          {renderCatalog()}
        </View>

        {detailFood.value ? (
          <SlideInSubScreen
            screenWidth={subScreenWidth}
            isClosing={selectedFood === null}
            onClosed={noop}
          >
            {renderDetail(detailFood.value)}
          </SlideInSubScreen>
        ) : null}

        {customPresence.mounted ? (
          <SlideInSubScreen screenWidth={subScreenWidth} isClosing={!isCustomMode} onClosed={noop}>
            {renderCustomForm()}
          </SlideInSubScreen>
        ) : null}

        {toastVisible && toast ? (
          <Animated.View
            style={[styles.toast, { bottom: Math.max(insets.bottom + 12, 20) }]}
            entering={isReducedMotion ? undefined : Enter.rise(MotionDurations.standard)}
            exiting={isReducedMotion ? undefined : Exit.sink(MotionDurations.standard)}
            accessibilityLiveRegion="polite"
          >
            <Ionicons name="checkmark-circle" size={20} color={Colors.primaryMuted} />
            <View style={styles.flex1}>
              <Text style={styles.toastTitle} numberOfLines={1}>
                {toast.title}
              </Text>
              <Text style={styles.toastDetail} numberOfLines={1}>
                {toast.detail}
              </Text>
            </View>
            {toast && toast.items.length > 0 ? (
              <PressableScale
                size="small"
                style={styles.toastBtn}
                onPress={handleUndo}
                accessibilityRole="button"
                accessibilityLabel="Undo food log"
              >
                <Text style={styles.toastUndo}>Undo</Text>
              </PressableScale>
            ) : null}
            <PressableScale
              size="small"
              style={styles.toastClose}
              onPress={handleDismissToast}
              accessibilityRole="button"
              accessibilityLabel="Dismiss toast"
            >
              <Ionicons name="close" size={16} color={Colors.textMuted} />
            </PressableScale>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex1: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  rowPressed: { backgroundColor: Colors.surfaceLow },
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 24 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
    backgroundColor: Colors.background,
  },

  top: { paddingHorizontal: 16, gap: 14 },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2 },
  budgetText: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  budgetStrong: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingLeft: 14,
    paddingRight: 2,
    gap: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.card,
  },
  searchActive: { borderColor: Colors.primary },
  searchInput: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  searchDivider: { width: 1, height: 22, backgroundColor: Colors.borderSubtle },
  searchIconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chipsScroll: { flexGrow: 0, marginTop: 14 },
  chips: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipDivider: { width: 1, height: 22, alignSelf: 'center', backgroundColor: Colors.borderSubtle },
  chipOn: { backgroundColor: Colors.inverseSurface, borderColor: Colors.inverseSurface },
  chipText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  chipTextOn: { color: Colors.textInverse },
  listContent: { paddingHorizontal: 16, paddingTop: 16, flexGrow: 1 },

  repeatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingLeft: 14,
    marginBottom: 24,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.primaryMuted,
    elevation: 0,
  },
  repeatTile: { backgroundColor: Colors.primaryContainer },
  repeatBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatBtnText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.onPrimary },

  // One card split across FlatList rows
  listCardSlice: {
    backgroundColor: Colors.card,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Colors.borderSubtle,
    overflow: 'hidden',
  },
  listCardTop: {
    borderTopWidth: 1,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderCurve: 'continuous',
  },
  listCardBottom: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderCurve: 'continuous',
  },
  foodRowWrap: { flexDirection: 'row', alignItems: 'center', paddingRight: 10 },
  foodRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 12,
    paddingRight: 12,
    paddingVertical: 10,
  },
  foodText: { flex: 1, minWidth: 0 },
  foodNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  foodName: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  foodKcal: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: Colors.primaryLight,
  },
  countBadgeText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.primaryDark },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderCurve: 'continuous',
    marginHorizontal: 3,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  addBtnLogged: { backgroundColor: Colors.surfaceInset, borderColor: Colors.borderSubtle },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    marginTop: 12,
  },
  createRowText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.primaryDark },

  empty: { alignItems: 'center', paddingTop: 16, gap: 6 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 18,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  emptyCard: { alignSelf: 'stretch', marginTop: 18 },
  thinCard: { marginTop: 16 },

  detailTopBar: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  detailHero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  detailServing: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: Colors.surfaceContainer,
  },
  categoryBadgeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  descText: { marginHorizontal: 4 },

  photoSlot: {
    height: 96,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.borderMedium,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoSlotText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: Colors.textSecondary },
  photoPreview: { alignSelf: 'flex-start' },
  photoImg: { width: 96, height: 96, borderRadius: 10, borderCurve: 'continuous' },
  photoRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formGroup: { gap: 16 },
  formHint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  macroGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  macroCell: { flexBasis: '45%', flexGrow: 1 },

  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    maxWidth: 448,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 6,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.inverseSurface,
    elevation: 0,
    zIndex: 200,
  },
  toastTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textInverse },
  toastDetail: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  toastBtn: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  toastUndo: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.primaryMuted },
  toastClose: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
});

export const FoodLogModal = React.memo(FoodLogModalComponent);
