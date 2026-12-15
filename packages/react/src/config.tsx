import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  KC_DEFAULTS,
  inputTokens,
  mergeConfig,
  themeStyle,
  type KaiChartsConfigInput,
  type KaiChartsDefaults,
} from 'kai-charts-core';

/** Global defaults shared by every chart (locale and every text). Same shape as the Angular config. */
export type KaiChartsConfig = KaiChartsDefaults;

const KaiChartsContext = createContext<KaiChartsConfig>(KC_DEFAULTS);

export interface KaiChartsProviderProps {
  /** Overrides merged over the parent provider (or `KC_DEFAULTS`); `texts` can be partial. */
  config: KaiChartsConfigInput;
  children?: ReactNode;
}

/**
 * Registers app-wide defaults for kai-charts. Providers nest: each one merges over its parent.
 *
 * ```tsx
 * <KaiChartsProvider config={{ locale: 'en-US', texts: { emptyText: 'No data' } }}>
 *   <App />
 * </KaiChartsProvider>
 * ```
 */
export function KaiChartsProvider({ config, children }: KaiChartsProviderProps) {
  const parent = useContext(KaiChartsContext);
  // Keyed by content so an inline `config={{ … }}` does not rebuild every chart on each render.
  const key = JSON.stringify(config, (_, value) =>
    typeof value === 'function' ? String(value) : value,
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo<KaiChartsConfig>(() => mergeConfig(parent, config), [parent, key]);
  return <KaiChartsContext.Provider value={value}>{children}</KaiChartsContext.Provider>;
}

/** Current kai-charts defaults: the nearest provider, or `KC_DEFAULTS` when there is none. */
export function useKaiChartsConfig(): KaiChartsConfig {
  return useContext(KaiChartsContext);
}

/**
 * `style` of a component root with the theme tokens of the nearest provider underneath: the
 * component's own `style` wins. Without a theme it returns `style` itself.
 */
export function useThemedStyle(style: CSSProperties | undefined): CSSProperties | undefined {
  const { theme } = useKaiChartsConfig();
  return useMemo(() => {
    const tokens = themeStyle(theme);
    if (Object.keys(tokens).length === 0) return style;
    return { ...tokens, ...style } as CSSProperties;
  }, [theme, style]);
}

/**
 * `style` plus the `--kc-*` values of a component's inputs that are set (numbers get `unit`).
 * Without any it returns `style` itself, so the DOM stays the same.
 */
export function withTokens(
  style: CSSProperties | undefined,
  entries: Parameters<typeof inputTokens>[0],
): CSSProperties | undefined {
  const tokens = inputTokens(entries);
  return Object.keys(tokens).length ? ({ ...style, ...tokens } as CSSProperties) : style;
}
