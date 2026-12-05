import axe from 'axe-core';

/**
 * Kör axe mot en renderad komponent och returnerar överträdelserna som läsbar text.
 * Kontrast kan inte mätas i jsdom, som saknar layout och färger. Den kontrolleras
 * i röktestet mot den byggda sidan i en riktig webbläsare (#94).
 */
export async function accessibilityViolations(container: Element): Promise<string[]> {
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map(
    (v) => `${v.id} (${v.impact ?? 'okänd'}): ${v.help} – ${v.nodes.map((n) => n.html).join(', ')}`,
  );
}
