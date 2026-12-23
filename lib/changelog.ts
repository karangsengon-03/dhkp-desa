/**
 * Pembacaan riwayat perubahan. Penulisan dilakukan di lib/write.ts (addLog),
 * selalu dalam batch yang sama dengan perubahan datanya.
 */

import {
  collection, getDocs, limit, query, orderBy, startAfter,
  QueryConstraint, QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import { ChangelogEntry } from '@/types';

export const CHANGELOG_PAGE_SIZE = 200;

export interface ChangelogPage {
  entries: ChangelogEntry[];
  /** null bila sudah tidak ada data berikutnya */
  cursor: QueryDocumentSnapshot | null;
}

export async function getChangelogPage(after?: QueryDocumentSnapshot | null): Promise<ChangelogPage> {
  const constraints: QueryConstraint[] = [orderBy('editedAt', 'desc')];
  if (after) constraints.push(startAfter(after));
  constraints.push(limit(CHANGELOG_PAGE_SIZE));
  const snap = await getDocs(query(collection(db, 'changelog'), ...constraints));
  return {
    entries: snap.docs.map((d) => ({ id: d.id, ...d.data() } as ChangelogEntry)),
    cursor: snap.size === CHANGELOG_PAGE_SIZE ? snap.docs[snap.docs.length - 1] : null,
  };
}

/** Seluruh riwayat — hanya untuk ekspor dan cadangan. */
export async function getChangelog(): Promise<ChangelogEntry[]> {
  const snap = await getDocs(query(collection(db, 'changelog'), orderBy('editedAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ChangelogEntry));
}
