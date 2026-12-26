import { digest, sign } from '@optimystic/quereus-plugin-crypto';
import { type ColumnValue, type SignedTable, signedFields } from './signed-fields.js';

/** A member's key pair for one strand, as base64url. Sereus's `Ed25519KeyPair` has this shape. */
export interface Signer {
  publicKeyB64: string;
  privateKeyB64: string;
}

/** Signs a list of values the way the schema's `verify(digest(...))` checks them. */
export function signValues(signer: Signer, values: readonly ColumnValue[]): string {
  const hash = digest([...values], 'sha256', 'bytes') as Uint8Array;
  return sign(hash, signer.privateKeyB64, 'ed25519', 'bytes', 'base64url', 'base64url') as string;
}

export const signRow = (signer: Signer, table: SignedTable, row: Readonly<Record<string, ColumnValue>>): string =>
  signValues(signer, signedFields(table, row));
