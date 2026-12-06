import { ModelError } from '../model/model';
import { redirectUriFor } from '../spotify/loginHint';
import type { ShareFile } from './share';

import { SHARE_PARAM } from './shareCode';

export { shareCodeIn } from './shareCode';

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const output = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output).arrayBuffer());
}

const toBase64Url = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/**
 * Länken med delningen packad i #-delen, som aldrig skickas till någon server.
 * Sidans egen adress används utan frågor och tidigare #-del.
 */
export async function encodeShareLink(pageUrl: string, share: ShareFile): Promise<string> {
  const packed = await transform(
    new TextEncoder().encode(JSON.stringify(share)),
    new CompressionStream('deflate-raw'),
  );
  return `${redirectUriFor(pageUrl)}#${SHARE_PARAM}=${toBase64Url(packed)}`;
}

/** Packar upp koden till delningens text. En trasig kod ger ModelError. */
export async function decodeShareCode(code: string): Promise<string> {
  try {
    const bytes = await transform(fromBase64Url(code), new DecompressionStream('deflate-raw'));
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (!text) throw new Error('tom');
    return text;
  } catch {
    throw new ModelError('notPausljud');
  }
}

/** Delningsmenyn användes, länken kopierades, eller inget gick (#249). */
export type ShareLinkResult = 'shared' | 'copied' | 'failed' | 'cancelled';

interface LinkTarget {
  /** Delningsmenyn, där den finns. */
  share?: (data: { url: string; title: string }) => Promise<void>;
  copy: (text: string) => Promise<void>;
}

/** Länken till delningsmenyn, annars kopierad. Avbryter man menyn händer inget mer. */
export async function deliverLink(link: string, target: LinkTarget): Promise<ShareLinkResult> {
  if (target.share) {
    try {
      await target.share({ url: link, title: 'Pausljud' });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await target.copy(link);
    return 'copied';
  } catch {
    return 'failed';
  }
}
