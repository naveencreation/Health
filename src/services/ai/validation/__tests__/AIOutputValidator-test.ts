import { AIOutputValidator } from '../AIOutputValidator';

describe('AIOutputValidator.validateFoodVisionResult', () => {
  test('rejects empty or non-string input', () => {
    for (const input of ['', null, undefined]) {
      const result = AIOutputValidator.validateFoodVisionResult(input as unknown as string);
      expect(result.isValid).toBe(false);
      expect(result.error?.type).toBe('INVALID_STRUCTURED_OUTPUT');
    }
  });

  test('rejects unparseable JSON', () => {
    const result = AIOutputValidator.validateFoodVisionResult('not json at all');
    expect(result.isValid).toBe(false);
    expect(result.error?.type).toBe('INVALID_STRUCTURED_OUTPUT');
  });

  test('rejects a non-object JSON payload', () => {
    const result = AIOutputValidator.validateFoodVisionResult('42');
    expect(result.isValid).toBe(false);
  });

  test('strips markdown code fences before parsing', () => {
    const result = AIOutputValidator.validateFoodVisionResult(
      '```json\n{"name":"Paneer","calories":260,"carbs":12,"protein":9,"fat":19}\n```'
    );
    expect(result.isValid).toBe(true);
    expect(result.data?.name).toBe('Paneer');
  });

  test('applies sensible defaults when fields are missing', () => {
    const result = AIOutputValidator.validateFoodVisionResult('{}');
    expect(result.isValid).toBe(true);
    expect(result.data?.name).toBe('Recognized Dish');
    expect(result.data?.category).toBe('curries');
    expect(result.data?.servingUnit).toBe('portion');
    expect(result.data?.defaultServingSize).toBe(1);
  });

  test('clamps out-of-range macros', () => {
    const result = AIOutputValidator.validateFoodVisionResult('{"carbs":1000,"calories":2000}');
    expect(result.data?.carbs).toBe(500);
    expect(result.data?.calories).toBe(2000);
    expect(result.data?.atwaterCorrected).toBe(false);
  });

  test('rebalances calories when Atwater discrepancy exceeds tolerance', () => {
    const result = AIOutputValidator.validateFoodVisionResult(
      '{"carbs":50,"protein":50,"fat":50,"calories":500}'
    );
    // 50*4 + 50*4 + 50*9 = 850
    expect(result.data?.calories).toBe(850);
    expect(result.data?.atwaterCorrected).toBe(true);
    expect(result.correctionLog).toHaveLength(1);
  });

  test('leaves consistent macros untouched', () => {
    const result = AIOutputValidator.validateFoodVisionResult(
      '{"carbs":10,"protein":10,"fat":10,"calories":170}'
    );
    expect(result.data?.calories).toBe(170);
    expect(result.data?.atwaterCorrected).toBe(false);
  });

  test('applies a balanced split when macros are omitted but calories present', () => {
    const result = AIOutputValidator.validateFoodVisionResult('{"calories":200}');
    expect(result.data?.carbs).toBe(25);
    expect(result.data?.protein).toBe(13);
    expect(result.data?.fat).toBe(6);
    expect(result.data?.calories).toBe(200);
    expect(result.data?.atwaterCorrected).toBe(true);
    expect(result.data?.confidence).toBe('medium');
  });
});

describe('AIOutputValidator.validateChatResponse', () => {
  test('rejects empty or whitespace-only responses', () => {
    for (const input of ['', '   ']) {
      const result = AIOutputValidator.validateChatResponse(input);
      expect(result.isValid).toBe(false);
      expect(result.error?.type).toBe('MALFORMED_RESPONSE');
    }
  });

  test('returns normal text without a disclaimer', () => {
    const result = AIOutputValidator.validateChatResponse('Eat more vegetables.');
    expect(result.isValid).toBe(true);
    expect(result.data).toBe('Eat more vegetables.');
    expect(result.disclaimerAppended).toBe(false);
  });

  test('appends a clinical disclaimer when medication terms appear', () => {
    const result = AIOutputValidator.validateChatResponse('You may need insulin adjustments.');
    expect(result.isValid).toBe(true);
    expect(result.disclaimerAppended).toBe(true);
    expect(result.data).toContain('Medical Notice');
  });

  test('does not double-append the disclaimer', () => {
    const result = AIOutputValidator.validateChatResponse(
      'Take metformin. Medical Notice: consult your physician.'
    );
    expect(result.disclaimerAppended).toBe(false);
    expect(result.data?.match(/Medical Notice/g)).toHaveLength(1);
  });
});

