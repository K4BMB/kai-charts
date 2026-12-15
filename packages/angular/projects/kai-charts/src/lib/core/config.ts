import { InjectionToken, Provider, inject } from '@angular/core';
import { KC_DEFAULTS, KaiChartsConfigInput, KaiChartsDefaults, mergeConfig } from 'kai-charts-core';

/** Global defaults shared by every chart (locale and every text). Override with `provideKaiCharts()`. */
export type KaiChartsConfig = KaiChartsDefaults;

export const KC_DEFAULT_CONFIG: KaiChartsConfig = KC_DEFAULTS;

export const KC_CONFIG = new InjectionToken<KaiChartsConfig>('KC_CONFIG', {
  providedIn: 'root',
  factory: () => KC_DEFAULT_CONFIG,
});

/**
 * Registers app-wide defaults for kai-charts. In a component's `providers` it merges over the
 * parent's config, so a part of the app can change only some texts.
 *
 * ```ts
 * bootstrapApplication(App, {
 *   providers: [provideKaiCharts({ locale: 'en-US', texts: { emptyText: 'No data' } })],
 * });
 * ```
 */
export function provideKaiCharts(config: KaiChartsConfigInput): Provider {
  return {
    provide: KC_CONFIG,
    useFactory: () =>
      mergeConfig(
        inject(KC_CONFIG, { skipSelf: true, optional: true }) ?? KC_DEFAULT_CONFIG,
        config,
      ),
  };
}
