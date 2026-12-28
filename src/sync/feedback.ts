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
  return getData().account ? rpc<FeedbackItem[]>('form30_feedback_list', { p_key: await key() }) : [];
}

export const feedbackImages = async (id: number): Promise<string[]> =>
  (await rpc<string[] | null>('form30_feedback_images', { p_key: await key(), p_id: id }, PATIENT)) ?? [];

export const markFeedback = async (id: number, done: boolean): Promise<void> =>
  rpc('form30_feedback_done', { p_key: await key(), p_id: id, p_done: done });
