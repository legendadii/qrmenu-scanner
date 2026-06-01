import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Backend sends UTC datetimes without 'Z'. Appending 'Z' forces correct
// UTC interpretation so toLocaleTimeString converts to the user's local time.
export function parseUTC(iso: string): Date {
  if (!iso) return new Date();
  return new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z');
}
