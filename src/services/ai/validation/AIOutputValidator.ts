import { FoodVisionResult, OutputValidationResult } from '../types/ai.types';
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
