import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/** En befintlig fil i ui/, så att lint-reglerna för gränssnittet gäller. */
const UI_FILE = 'src/ui/StopBar.tsx';

async function lintMessages(code: string): Promise<string[]> {
  const [result] = await new ESLint().lintText(code, { filePath: UI_FILE });
  return (result?.messages ?? []).map((m) => m.ruleId ?? '');
}

describe('#28 XSS', () => {
  it('#28 lint förbjuder innerHTML', async () => {
    const messages = await lintMessages(
      'export const fill = (el: HTMLElement) => {\n  el.innerHTML = "x";\n};\n',
    );
    expect(messages).toContain('no-restricted-syntax');
  }, 30_000);

  it('#28 lint förbjuder dangerouslySetInnerHTML', async () => {
    const messages = await lintMessages(
      'export const Raw = () => <div dangerouslySetInnerHTML={{ __html: "x" }} />;\n',
    );
    expect(messages).toContain('no-restricted-syntax');
  }, 30_000);
});
