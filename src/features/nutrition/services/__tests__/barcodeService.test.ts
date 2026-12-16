import { BarcodeService } from '../barcodeService';
import type { BarcodeLookup } from '../barcodeTypes';

const productOf = (r: BarcodeLookup) => (r.status === 'ok' ? r.product : undefined);

describe('BarcodeService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  describe('fetchProductByBarcode', () => {
    it('returns error for empty or invalid length barcode', async () => {
      const emptyResult = await BarcodeService.fetchProductByBarcode('');
      expect(emptyResult).toEqual({ status: 'invalid' });

      const shortResult = await BarcodeService.fetchProductByBarcode('123');
      expect(shortResult).toEqual({ status: 'invalid' });
    });

    it('successfully fetches and normalizes product data from Open Food Facts', async () => {
      const mockApiResponse = {
        status: 1,
        code: '8901030383748',
        product: {
          product_name: 'Greek Yogurt Plain',
          brands: 'Epigamia',
          serving_size: '100 g',
          image_url: 'https://images.openfoodfacts.org/yogurt.jpg',
          nutriments: {
            'energy-kcal': 85,
            proteins: 6,
            carbohydrates: 7.5,
            fat: 3.2,
            fiber: 1.2,
            sodium: 0.04,
            sugars: 4.5,
          },
        },
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockApiResponse,
      });

      const result = await BarcodeService.fetchProductByBarcode('8901030383748');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://world.openfoodfacts.org/api/v2/product/8901030383748.json',
        expect.objectContaining({
          headers: expect.objectContaining({
            'User-Agent': expect.stringContaining('NomzoApp'),
          }),
        })
      );

      expect(result.status).toBe('ok');
      expect(productOf(result)).toBeDefined();
      expect(productOf(result)?.name).toBe('Greek Yogurt Plain');
      expect(productOf(result)?.brand).toBe('Epigamia');
      expect(productOf(result)?.id).toBe('8901030383748');
      expect(productOf(result)?.servingSize).toBe('100 g');
      expect(productOf(result)?.servingSizeGrams).toBe(100);
      expect(productOf(result)?.caloriesPer100g).toBe(85);
      expect(productOf(result)?.proteinGrams).toBe(6);
      expect(productOf(result)?.carbsGrams).toBe(7.5);
      expect(productOf(result)?.fatGrams).toBe(3.2);
      expect(productOf(result)?.fiberGrams).toBe(1.2);
      expect(productOf(result)?.sodiumGrams).toBe(0.04);
      expect(productOf(result)?.sugarGrams).toBe(4.5);
      expect(productOf(result)?.imageUrl).toBe('https://images.openfoodfacts.org/yogurt.jpg');
    });

    it('falls back to 100g nutriments when serving nutriments are not present', async () => {
      const mockApiResponse = {
        status: 1,
        code: '7622210449283',
        product: {
          product_name: 'Dark Chocolate 70%',
          nutriments: {
            'energy-kcal_100g': 570,
            proteins_100g: 8.5,
            carbohydrates_100g: 34,
            fat_100g: 42,
          },
        },
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockApiResponse,
      });

      const result = await BarcodeService.fetchProductByBarcode('7622210449283');

      expect(result.status).toBe('ok');
      expect(productOf(result)?.caloriesPer100g).toBe(570);
      expect(productOf(result)?.proteinGrams).toBe(8.5);
      expect(productOf(result)?.carbsGrams).toBe(34);
      expect(productOf(result)?.fatGrams).toBe(42);
    });

    it('converts kJ to kcal if kcal is missing', async () => {
      const mockApiResponse = {
        status: 1,
        code: '1234567890',
        product: {
          product_name: 'Sparkling Energy',
          nutriments: {
            energy_100g: 418.4, // ~100 kcal
            proteins_100g: 0,
            carbohydrates_100g: 25,
            fat_100g: 0,
          },
        },
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockApiResponse,
      });

      const result = await BarcodeService.fetchProductByBarcode('1234567890');

      expect(result.status).toBe('ok');
      expect(productOf(result)?.caloriesPer100g).toBe(100);
    });

    const lookup = async (product: Record<string, unknown>) => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ status: 1, product }),
      });
      return productOf(await BarcodeService.fetchProductByBarcode('1234567890'));
    };

    it('scales bare per-serving values using nutrition_data_per and serving_size', async () => {
      const p = await lookup({
        product_name: 'Cookie',
        serving_size: '30 g',
        nutrition_data_per: 'serving',
        nutriments: { 'energy-kcal': 150, proteins: 3 },
      });
      expect(p?.caloriesPer100g).toBe(500);
      expect(p?.proteinGrams).toBe(10);
      expect(p?.servingSizeGrams).toBe(30);
    });

    it('uses _serving keys with serving_quantity when serving_size is absent', async () => {
      const p = await lookup({
        product_name: 'Bar',
        serving_quantity: 40,
        nutriments: { 'energy-kcal_serving': 120, fat_serving: 6 },
      });
      expect(p?.caloriesPer100g).toBe(300);
      expect(p?.fatGrams).toBe(15);
      expect(p?.servingSizeGrams).toBe(40);
      expect(p?.servingSize).toBeUndefined();
    });

    it('prefers _100g over _serving and bare values', async () => {
      const p = await lookup({
        product_name: 'Thing',
        serving_size: '50 g',
        nutrition_data_per: 'serving',
        nutriments: {
          'energy-kcal_100g': 200,
          'energy-kcal_serving': 999,
          'energy-kcal': 888,
          proteins_100g: 5,
          proteins_serving: 99,
          proteins: 77,
        },
      });
      expect(p?.caloriesPer100g).toBe(200);
      expect(p?.proteinGrams).toBe(5);
    });

    it('keeps a genuine 0 kcal product without estimating', async () => {
      const p = await lookup({
        product_name: 'Diet Cola',
        nutriments: {
          'energy-kcal_100g': 0,
          proteins_100g: 0,
          carbohydrates_100g: 0,
          fat_100g: 0,
        },
      });
      expect(p?.caloriesPer100g).toBe(0);
      expect(p?.isEstimated).toBe(false);
    });

    it('uses the kJ value when kcal is 0 but kJ is not', async () => {
      const p = await lookup({
        product_name: 'Digestive Biscuits',
        nutriments: { 'energy-kcal_100g': 0, energy_100g: 2008.32, fat_100g: 20 },
      });
      expect(p?.caloriesPer100g).toBe(480);
    });

    it('treats bare per-serving values as absent when serving weight is unknown', async () => {
      const p = await lookup({
        product_name: 'Unknown Raw Mineral',
        nutrition_data_per: 'serving',
        nutriments: { 'energy-kcal': 150, proteins: 3, carbohydrates: 20, fat: 5 },
      });
      expect(p?.isEstimated).toBe(true);
      expect(p?.caloriesPer100g).toBe(0);
    });

    it('converts energy-kj_100g to kcal', async () => {
      const p = await lookup({
        product_name: 'Sparkling',
        nutriments: { 'energy-kj_100g': 418.4, carbohydrates_100g: 25 },
      });
      expect(p?.caloriesPer100g).toBe(100);
      expect(p?.isEstimated).toBe(false);
    });

    it('handles status 0 (product not found)', async () => {
      const mockApiResponse = {
        status: 0,
        code: '9999999999999',
        status_verbose: 'product not found',
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockApiResponse,
      });

      const result = await BarcodeService.fetchProductByBarcode('9999999999999');

      expect(result).toEqual({ status: 'not_found' });
    });

    it('handles 404 HTTP response status', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      });

      const result = await BarcodeService.fetchProductByBarcode('12345678');

      expect(result).toEqual({ status: 'not_found' });
    });

    it('handles network failure or timeout', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      const result = await BarcodeService.fetchProductByBarcode('8901030383748');

      expect(result).toEqual({
        status: 'network',
        message: expect.stringContaining('Network request failed'),
      });
    });

    it('estimates nutrition from category when Open Food Facts has missing or all-zero nutriments', async () => {
      const mockApiResponse = {
        status: 1,
        code: '8904057396784',
        product: {
          product_name: 'Spiced Buttermilk',
          brands: 'Hatsun',
          categories: 'en:buttermilks',
          serving_size: '200 ml',
          nutriments: {}, // Open Food Facts has no nutrition data uploaded
        },
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockApiResponse,
      });

      const result = await BarcodeService.fetchProductByBarcode('8904057396784');

      expect(result.status).toBe('ok');
      expect(productOf(result)?.name).toBe('Spiced Buttermilk');
      expect(productOf(result)?.brand).toBe('Hatsun');
      expect(productOf(result)?.isEstimated).toBe(true);
      expect(productOf(result)?.estimatedCategory).toBe('Spiced Buttermilk');
      expect(productOf(result)?.caloriesPer100g).toBe(28);
      expect(productOf(result)?.proteinGrams).toBe(1.8);
      expect(productOf(result)?.carbsGrams).toBe(2.5);
      expect(productOf(result)?.fatGrams).toBe(1.2);
    });

    it('flags isEstimated as true when product nutriments are missing and category is unknown', async () => {
      const mockApiResponse = {
        status: 1,
        code: '9991234567890',
        product: {
          product_name: 'Unknown Raw Mineral',
          brands: 'ObscureBrand',
          nutriments: {},
        },
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockApiResponse,
      });

      const result = await BarcodeService.fetchProductByBarcode('9991234567890');

      expect(result.status).toBe('ok');
      expect(productOf(result)?.isEstimated).toBe(true);
      expect(productOf(result)?.caloriesPer100g).toBe(0);
    });
  });
});
