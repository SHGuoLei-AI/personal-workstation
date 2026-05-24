import { app } from 'electron';
import fs from 'fs';
import path from 'path';

export interface AppSettings {
  paUrl: string; // '' means localhost:8090
  hideDoneSchedule: boolean;
  caldavUrl: string;
  caldavUser: string;
  caldavPass: string;
  paRefreshInterval: number; // seconds, 0 = disabled
  calendarRefreshInterval: number; // seconds, 0 = disabled
}

const defaults: AppSettings = {
  paUrl: '',
  hideDoneSchedule: false,
  caldavUrl: 'https://caldav.helix-peak.com',
  caldavUser: 'lguo',
  caldavPass: 'caldav123',
  paRefreshInterval: 0,
  calendarRefreshInterval: 0,
};

let settings: AppSettings | null = null;

function settingsPath(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

export function getSettings(): AppSettings {
  if (settings) return settings;
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf-8');
    settings = { ...defaults, ...JSON.parse(raw) };
  } catch {
    settings = { ...defaults };
  }
  return settings!;
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  settings = { ...getSettings(), ...patch };
  fs.writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), 'utf-8');
  return settings;
}
