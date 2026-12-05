import { describe, expect, it } from 'vitest';
import { isValidClientId } from './link';

const VALID = '0123456789abcdef0123456789ABCDEF';

describe('#8 Client ID', () => {
  it('#8 32 hexadecimala tecken godkänns, även med mellanslag runt', () => {
    expect(isValidClientId(VALID)).toBe(true);
    expect(isValidClientId(`  ${VALID}  `)).toBe(true);
  });

  it.each([
    ['för kort', VALID.slice(1)],
    ['för långt', `${VALID}0`],
    ['extra tecken före', `x${VALID}`],
    ['extra tecken efter', `${VALID}x`],
    ['annat än hex', 'g123456789abcdef0123456789abcdef'],
    ['tomt', ''],
  ])('#8 %s avvisas', (_name, id) => {
    expect(isValidClientId(id)).toBe(false);
  });
});
