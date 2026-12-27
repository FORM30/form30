/*
 * Media för övningarna.
 *
 * Lägg filer i public/media/ och peka på dem här, eller ange en fullständig URL.
 * Nyckeln är övningens id (se src/data/exercises.ts).
 *
 *   knaboj:       { type: 'video',  src: 'media/knaboj.mp4', poster: 'media/knaboj.jpg' },
 *   armhavningar: { type: 'gif',    src: 'media/armhavningar.gif' },
 *   planka:       { type: 'lottie', src: 'media/planka.json' },
 *
 * Övningar utan post visar den ritade animationen (src/data/moves.ts).
 * GIF saknar hastighetsstyrning och går därför i samma fart även under vila.
 */
export interface MediaSource {
  type: 'video' | 'gif' | 'lottie';
  src: string;
  poster?: string;
}

export const EXERCISE_MEDIA: Partial<Record<string, MediaSource>> = {};
