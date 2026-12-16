import { BarcodeLookup, NormalizedFoodItem } from './barcodeTypes';

const OPEN_FOOD_FACTS_BASE_URL = 'https://world.openfoodfacts.org/api/v2/product';
const USER_AGENT = 'NomzoApp - Android - Version 1.0 - nomzo.app@gmail.com';
const TIMEOUT_MS = 10000;
const MIN_BARCODE_LENGTH = 4;

export class BarcodeService {
  /**
   * Fetches and normalizes packaged food nutrition from Open Food Facts API
   */
  static async fetchProductByBarcode(barcode: string): Promise<BarcodeLookup> {
    const cleanedBarcode = barcode?.trim();

    if (!cleanedBarcode || cleanedBarcode.length < MIN_BARCODE_LENGTH) {
      return { status: 'invalid' };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const url = `${OPEN_FOOD_FACTS_BASE_URL}/${encodeURIComponent(cleanedBarcode)}.json`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.status === 404) return { status: 'not_found' };

      if (!response.ok) {
        return {
          status: 'network',
          message: `Open Food Facts service returned status ${response.status}`,
        };
      }

      const json = await response.json();

      if (!json || json.status !== 1 || !json.product) return { status: 'not_found' };

      return { status: 'ok', product: this.normalizeProductData(cleanedBarcode, json.product) };
    } catch (err) {
      clearTimeout(timeoutId);

      if (err instanceof Error && err.name === 'AbortError') {
        return {
          status: 'network',
          message: 'Request timed out while contacting Open Food Facts.',
        };
      }

      return {
        status: 'network',
        message: (err instanceof Error && err.message) || 'Unable to connect to food database.',
      };
    }
  }

  /**
   * Normalizes raw Open Food Facts payload into a typed NormalizedFoodItem
   */
  private static normalizeProductData(barcode: string, product: any): NormalizedFoodItem {
    const rawName =
      product.product_name ||
      product.product_name_en ||
      product.generic_name ||
      product.generic_name_en ||
      '';

    const name = rawName.trim() || 'Unknown Packaged Food';

    const rawBrand = product.brands || product.brand_owner || '';
    const brand = rawBrand.trim() ? rawBrand.split(',')[0].trim() : undefined;

    const rawImage =
      product.image_front_url ||
      product.image_front_small_url ||
      product.image_url ||
      product.image_small_url ||
      undefined;

    const imageUrl =
      typeof rawImage === 'string' && rawImage.startsWith('http') ? rawImage : undefined;

    const servingSize =
      typeof product.serving_size === 'string' && product.serving_size.trim()
        ? product.serving_size.trim()
        : undefined;
    const servingSizeGrams =
      this.parseServingGrams(servingSize) ?? this.toPositive(product.serving_quantity);

    const nutriments = product.nutriments || {};
    const per: string | undefined = product.nutrition_data_per;
    const resolve = (key: string) => this.resolvePer100g(nutriments, key, servingSizeGrams, per);
    const round = (v: number | null, decimals: number = 1) =>
      v === null ? 0 : Math.round(v * Math.pow(10, decimals)) / Math.pow(10, decimals);

    const kcal = resolve('energy-kcal');
    let caloriesRaw: number | null = kcal;
    let caloriesFromKj = false;
    // A 0 kcal entry next to a non-zero kJ value is a data-entry slip, so let the kJ value win.
    if (kcal === null || kcal === 0) {
      const kj = resolve('energy-kj') ?? resolve('energy');
      if (kj !== null && (kcal === null || kj > 0)) {
        caloriesRaw = kj / 4.184;
        caloriesFromKj = true;
      }
    }

    const proteinRaw = resolve('proteins');
    const carbsRaw = resolve('carbohydrates');
    const fatRaw = resolve('fat');

    let calories = caloriesFromKj ? Math.round(caloriesRaw ?? 0) : round(caloriesRaw);
    let protein = round(proteinRaw);
    let carbs = round(carbsRaw);
    let fat = round(fatRaw);
    let fiber = round(resolve('fiber'));
    const sodium = round(resolve('sodium'), 3);
    let sugar = round(resolve('sugars'));

    // Smart fallback estimation only when Open Food Facts has no core nutrition data at all
    let isEstimated = false;
    let estimatedCategory: string | undefined;

    const noData =
      caloriesRaw === null && proteinRaw === null && carbsRaw === null && fatRaw === null;
    if (noData) {
      const estimate = this.estimateNutrition(
        name,
        product.categories,
        product.categories_tags,
        product.generic_name
      );

      if (estimate) {
        calories = estimate.calories;
        protein = estimate.protein;
        carbs = estimate.carbs;
        fat = estimate.fat;
        fiber = estimate.fiber ?? 0;
        sugar = estimate.sugar ?? 0;
        isEstimated = true;
        estimatedCategory = estimate.category;
      } else {
        // Tag as estimated/unverified so UI warns user to input values
        isEstimated = true;
      }
    }

    return {
      id: barcode,
      name,
      brand,
      imageUrl,
      servingSize,
      servingSizeGrams: servingSizeGrams || undefined,
      caloriesPer100g: calories,
      proteinGrams: protein,
      carbsGrams: carbs,
      fatGrams: fat,
      fiberGrams: fiber > 0 ? fiber : undefined,
      sodiumGrams: sodium > 0 ? sodium : undefined,
      sugarGrams: sugar > 0 ? sugar : undefined,
      source: 'barcode',
      isEstimated,
      estimatedCategory,
    };
  }

  /** Finite number >= 0 (numeric strings ok), else null. */
  private static toNonNegative(val: unknown): number | null {
    if (val === null || val === undefined || val === '') return null;
    const num = typeof val === 'number' ? val : parseFloat(String(val));
    if (!Number.isFinite(num) || num < 0) return null;
    return num;
  }

  private static toPositive(val: unknown): number | null {
    const num = this.toNonNegative(val);
    return num !== null && num > 0 ? num : null;
  }

  /**
   * Resolves an Open Food Facts nutrient to a per-100 g value (unrounded), or null if absent.
   * Order: `<key>_100g`, `<key>_serving` scaled by serving weight, bare `<key>` per
   * `nutrition_data_per` (default 100g).
   */
  private static resolvePer100g(
    nutriments: Record<string, unknown>,
    key: string,
    servingGrams: number | null,
    per?: string
  ): number | null {
    const per100 = this.toNonNegative(nutriments[`${key}_100g`]);
    if (per100 !== null) return per100;

    const perServing = this.toNonNegative(nutriments[`${key}_serving`]);
    if (perServing !== null && servingGrams !== null && servingGrams > 0) {
      return (perServing * 100) / servingGrams;
    }

    const bare = this.toNonNegative(nutriments[key]);
    if (bare === null) return null;
    if (per !== 'serving') return bare;
    return servingGrams !== null && servingGrams > 0 ? (bare * 100) / servingGrams : null;
  }

  private static parseServingGrams(servingStr?: string): number | null {
    if (!servingStr) return null;
    const match = servingStr.match(/(\d+(?:\.\d+)?)\s*(?:g|ml|gram)/i);
    if (match && match[1]) {
      const g = parseFloat(match[1]);
      return isNaN(g) || g <= 0 ? null : g;
    }
    return null;
  }

  /**
   * Estimates nutrition for common packaged foods when Open Food Facts lacks nutrition tables
   */
  private static estimateNutrition(
    name: string,
    categories?: string,
    categoriesTags?: string[],
    genericName?: string
  ): {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber?: number;
    sugar?: number;
    category: string;
  } | null {
    const combined =
      `${name} ${categories || ''} ${(categoriesTags || []).join(' ')} ${genericName || ''}`.toLowerCase();

    if (/buttermilk|chaas|sambharam|mor\b/i.test(combined)) {
      return { calories: 28, protein: 1.8, carbs: 2.5, fat: 1.2, category: 'Spiced Buttermilk' };
    }
    if (/lassi/i.test(combined)) {
      return { calories: 85, protein: 2.8, carbs: 14.0, fat: 2.2, sugar: 12.0, category: 'Lassi' };
    }
    if (/greek\s*yogurt/i.test(combined)) {
      return { calories: 95, protein: 8.0, carbs: 6.0, fat: 4.0, category: 'Greek Yogurt' };
    }
    if (/curd|dahi|yogurt|yoghurt/i.test(combined)) {
      return { calories: 60, protein: 3.5, carbs: 4.5, fat: 3.0, category: 'Curd / Yogurt' };
    }
    if (/toned\s*milk|cow\s*milk|milk/i.test(combined)) {
      return { calories: 60, protein: 3.2, carbs: 4.8, fat: 3.5, category: 'Milk' };
    }
    if (/paneer|cottage\s*cheese/i.test(combined)) {
      return { calories: 265, protein: 18.0, carbs: 3.5, fat: 20.0, category: 'Paneer' };
    }
    if (/cheese/i.test(combined)) {
      return { calories: 310, protein: 20.0, carbs: 2.0, fat: 25.0, category: 'Cheese' };
    }
    if (/butter\b/i.test(combined)) {
      return { calories: 717, protein: 0.8, carbs: 0.1, fat: 81.0, category: 'Butter' };
    }
    if (/ghee/i.test(combined)) {
      return { calories: 900, protein: 0, carbs: 0, fat: 99.5, category: 'Ghee' };
    }

    if (/chip|crisp|wafer|nacho/i.test(combined)) {
      return {
        calories: 540,
        protein: 6.5,
        carbs: 52.0,
        fat: 34.0,
        fiber: 4.0,
        category: 'Chips & Crisps',
      };
    }
    if (/bhujia|sev\b|namkeen|mixture|murukku|snack/i.test(combined)) {
      return {
        calories: 560,
        protein: 11.0,
        carbs: 42.0,
        fat: 38.0,
        fiber: 4.5,
        category: 'Namkeen',
      };
    }
    if (/biscuit|cookie|cracker|rusk|toast/i.test(combined)) {
      return {
        calories: 460,
        protein: 6.5,
        carbs: 68.0,
        fat: 18.0,
        sugar: 22.0,
        category: 'Biscuits & Cookies',
      };
    }

    if (/noodle|maggi|ramen/i.test(combined)) {
      return {
        calories: 430,
        protein: 8.5,
        carbs: 62.0,
        fat: 16.0,
        fiber: 3.0,
        category: 'Instant Noodles',
      };
    }
    if (/pasta|macaroni/i.test(combined)) {
      return { calories: 350, protein: 12.0, carbs: 72.0, fat: 1.5, fiber: 3.5, category: 'Pasta' };
    }
    if (/oat|oatmeal|muesli|granola/i.test(combined)) {
      return {
        calories: 389,
        protein: 13.0,
        carbs: 66.0,
        fat: 6.9,
        fiber: 10.0,
        category: 'Oats & Cereals',
      };
    }
    if (/corn\s*flakes|cereal/i.test(combined)) {
      return {
        calories: 370,
        protein: 7.0,
        carbs: 84.0,
        fat: 0.8,
        sugar: 8.0,
        category: 'Breakfast Cereal',
      };
    }
    if (/bread|bun\b|pav\b/i.test(combined)) {
      return { calories: 260, protein: 9.0, carbs: 48.0, fat: 3.0, fiber: 2.5, category: 'Bread' };
    }

    if (/dark\s*chocolate/i.test(combined)) {
      return {
        calories: 550,
        protein: 8.0,
        carbs: 35.0,
        fat: 40.0,
        fiber: 8.0,
        category: 'Dark Chocolate',
      };
    }
    if (/chocolate|candy|sweet/i.test(combined)) {
      return {
        calories: 535,
        protein: 7.5,
        carbs: 58.0,
        fat: 30.0,
        sugar: 50.0,
        category: 'Chocolate',
      };
    }
    if (/ice\s*cream|kulfi/i.test(combined)) {
      return {
        calories: 207,
        protein: 3.5,
        carbs: 24.0,
        fat: 11.0,
        sugar: 21.0,
        category: 'Ice Cream',
      };
    }

    if (/juice|nectar/i.test(combined)) {
      return {
        calories: 48,
        protein: 0.5,
        carbs: 11.5,
        fat: 0.1,
        sugar: 10.0,
        category: 'Fruit Juice',
      };
    }
    if (/cola|soda|carbonated|soft\s*drink/i.test(combined)) {
      return { calories: 42, protein: 0, carbs: 10.6, fat: 0, sugar: 10.6, category: 'Soft Drink' };
    }
    if (/energy\s*drink/i.test(combined)) {
      return {
        calories: 45,
        protein: 0.4,
        carbs: 11.0,
        fat: 0,
        sugar: 10.5,
        category: 'Energy Drink',
      };
    }

    if (/protein\s*bar/i.test(combined)) {
      return {
        calories: 380,
        protein: 30.0,
        carbs: 35.0,
        fat: 12.0,
        fiber: 8.0,
        category: 'Protein Bar',
      };
    }
    if (/peanut\s*butter/i.test(combined)) {
      return { calories: 588, protein: 25.0, carbs: 20.0, fat: 50.0, category: 'Peanut Butter' };
    }

    return null;
  }
}
