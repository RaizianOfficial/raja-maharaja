import type { RoleType } from '../types/game';

const BASE_ROLES: RoleType[] = ['RAJA', 'MANTRI', 'CHOR', 'SIPAHI'];

/**
 * Cryptographically fair Fisher-Yates shuffle using Web Crypto API.
 */
export function cryptoShuffleRoles(): RoleType[] {
  const deck: RoleType[] = [...BASE_ROLES];
  const randomValues = new Uint32Array(deck.length);
  window.crypto.getRandomValues(randomValues);

  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomValues[i] % (i + 1);
    const temp = deck[i];
    deck[i] = deck[j];
    deck[j] = temp;
  }

  return deck;
}

/**
 * Computes a short SHA-256 verification tag (e.g. #R04-9A2F) so players
 * can verify the deck order was locked before any card was touched.
 */
export async function computeFairnessHash(
  roundNumber: number,
  deck: RoleType[]
): Promise<string> {
  const saltBytes = new Uint8Array(4);
  window.crypto.getRandomValues(saltBytes);
  const saltHex = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const payload = `R${roundNumber}:${deck.join('-')}:${saltHex}`;
  const encoded = new TextEncoder().encode(payload);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  const hashArray = Array.from(new Uint8Array(digest));
  const shortHex = hashArray
    .slice(0, 2)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');

  const roundStr = String(roundNumber).padStart(2, '0');
  return `#R${roundStr}-${shortHex}`;
}

/**
 * Generates a random 4-digit room code (1000-9999).
 */
export function generateRoomCode(): string {
  const arr = new Uint32Array(1);
  window.crypto.getRandomValues(arr);
  return String(1000 + (arr[0] % 9000));
}
