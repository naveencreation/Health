import React, { createContext, useContext } from 'react';
import {
  InsightsCategoryColors,
  type InsightsCategory,
  type InsightsCategoryTheme,
} from '@/theme/colors';

const DetailThemeContext = createContext<InsightsCategoryTheme>(InsightsCategoryColors.nutrition);

/** Gives the shared detail components (hero, cards, chart, tiles) their page's habit colours. */
export const DetailThemeProvider: React.FC<{
  category: InsightsCategory;
  children: React.ReactNode;
}> = ({ category, children }) => (
  <DetailThemeContext.Provider value={InsightsCategoryColors[category]}>
    {children}
  </DetailThemeContext.Provider>
);

export const useDetailTheme = (): InsightsCategoryTheme => useContext(DetailThemeContext);
