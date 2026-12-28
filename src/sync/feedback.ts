/* Feedback från deltagarna till den som ansvarar för gruppen. */
import { getData } from '../state/store';
import { storageKey } from '../logic/backup';
import { rpc } from './supabase';

export type FeedbackKind = 'fel' | 'forslag' | 'annat';
export interface FeedbackItem {
  id: number;
  username: string;
  kind: FeedbackKind;
  body: string;
  /** Antal bilder. De hämtas först när posten öppnas. */
  images: number;
  info: string;
  done: boolean;
  /** Ska åtgärdas, med en egen kommentar till den som gör det. */
  todo: boolean;
  note: string;
  /** Vad som gjordes. */
  reply: string;
  created_at: string;
}

const key = async () => storageKey(getData().account!.code);
/** Bilder kan ta tid på ett långsamt nät. */
const PATIENT = 60_000;

export async function sendFeedback(kind: FeedbackKind, text: string, images: string[], info: string): Promise<'klar' | 'fullt' | 'fel'> {
  try {
    return await rpc<'klar' | 'fullt'>('form30_feedback_send', { p_key: await key(), p_kind: kind, p_text: text, p_images: images, p_info: info }, PATIENT);
  } catch {
    return 'fel';
  }
}

/** Tom för alla utom den som ansvarar för gruppen. */
export async function listFeedback(): Promise<FeedbackItem[]> {
  return getData().account ? rpc<FeedbackItem[]>('form30_feedback_inbox', { p_key: await key() }) : [];
}

export const feedbackImages = async (id: number): Promise<string[]> =>
  (await rpc<string[] | null>('form30_feedback_images', { p_key: await key(), p_id: id }, PATIENT)) ?? [];

export type FeedbackStatus = 'ny' | 'atgarda' | 'klar';
export const markFeedback = async (id: number, status: FeedbackStatus, note: string): Promise<void> =>
  rpc('form30_feedback_mark', { p_key: await key(), p_id: id, p_status: status, p_note: note });

/** Varken klar eller markerad för åtgärd. */
export const isUnread = (item: FeedbackItem): boolean => !item.done && !item.todo;

/** Texten till Claude. Vad som ska göras läses i databasen, och hur står i CLAUDE.md. */
export const CLAUDE_TEXT = 'Kör feedbacken i FORM 30. Följ avsnittet Feedback i CLAUDE.md i repot FORM30/form30.';
export const CLAUDE_LINK = `https://claude.ai/new?q=${encodeURIComponent(CLAUDE_TEXT)}`;
