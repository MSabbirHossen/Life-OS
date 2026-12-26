// Events that other apps hand to Life OS: "add to calendar" on Android, and
// .ics files on both phones.
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { draftFromIcs, draftFromRequest } from './outsideEvents';
import { isIosApp } from './platform';

// Implemented in CalendarPlugin.java.
const LifeCalendar = registerPlugin('LifeCalendar');

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const readFile = (text) => draftFromIcs(text, zone()) || { failed: true };

/**
 * Calls onEvent with { draft, count } or { failed: true } for each event, also
 * for the one that opened the app. Returns a function that stops listening.
 */
export const listenForEvents = (onEvent) => {
  const handles = [];
  let stopped = false;
  const keep = (handle) => (stopped ? handle.remove() : handles.push(handle));
  const report = (name) => (err) => console.error(`[Calendar: ${name}]:`, err?.code, err?.message);

  if (isIosApp) {
    // iOS may tell about the file that opened the app twice.
    let last = {};
    const open = async (url) => {
      if (!/^file:.*\.ics$/i.test(url || '') || (last.url === url && Date.now() - last.at < 5000)) return;
      last = { url, at: Date.now() };
      try {
        onEvent(readFile(await (await fetch(Capacitor.convertFileSrc(url))).text()));
      } catch (err) {
        report('file')(err);
        onEvent({ failed: true });
      }
    };
    CapacitorApp.addListener('appUrlOpen', ({ url }) => open(url)).then(keep).catch(report('listen'));
    CapacitorApp.getLaunchUrl().then((launch) => open(launch?.url)).catch(report('launch'));
  } else {
    const take = async () => {
      try {
        const { event } = await LifeCalendar.take();
        if (!event) return;
        if (event.failed) onEvent({ failed: true });
        else onEvent(event.ics ? readFile(event.ics) : { draft: draftFromRequest(event, zone()), count: 1 });
      } catch (err) {
        report('event')(err);
      }
    };
    LifeCalendar.addListener('event', take).then(keep).catch(report('listen'));
    take();
  }
  return () => {
    stopped = true;
    handles.forEach((h) => h.remove());
  };
};
