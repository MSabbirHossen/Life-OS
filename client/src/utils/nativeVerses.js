import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform';
import { platform } from './notifications';

// Implemented in the apps: Verses.swift, and VersesPlugin.java with VerseReminders.java.
const LifeVerses = registerPlugin('LifeVerses');

// "Mark as read" on a notification does not open the app, so the phone keeps
// those until the app takes them: [{ item, at }].
export const takeReads = async () => (isNativeApp ? (await LifeVerses.takeReads()).reads : []);
export const onRead = (listener) => LifeVerses.addListener('read', listener);

// On Android the notifications plugin opens the app for every button, so these
// notifications are the app's own.
export const verseAlarms = platform === 'android' ? { schedule: (options) => LifeVerses.schedule(options) } : null;
