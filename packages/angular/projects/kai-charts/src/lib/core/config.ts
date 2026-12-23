import { InjectionToken, Provider, inject } from '@angular/core';
import {
  KC_DEFAULTS,
  KaiChartsConfigInput,
  KaiChartsDefaults,
  KcThemePair,
  isThemePair,
  mergeConfig,
  themeCss,
} from 'kai-charts-core';

/** Global defaults shared by every chart (locale and every text). Override with `provideKaiCharts()`. */
export type KaiChartsConfig = KaiChartsDefaults;

export const KC_DEFAULT_CONFIG: KaiChartsConfig = KC_DEFAULTS;

export const KC_CONFIG = new InjectionToken<KaiChartsConfig>('KC_CONFIG', {
  providedIn: 'root',
  factory: () => KC_DEFAULT_CONFIG,
});

/**
 * The light/dark theme pair given to `provideKaiCharts({ theme: { light, dark } })` (R3), or
 * `null` with a plain theme. With a pair the tokens are printed once as a `<style data-kc-theme>`
 * rule in `document.head` and the hosts carry no inline tokens, so the charts follow the app's
 * `.dark` class (or the `prefers-color-scheme` media query).
 */
export const KC_THEME_PAIR = new InjectionToken<KcThemePair | null>('KC_THEME_PAIR', {
  providedIn: 'root',
  factory: () => null,
});

/** `provideKaiCharts` input: the core config, whose `theme` may also be a `KcThemePair` (R3). */
export type KaiChartsProvideConfig = Omit<KaiChartsConfigInput, 'theme'> & {
  theme?: KaiChartsConfigInput['theme'] | KcThemePair;
};

/** Attribute of the `<style>` that carries the theme pair. */
export const KC_THEME_STYLE_ATTR = 'data-kc-theme';

/**
 * Prints the theme pair once as `<style data-kc-theme>` in `document.head` (R3). Idempotent: a
 * second call with the same pair leaves the sheet as is, another pair rewrites its text. No-op
 * without a `document` (SSR).
 */
export function ensureThemeStyle(pair: KcThemePair, selector = ':root'): void {
  if (typeof document === 'undefined') return;
  const css = themeCss(pair, selector);
  let style = document.head.querySelector<HTMLStyleElement>(`style[${KC_THEME_STYLE_ATTR}]`);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute(KC_THEME_STYLE_ATTR, '');
    document.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
}

/**
 * Registers app-wide defaults for kai-charts. In a component's `providers` it merges over the
 * parent's config, so a part of the app can change only some texts.
 *
 * ```ts
 * bootstrapApplication(App, {
 *   providers: [provideKaiCharts({ locale: 'en-US', texts: { emptyText: 'No data' } })],
 * });
 * ```
 *
 * `theme` may be a `{ light, dark, darkSelector? }` pair (R3): the pair is emitted once as a
 * `<style data-kc-theme>` rule instead of inline tokens on every chart.
 */
export function provideKaiCharts(config: KaiChartsProvideConfig): Provider {
  const { theme, ...rest } = config;
  if (isThemePair(theme)) {
    return [
      {
        provide: KC_CONFIG,
        useFactory: () =>
          mergeConfig(
            inject(KC_CONFIG, { skipSelf: true, optional: true }) ?? KC_DEFAULT_CONFIG,
            rest,
          ),
      },
      { provide: KC_THEME_PAIR, useValue: theme },
    ];
  }
  return {
    provide: KC_CONFIG,
    useFactory: () =>
      mergeConfig(
        inject(KC_CONFIG, { skipSelf: true, optional: true }) ?? KC_DEFAULT_CONFIG,
        config as KaiChartsConfigInput,
      ),
  };
}
