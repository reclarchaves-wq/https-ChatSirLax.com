import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { OFFICIAL_OWNER } from '../config/ownerConfig';
import {
  DistressAlert,
  DistressCategory,
  DistressSeverity,
  DistressSource,
  DistressStatus,
  GradeLevel,
} from '../types';

export const FOUNDER_EMAIL = OFFICIAL_OWNER.email.toLowerCase();

export function isFounderUser(user: User | null | undefined): boolean {
  if (!user || !user.email || !user.emailVerified) return false;
  return user.email.trim().toLowerCase() === FOUNDER_EMAIL;
}

export interface CreateDistressAlertInput {
  studentName?: string;
  gradeLevel?: GradeLevel | 'unknown';
  schoolName?: string;
  category: DistressCategory;
  severity: DistressSeverity;
  source: DistressSource;
  messageText: string;
  matchedSignals?: string;
  locationHint?: string;
  contactHint?: string;
}

const VALID_GRADES = new Set(['grade-1', 'grade-4', 'junior-high', 'senior-high', 'college', 'unknown']);
const VALID_CATEGORIES = new Set<DistressCategory>(['hunger', 'danger', 'financial', 'mixed']);
const VALID_SEVERITIES = new Set<DistressSeverity>(['critical', 'high', 'medium']);
const VALID_SOURCES = new Set<DistressSource>(['chat-auto', 'direct-help-form']);
const VALID_STATUSES = new Set<DistressStatus>(['new', 'in-progress', 'resolved', 'archived']);

function formatTimestamp(ts: unknown): { ms: number; label: string } {
  if (ts instanceof Timestamp) {
    const date = ts.toDate();
    return {
      ms: date.getTime(),
      label: date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }
  const now = Date.now();
  return {
    ms: now,
    label: 'Just now',
  };
}

export async function createDistressAlert(
  user: User,
  input: CreateDistressAlertInput
): Promise<string> {
  if (!user || !user.emailVerified) {
    throw new Error('Verified Google sign-in is required to send an urgent alert to the founder.');
  }

  const email = (user.email || '').trim().slice(0, 120);
  if (email.length < 3) {
    throw new Error('A verified Google email address is required.');
  }

  const studentName = (input.studentName || user.displayName || email.split('@')[0] || 'Student')
    .trim()
    .slice(0, 60);
  const messageText = (input.messageText || '').trim().slice(0, 4000);
  if (!messageText) {
    throw new Error('Please describe the situation so the founder knows how to help.');
  }

  const gradeLevel = VALID_GRADES.has(input.gradeLevel || '')
    ? (input.gradeLevel as GradeLevel | 'unknown')
    : 'unknown';
  const category = VALID_CATEGORIES.has(input.category) ? input.category : 'financial';
  const severity = VALID_SEVERITIES.has(input.severity) ? input.severity : 'high';
  const source = VALID_SOURCES.has(input.source) ? input.source : 'chat-auto';

  const payload: Record<string, unknown> = {
    uid: user.uid,
    studentName: studentName || 'Student',
    studentEmail: email,
    gradeLevel,
    category,
    severity,
    source,
    messageText,
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const schoolName = (input.schoolName || '').trim().slice(0, 100);
  if (schoolName) payload.schoolName = schoolName;

  const matchedSignals = (input.matchedSignals || '').trim().slice(0, 300);
  if (matchedSignals) payload.matchedSignals = matchedSignals;

  const locationHint = (input.locationHint || '').trim().slice(0, 150);
  if (locationHint) payload.locationHint = locationHint;

  const contactHint = (input.contactHint || '').trim().slice(0, 120);
  if (contactHint) payload.contactHint = contactHint;

  try {
    const docRef = await addDoc(collection(db, 'distressAlerts'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'distressAlerts');
    return '';
  }
}

export function subscribeFounderDistressAlerts(
  user: User | null,
  onUpdate: (alerts: DistressAlert[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFounderUser(user)) {
    onUpdate([]);
    return () => {};
  }

  const path = 'distressAlerts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DistressAlert[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const created = formatTimestamp(d.createdAt);
        const updated = formatTimestamp(d.updatedAt);

        return {
          id: docSnap.id,
          uid: String(d.uid || ''),
          studentName: String(d.studentName || 'Student'),
          studentEmail: String(d.studentEmail || ''),
          gradeLevel: VALID_GRADES.has(String(d.gradeLevel))
            ? (d.gradeLevel as GradeLevel | 'unknown')
            : 'unknown',
          schoolName: typeof d.schoolName === 'string' ? d.schoolName : undefined,
          category: VALID_CATEGORIES.has(d.category) ? d.category : 'financial',
          severity: VALID_SEVERITIES.has(d.severity) ? d.severity : 'high',
          source: VALID_SOURCES.has(d.source) ? d.source : 'chat-auto',
          messageText: String(d.messageText || ''),
          matchedSignals: typeof d.matchedSignals === 'string' ? d.matchedSignals : undefined,
          locationHint: typeof d.locationHint === 'string' ? d.locationHint : undefined,
          contactHint: typeof d.contactHint === 'string' ? d.contactHint : undefined,
          status: VALID_STATUSES.has(d.status) ? d.status : 'new',
          founderNotes: typeof d.founderNotes === 'string' ? d.founderNotes : undefined,
          resolvedBy: typeof d.resolvedBy === 'string' ? d.resolvedBy : undefined,
          createdAtMs: created.ms,
          createdAtLabel: created.label,
          updatedAtLabel: updated.label,
        };
      });

      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export async function updateDistressAlertByFounder(
  user: User,
  alertId: string,
  updates: {
    status: DistressStatus;
    founderNotes?: string;
  }
): Promise<void> {
  if (!isFounderUser(user)) {
    throw new Error('Only the verified founder account can update distress alert triage status.');
  }

  const nextStatus = VALID_STATUSES.has(updates.status) ? updates.status : 'in-progress';
  const cleanNotes = (updates.founderNotes ?? '').trim().slice(0, 1000);
  const resolvedBy = (user.email || OFFICIAL_OWNER.email).trim().slice(0, 120);

  const path = `distressAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'distressAlerts', alertId), {
      status: nextStatus,
      founderNotes: cleanNotes,
      resolvedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function supplementStudentAlertDetails(
  alertId: string,
  details: {
    locationHint?: string;
    contactHint?: string;
  }
): Promise<void> {
  const path = `distressAlerts/${alertId}`;
  const locationHint = (details.locationHint || '').trim().slice(0, 150);
  const contactHint = (details.contactHint || '').trim().slice(0, 120);

  if (!locationHint && !contactHint) return;

  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (locationHint) patch.locationHint = locationHint;
  if (contactHint) patch.contactHint = contactHint;

  try {
    await updateDoc(doc(db, 'distressAlerts', alertId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDistressAlert(alertId: string): Promise<void> {
  const path = `distressAlerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'distressAlerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
