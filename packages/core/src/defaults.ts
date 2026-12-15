import { KC_TEXTS, KcTexts, mergeTexts } from './texts.js';
import { mergeTheme, type KcTheme, type KcThemeInput } from './theme.js';

/** Framework-agnostic defaults shared by every renderer (Angular, React). */
export interface KaiChartsDefaults {
  /** BCP 47 locale used by `Intl.NumberFormat` for axes, labels and tables. */
  locale: string;
  /** Text shown by the empty state when a chart receives no data (same as `texts.emptyText`). */
  emptyText: string;
  /** Text announced while a chart is loading (same as `texts.loadingText`). */
  loadingText: string;
  /** Header of the category column in the mirror table (same as `texts.categoryHeader`). */
  categoryHeader: string;
  /** Every text of the library. */
  texts: KcTexts;
  /** App-wide look: tokens on every root and defaults of some inputs (`{}` = the built-in look). */
  theme: KcTheme;
}

/** What `provideKaiCharts` / `KaiChartsProvider` accept: any part, texts included. */
export type KaiChartsConfigInput = Partial<Omit<KaiChartsDefaults, 'texts' | 'theme'>> & {
  texts?: Partial<KcTexts>;
  /** A theme or a preset name (`'soft'`); nested providers merge it by key. */
  theme?: KcThemeInput;
};

export const KC_DEFAULTS: KaiChartsDefaults = {
  locale: 'es-VE',
  emptyText: KC_TEXTS.emptyText,
  loadingText: KC_TEXTS.loadingText,
  categoryHeader: KC_TEXTS.categoryHeader,
  texts: KC_TEXTS,
  theme: {},
};

/**
 * `config` merged over `parent`: the top-level `emptyText`, `loadingText` and `categoryHeader`
 * still work and win over `texts` for those three keys; both stay in sync in the result.
 */
export function mergeConfig(
  parent: KaiChartsDefaults,
  config: KaiChartsConfigInput | null | undefined,
): KaiChartsDefaults {
  if (!config) return parent;
  const texts = mergeTexts(parent.texts, {
    ...config.texts,
    ...(config.emptyText !== undefined ? { emptyText: config.emptyText } : {}),
    ...(config.loadingText !== undefined ? { loadingText: config.loadingText } : {}),
    ...(config.categoryHeader !== undefined ? { categoryHeader: config.categoryHeader } : {}),
  });
  return {
    locale: config.locale ?? parent.locale,
    emptyText: texts.emptyText,
    loadingText: texts.loadingText,
    categoryHeader: texts.categoryHeader,
    texts,
    theme: mergeTheme(parent.theme, config.theme),
  };
}
