import {
  FoodVisionResult,
  MealPhotoItem,
  MealPhotoResult,
  OutputValidationResult,
} from '../types/ai.types';
import { AIErrorMapper } from '../errors/AIErrorMapper';
import { reconcileAtwater } from '@/services/domain/nutritionMath';

const CLINICAL_DISCLAIMER_TAG =
  '\n\n*Medical Notice: Nomzo provides nutritional guidance only, not clinical prescriptions or medical diagnoses. Please consult your physician regarding medications or clinical conditions.*';

const MEDICATION_TERMS = [
  /\b(?:insulin|metformin|ozempic|wegovy|mounjaro|statin|steroids|blood\s*pressure\s*med)\b/i,
  /\b(?:prescribed|dosage|milligram|mg\s+dose)\b/i,
];

export class AIOutputValidator {
  /**
   * Validates and applies thermodynamic macro consistency checks to Food Vision outputs.
   */
  static validateFoodVisionResult(rawJsonText: string): OutputValidationResult<FoodVisionResult> {
    if (!rawJsonText || typeof rawJsonText !== 'string') {
      return {
        isValid: false,
        error: AIErrorMapper.createError(
          'INVALID_STRUCTURED_OUTPUT',
          'Gemini returned an empty response for food vision.',
          undefined,
          false
        ),
      };
    }

    let parsed: any;
    try {
      // Handle markdown code fences if model wrapped in ```json ... ```
      const cleanedJson = rawJsonText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleanedJson);
    } catch {
      return {
        isValid: false,
        error: AIErrorMapper.createError(
          'INVALID_STRUCTURED_OUTPUT',
          'Could not parse structured food JSON from Gemini.',
          undefined,
          false
        ),
      };
    }

    if (!parsed || typeof parsed !== 'object') {
      return {
        isValid: false,
        error: AIErrorMapper.createError(
          'INVALID_STRUCTURED_OUTPUT',
          'Vision payload was not a valid object.',
          undefined,
          false
        ),
      };
    }

    // Explicit check for non-food photo identification
    if (
      parsed.isFood === false ||
      (parsed.name && /not\s*(?:a\s*)?food|no\s*food/i.test(String(parsed.name))) ||
      (parsed.notes && /no\s*food\s*(?:or\s*drink\s*)?detected/i.test(String(parsed.notes)))
    ) {
      return {
        isValid: false,
        error: AIErrorMapper.createError(
          'INVALID_STRUCTURED_OUTPUT',
          'No recognizable food or drink detected in this image. Please snap a clear photo of your meal.',
          undefined,
          false
        ),
      };
    }

    const corrections: string[] = [];
    let wasCorrected = false;

    const name = String(parsed.name || 'Recognized Dish')
      .trim()
      .slice(0, 80);
    const category = parsed.category || 'curries';
    const categoryLabel = parsed.categoryLabel || 'Meals & Dishes';
    const servingUnit = String(parsed.servingUnit || 'portion')
      .trim()
      .slice(0, 40);
    const defaultServingSize = Math.max(1, Number(parsed.defaultServingSize) || 1);

    let carbs = Math.max(0, Math.min(500, Math.round(Number(parsed.carbs) || 0)));
    let protein = Math.max(0, Math.min(300, Math.round(Number(parsed.protein) || 0)));
    let fat = Math.max(0, Math.min(300, Math.round(Number(parsed.fat) || 0)));
    let fiber = Math.max(0, Math.min(80, Math.round(Number(parsed.fiber) || 0)));
    let reportedCalories = Math.max(10, Math.min(4000, Math.round(Number(parsed.calories) || 0)));

    // Thermodynamic Atwater Equation Consistency Check
    const reconciled = reconcileAtwater({ kcal: reportedCalories, protein, carbs, fat });
    if (reconciled.outcome === 'kcal_from_macros') {
      corrections.push(
        `Atwater Thermodynamic Discrepancy: Model reported ${reportedCalories} kcal, but ${carbs}g C, ${protein}g P, ${fat}g F totals ${reconciled.kcal} kcal. Rebalanced to ${reconciled.kcal} kcal.`
      );
      wasCorrected = true;
    } else if (reconciled.outcome === 'macros_from_kcal') {
      // Macros were zero but calories were high: a balanced split was estimated
      wasCorrected = true;
      corrections.push('Model omitted macronutrients; applied balanced baseline.');
    }
    ({ kcal: reportedCalories, protein, carbs, fat } = reconciled);

    const validatedResult: FoodVisionResult = {
      name,
      category,
      categoryLabel,
      servingUnit,
      defaultServingSize,
      calories: reportedCalories,
      carbs,
      protein,
      fat,
      fiber,
      confidence: parsed.confidence || (wasCorrected ? 'medium' : 'high'),
      notes: parsed.notes || '',
      atwaterCorrected: wasCorrected,
    };

