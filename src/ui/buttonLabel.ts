import type { MessageKey } from '../i18n';
import type { Button } from '../model/types';

/** Knappens namn. En standardknapp utan eget namn följer valt språk (#5). */
export function buttonLabel(button: Button, t: (key: MessageKey) => string): string {
  if (button.name || !button.builtIn) return button.name;
  return t(`button.builtIn.${button.builtIn}`);
}
