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