    return {
      isValid: true,
      data: validatedResult,
      wasCorrected,
      correctionLog: corrections,
    };
  }

  /**
   * Validates a meal photo read as a list of foods: clamps every field, runs the Atwater check
   * per item, and reports a non-food photo as NO_FOOD_DETECTED.
   */
  static validateMealPhotoResult(rawJsonText: string): OutputValidationResult<MealPhotoResult> {
    const invalid = (message: string): OutputValidationResult<MealPhotoResult> => ({
      isValid: false,
      error: AIErrorMapper.createError('INVALID_STRUCTURED_OUTPUT', message, undefined, false),
    });

    if (!rawJsonText || typeof rawJsonText !== 'string') {
      return invalid('Gemini returned an empty response for the meal photo.');
    }

    let parsed: any;
    try {
      const cleanedJson = rawJsonText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleanedJson);
    } catch {
      return invalid('Could not parse structured meal JSON from Gemini.');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return invalid('Meal photo payload was not a valid object.');
    }

    const rawItems: unknown[] = Array.isArray(parsed.items) ? parsed.items : [];
    const looksNotFood =
      (parsed.name && /not\s*(?:a\s*)?food|no\s*food/i.test(String(parsed.name))) ||
      (parsed.notes && /no\s+(?:recognizable\s+)?food/i.test(String(parsed.notes)));
    if (parsed.isFood === false || (rawItems.length === 0 && looksNotFood)) {
      return {
        isValid: false,
        error: AIErrorMapper.createError(
          'NO_FOOD_DETECTED',
          'No recognizable food or drink detected in this image.',
          undefined,
          false
        ),
      };
    }

    const clampInt = (value: unknown, min: number, max: number) =>
      Math.max(min, Math.min(max, Math.round(Number(value) || 0)));
    const confidenceOf = (value: unknown): MealPhotoItem['confidence'] =>
      value === 'high' || value === 'medium' || value === 'low' ? value : 'medium';
    const RANK = { low: 0, medium: 1, high: 2 } as const;

    const corrections: string[] = [];
    const items: MealPhotoItem[] = [];
    let wasCorrected = false;

    for (const entry of rawItems) {
      if (items.length >= 8) break;
      if (!entry || typeof entry !== 'object') continue;
      const raw = entry as Record<string, unknown>;
      const name = String(raw.name ?? '')
        .trim()
        .slice(0, 60);
      if (!name) continue;

      const qtyNum = Number(raw.qty);
      const qty = Math.max(0.25, Math.min(20, Math.round((qtyNum > 0 ? qtyNum : 1) * 4) / 4));
      const unit =
        String(raw.unit ?? '')
          .trim()
          .toLowerCase()
          .slice(0, 16) || 'serving';
      const grams = clampInt(raw.grams, 1, 2000);
      const protein = clampInt(raw.protein, 0, 300);
      const carbs = clampInt(raw.carbs, 0, 300);
      const fat = clampInt(raw.fat, 0, 300);
      const fiber = clampInt(raw.fiber, 0, 80);
      const reportedKcal = clampInt(raw.calories, 0, 2500);

      const reconciled = reconcileAtwater({ kcal: reportedKcal, protein, carbs, fat });
      if (reconciled.outcome !== 'ok') {
        wasCorrected = true;
        corrections.push(
          reconciled.outcome === 'kcal_from_macros'
            ? `Item "${name}": calories rebalanced to ${reconciled.kcal} kcal from its macros.`
            : `Item "${name}": model omitted macros; applied balanced baseline.`
        );
      }

      items.push({
        name,
        qty,
        unit,
        grams,
        calories: Math.min(2500, reconciled.kcal),
        protein: reconciled.protein,
        carbs: reconciled.carbs,
        fat: reconciled.fat,
        fiber,
        confidence: confidenceOf(raw.confidence),
      });
    }

    if (items.length === 0) {
      return invalid('Meal photo had no usable food items.');
    }

    const names = items.map(i => i.name);
    const fallbackName =
      names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names[0];
    const name =
      String(parsed.name ?? '')
        .trim()
        .slice(0, 80) || fallbackName.slice(0, 80);

    const lowest = items.reduce<MealPhotoItem['confidence']>(
      (min, i) => (RANK[i.confidence] < RANK[min] ? i.confidence : min),
      confidenceOf(parsed.confidence)
    );
    const notes = String(parsed.notes ?? '')
      .trim()
      .slice(0, 160);

    const result: MealPhotoResult = {
      name,
      confidence: lowest,
      items,
      ...(notes ? { notes } : {}),
      atwaterCorrected: wasCorrected,
    };

    return { isValid: true, data: result, wasCorrected, correctionLog: corrections };
  }

  /**
   * Validates plain-text chat response and appends clinical safety disclaimer if medical terms appear.
   */
  static validateChatResponse(rawText: string): OutputValidationResult<string> {
    if (!rawText || !rawText.trim()) {
      return {
        isValid: false,
        error: AIErrorMapper.createError(
          'MALFORMED_RESPONSE',
          'Gemini returned an empty message.',
          undefined,
          true
        ),
      };
    }

    let cleaned = rawText.trim();
    let disclaimerAppended = false;

    for (const pattern of MEDICATION_TERMS) {
      if (pattern.test(cleaned)) {
        if (!cleaned.includes('Medical Notice')) {
          cleaned += CLINICAL_DISCLAIMER_TAG;
          disclaimerAppended = true;
        }
        break;
      }
    }

    return {
      isValid: true,
      data: cleaned,
      disclaimerAppended,
    };
  }
}
