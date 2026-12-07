/** Det som delas: appens namn, en mening om den och adressen. */
interface ShareContent {
  title: string;
  text: string;
  url: string;
}

/** Webbläsarens delningsmeny och urklipp, när de finns. */
export interface ShareEnv {
  share?: (data: ShareContent) => Promise<void>;
  writeText?: (text: string) => Promise<void>;
}

/** Vad trycket gjorde: delningsmenyn öppnades, adressen kopierades, eller den ska visas. */
export type ShareOutcome = 'shared' | 'copied' | 'shown';

/** Appens adress, utan fil, fråga eller #, från sidans adress (#280). */
export const appUrl = (href: string): string => new URL('./', href).href;

/**
 * Dela Pausljud, som i Libell (#280): telefonens delningsmeny med adressen, annars kopieras
 * adressen, och utan urklipp visas den.
 */
export async function shareApp(env: ShareEnv, content: ShareContent): Promise<ShareOutcome> {
  if (env.share) {
    try {
      await env.share(content);
    } catch {
      // Delningsmenyn stängdes, och då finns inget mer att göra.
    }
    return 'shared';
  }
  if (!env.writeText) return 'shown';
  try {
    await env.writeText(content.url);
    return 'copied';
  } catch {
    return 'shown';
  }
}
