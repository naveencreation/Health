import React from 'react';
import { render } from '@testing-library/react-native';
import { BMIGaugeCard } from '../BMIGaugeCard';
import { BMI_CATEGORIES } from '@/services/domain/bmi';

describe('BMIGaugeCard', () => {
  describe('Component Rendering', () => {
    test('renders normal BMI state (22.9) with header, central readout, and categories', async () => {
      // 72.5 kg at 178 cm => 72.5 / (1.78^2) = 22.88 => 22.9
      const { getByText, getAllByText } = await render(
        <BMIGaugeCard weightKg={72.5} heightCm={178} />
      );

      // Header title and central label both display "BMI (kg/m²)"
      const bmiLabels = getAllByText('BMI (kg/m²)');
      expect(bmiLabels.length).toBeGreaterThanOrEqual(2);

      // Status pill and category row both display Normal
      const normalElements = getAllByText('Normal');
      expect(normalElements.length).toBe(2);

      // Central numeric readout displays 22.9
      expect(getByText('22.9')).toBeTruthy();

      // All 8 categories are rendered in the classification table
      BMI_CATEGORIES.forEach(cat => {
        expect(getByText(cat.rangeLabel)).toBeTruthy();
      });
    });

    test('embedded drops the card and uses the quiet label', async () => {
      const { getByText, getAllByText } = await render(
        <BMIGaugeCard weightKg={72.5} heightCm={178} embedded />
      );
      expect(getByText('Body mass index')).toBeTruthy();
      // Only the centre readout keeps the unit label
      expect(getAllByText('BMI (kg/m²)')).toHaveLength(1);
      expect(getByText('22.9')).toBeTruthy();
    });

    test('handles fallback when weightKg is missing or null without crashing', async () => {
      const { getByText, getAllByText } = await render(
        <BMIGaugeCard weightKg={null} heightCm={178} />
      );

      // Falls back to BIOMETRIC_DEFAULTS weight (68 kg) => 68 / 1.78^2 = 21.5
      const normalElements = getAllByText('Normal');
      expect(normalElements.length).toBe(2);
      expect(getByText('21.5')).toBeTruthy();
    });

    test('renders overweight status correctly when weight reflects BMI >= 25', async () => {
      // 85 kg at 175 cm => 85 / (1.75^2) = 27.76 => 27.8
      const { getByText, getAllByText } = await render(
        <BMIGaugeCard weightKg={85} heightCm={175} />
      );

      const overweightElements = getAllByText('Overweight');
      expect(overweightElements.length).toBe(2);
      expect(getByText('27.8')).toBeTruthy();
      expect(getByText('BMI 25.0 - 29.9')).toBeTruthy();
    });
  });
});
