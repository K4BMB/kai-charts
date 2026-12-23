import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  KC_DEFAULTS,
  inputTokens,
  isThemePair,
  mergeConfig,
  themeCss,
  themeStyle,
  type KaiChartsConfigInput,
  type KaiChartsDefaults,
  type KcThemePair,
} from 'kai-charts-core';

/** Global defaults shared by every chart (locale and every text). Same shape as the Angular config. */
export type KaiChartsConfig = KaiChartsDefaults;

const KaiChartsContext = createContext<KaiChartsConfig>(KC_DEFAULTS);

/**
 * `true` under a provider whose theme is a light/dark pair (R3): the tokens live in a
 * `<style data-kc-theme>` rule, so the component roots do not repeat them inline.
 */
const ThemeInjectedContext = createContext(false);

/** What the React provider accepts: the core config, whose `theme` may also be a pair (R3). */
export type KaiChartsProviderConfig = Omit<KaiChartsConfigInput, 'theme'> & {
  theme?: KaiChartsConfigInput['theme'] | KcThemePair;
};

export interface KaiChartsProviderProps {
  /** Overrides merged over the parent provider (or `KC_DEFAULTS`); `texts` can be partial. */
  config: KaiChartsProviderConfig;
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
 *
 * `theme: { light, dark, darkSelector? }` (R3) emits one `<style data-kc-theme>` with the
 * `:root { … }` and `.dark { … }` rules (or a `prefers-color-scheme` block with
 * `darkSelector: 'media'`) and the roots carry no inline tokens; the light theme still gives
 * the input defaults (legend position, grid…). The `<style>` is part of the render tree, so it
 * also works with server rendering.
 */
export function KaiChartsProvider({ config, children }: KaiChartsProviderProps) {
  const parent = useContext(KaiChartsContext);
  const parentInjected = useContext(ThemeInjectedContext);
  // Keyed by content so an inline `config={{ … }}` does not rebuild every chart on each render.
  const key = JSON.stringify(config, (_, value) =>
    typeof value === 'function' ? String(value) : value,
  );
  const pair = isThemePair(config.theme) ? config.theme : null;
  const value = useMemo<KaiChartsConfig>(
    () =>
      mergeConfig(
        parent,
        pair ? { ...config, theme: pair.light } : (config as KaiChartsConfigInput),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parent, key],
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const css = useMemo(() => (pair ? themeCss(pair) : null), [key]);
  return (
    <KaiChartsContext.Provider value={value}>
      <ThemeInjectedContext.Provider value={parentInjected || css !== null}>
        {css !== null && <style data-kc-theme="">{css}</style>}
        {children}
      </ThemeInjectedContext.Provider>
    </KaiChartsContext.Provider>
  );
}

/** Current kai-charts defaults: the nearest provider, or `KC_DEFAULTS` when there is none. */
export function useKaiChartsConfig(): KaiChartsConfig {
  return useContext(KaiChartsContext);
}

/**
 * `style` of a component root with the theme tokens of the nearest provider underneath: the
 * component's own `style` wins. Without a theme (or with a light/dark pair, whose tokens live
 * in the provider's `<style data-kc-theme>`) it returns `style` itself.
 */
export function useThemedStyle(style: CSSProperties | undefined): CSSProperties | undefined {
  const { theme } = useKaiChartsConfig();
  const injected = useContext(ThemeInjectedContext);
  return useMemo(() => {
    if (injected) return style;
    const tokens = themeStyle(theme);
    if (Object.keys(tokens).length === 0) return style;
    return { ...tokens, ...style } as CSSProperties;
  }, [theme, style, injected]);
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