describe('AIOutputValidator.validateMealPhotoResult', () => {
  const item = (over: Record<string, unknown> = {}) => ({
    name: 'Roti',
    qty: 2,
    unit: 'Piece',
    grams: 80,
    calories: 200,
    protein: 7,
    carbs: 36,
    fat: 4,
    fiber: 5,
    confidence: 'high',
    ...over,
  });
  const run = (payload: unknown) =>
    AIOutputValidator.validateMealPhotoResult(
      typeof payload === 'string' ? payload : JSON.stringify(payload)
    );

  test('accepts a valid three-item plate', () => {
    const result = run({
      name: 'Roti, dal & sabzi',
      confidence: 'high',
      items: [
        item(),
        item({
          name: 'Dal',
          qty: 1,
          unit: 'katori',
          grams: 150,
          calories: 170,
          protein: 8,
          carbs: 22,
          fat: 5,
        }),
        item({
          name: 'Sabzi',
          qty: 1,
          unit: 'katori',
          grams: 100,
          calories: 110,
          protein: 3,
          carbs: 12,
          fat: 5,
        }),
      ],
      notes: 'A balanced plate.',
    });
    expect(result.isValid).toBe(true);
    expect(result.data?.items).toHaveLength(3);
    expect(result.data?.items[0].unit).toBe('piece');
    expect(result.data?.name).toBe('Roti, dal & sabzi');
    expect(result.data?.notes).toBe('A balanced plate.');
    expect(result.data?.atwaterCorrected).toBe(false);
  });

  test('strips code fences', () => {
    const result = run('```json\n' + JSON.stringify({ items: [item()] }) + '\n```');
    expect(result.isValid).toBe(true);
  });

  test('clamps and rounds every field', () => {
    const result = run({
      name: 'x'.repeat(200),
      notes: 'n'.repeat(400),
      items: [
        item({
          name: ' ' + 'y'.repeat(100),
          qty: 99,
          unit: 'A Very Long Unit Name Indeed',
          grams: 99999,
          calories: 99999,
          protein: 999,
          carbs: 999,
          fat: 999,
          fiber: 999,
          confidence: 'sure',
        }),
        item({ qty: 0.1, grams: -5, unit: '' }),
        item({ qty: 1.3 }),
      ],
    });
    const [a, b, c] = result.data!.items;
    expect(result.data!.name.length).toBe(80);
    expect(result.data!.notes!.length).toBe(160);
    expect(a.name.length).toBe(60);
    expect(a.qty).toBe(20);
    expect(a.unit.length).toBeLessThanOrEqual(16);
    expect(a.grams).toBe(2000);
    expect(a.calories).toBeLessThanOrEqual(2500);
    expect(a.protein).toBe(300);
    expect(a.fiber).toBe(80);
    expect(a.confidence).toBe('medium');
    expect(b.qty).toBe(0.25);
    expect(b.grams).toBe(1);
    expect(b.unit).toBe('serving');
    expect(c.qty).toBe(1.25);
  });

  test('keeps at most 8 items and drops nameless ones', () => {
    const items = [
      item({ name: '' }),
      ...Array.from({ length: 12 }, (_, i) => item({ name: `F${i}` })),
    ];
    const result = run({ items });
    expect(result.data?.items).toHaveLength(8);
    expect(result.data?.items[0].name).toBe('F0');
  });

  test('corrects an item whose calories disagree with its macros', () => {
    const result = run({
      items: [item(), item({ name: 'Dal', calories: 900, protein: 8, carbs: 22, fat: 5 })],
    });
    expect(result.data?.atwaterCorrected).toBe(true);
    expect(result.wasCorrected).toBe(true);
    expect(result.data?.items[0].calories).toBe(200);
    expect(result.data?.items[1].calories).toBe(165);
  });

  test('overall confidence is the lowest of the model and the items', () => {
    expect(
      run({ confidence: 'high', items: [item(), item({ confidence: 'low' })] }).data?.confidence
    ).toBe('low');
    expect(run({ confidence: 'low', items: [item()] }).data?.confidence).toBe('low');
    expect(run({ confidence: 'high', items: [item()] }).data?.confidence).toBe('high');
  });

  test('reports a non-food photo as NO_FOOD_DETECTED', () => {
    expect(run({ isFood: false, items: [] }).error?.type).toBe('NO_FOOD_DETECTED');
    expect(run({ name: 'Not Food', items: [] }).error?.type).toBe('NO_FOOD_DETECTED');
    expect(
      run({ items: [], notes: 'No recognizable food or beverage detected in this photo.' }).error
        ?.type
    ).toBe('NO_FOOD_DETECTED');
  });

  test('rejects bad JSON, empty input and missing items', () => {
    for (const input of ['not json', '', '42', '[]', '{}', '{"items":[{"name":""}]}']) {
      const result = run(input);
      expect(result.isValid).toBe(false);
      expect(result.error?.type).toBe('INVALID_STRUCTURED_OUTPUT');
    }
  });

  test('builds the name from the items when the model gave none', () => {
    const result = run({
      items: [item({ name: 'Roti' }), item({ name: 'Dal' }), item({ name: 'Rice' })],
    });
    expect(result.data?.name).toBe('Roti, Dal & Rice');
    expect(run({ items: [item({ name: 'Idli' })] }).data?.name).toBe('Idli');
  });
});
