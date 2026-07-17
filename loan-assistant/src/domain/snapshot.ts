// Snapshot hash display helper. The real sha256 hash is computed server-side
// (see server/src/loan_server/domain/snapshot.py); the app only ever displays
// the short form it receives, and this helper mirrors that abbreviation for any
// full digest that needs shortening client-side.

export function shortHash(fullHash: string): string {
  if (fullHash.length < 6) {
    throw new Error(`hash too short to abbreviate: ${fullHash}`);
  }
  return `0x${fullHash.slice(0, 3).toUpperCase()}…${fullHash.slice(-3).toUpperCase()}`;
}
