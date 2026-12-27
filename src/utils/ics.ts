import { PROGRAM_DAYS } from '../logic/program';

/** Daglig påminnelse i lokal tid under omgångens 30 dagar. */
export function buildIcs(startDate: string, time: string, uid: string, now = new Date()): string {
  const day = startDate.replaceAll('-', '');
  const [h, m] = time.split(':');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FORM 30//SV',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:form30-${uid}@form30`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T${h}${m}00`,
    'DURATION:PT15M',
    `RRULE:FREQ=DAILY;COUNT=${PROGRAM_DAYS}`,
    'SUMMARY:FORM 30: dagens pass',
    'DESCRIPTION:Genomför dagens pass och registrera dina steg.',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    'DESCRIPTION:FORM 30: dagens pass',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
