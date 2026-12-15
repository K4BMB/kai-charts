import { Directive, ElementRef, Renderer2, RendererStyleFlags2, inject } from '@angular/core';
import { themeStyle } from 'kai-charts-core';
import { KC_CONFIG } from './config';

/**
 * Host directive of every component.
 *
 * - Writes the tokens of `provideKaiCharts({ theme })` as inline style on the host, once, when it
 *   is created. A token already written on the element (`style="--kc-font-size: 13px"`) wins.
 * - `token()` gives the value of a token that a component binds from an input (`tickFontSize`,
 *   `gradient`…): the input, else the element's own `style`, else the theme. A `null` style
 *   binding would remove the property — the element's style and the theme included.
 */
@Directive({})
export class KcThemed {
  /** `--kc-*` values written on the element itself when it was created, plus the theme's. */
  private readonly base: Readonly<Record<string, string>>;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    const own: Record<string, string> = {};
    const style = host.style;
    for (let i = 0; i < (style?.length ?? 0); i++) {
      const name = style.item(i);
      if (name.startsWith('--kc-')) own[name] = style.getPropertyValue(name).trim();
    }
    const base: Record<string, string> = {};
    for (const [token, value] of Object.entries(themeStyle(inject(KC_CONFIG).theme))) {
      if (own[token] !== undefined || style?.getPropertyValue(token)) continue;
      base[token] = value;
      renderer.setStyle(host, token, value, RendererStyleFlags2.DashCase);
    }
    this.base = { ...base, ...own };
  }

  /**
   * Value for a token bound from an input: the input (numbers get `unit`), else the element's own
   * style, else the theme (`null` = no value, the CSS default).
   */
  token(token: string, value: number | string | null | undefined, unit = ''): string | null {
    if (value !== null && value !== undefined && value !== '') {
      return typeof value === 'number' ? `${value}${unit}` : value;
    }
    return this.base[token] ?? null;
  }
}
