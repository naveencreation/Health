import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import { InsightSectionHeader } from '../InsightSectionHeader';
import { Colors } from '@/theme/colors';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

describe('InsightSectionHeader', () => {
  it('renders the title as a header and opens details', async () => {
    const onDetails = jest.fn();
    const screen = await render(
      <InsightSectionHeader
        title="Hydration"
        icon="water-outline"
        color={Colors.water}
        tint={Colors.waterLight}
        onDetails={onDetails}
      />
    );
    expect(screen.getByRole('header')).toBeTruthy();
    expect(screen.getByText('Hydration')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Hydration details'));
    expect(onDetails).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Details')).toBeTruthy();
  });

  it('omits the link without onDetails', async () => {
    const screen = await render(
      <InsightSectionHeader title="Body" icon="body-outline" color={Colors.weight} tint={Colors.weightLight} />
    );
    expect(screen.queryByText('Details')).toBeNull();
  });
});
