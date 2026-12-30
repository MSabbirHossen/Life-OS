# Events from Google Calendar and other apps

## Import from Google Calendar

The button beside "New event" on the Calendar page. The app reads the calendars itself, straight from Google
(`client/src/utils/googleCalendar.js`), and sends only the events to `POST /api/calendar/import`. The Google token is
not sent to Life OS or kept.

- It is a copy made when the user asks for it, not a live sync. Importing again adds what is new, updates what changed
  and removes what is gone. Events the user changed in Life OS stay as they are. One they deleted in Life OS comes back;
  one they marked as done does not.
- Repeats that Life OS lacks (every second week, the last Friday, …) come in as single days, from one year back to two
  years ahead.
- Declined invitations, working locations and Google Tasks are left out.

### Setup, once, in the Google Cloud project of `VITE_GOOGLE_CLIENT_ID`

1. APIs & Services → Library → **Google Calendar API** → Enable.
2. Google Auth Platform → Data access → add the scope `https://www.googleapis.com/auth/calendar.readonly`.
3. While the app is in "Testing", add each Google account under Audience → Test users. For everyone else, publish the app
   and send it for Google's verification: this scope is "sensitive", and until then Google shows a warning and
   limits the app to 100 users.

On iOS the button stays hidden until Google sign-in is set up (`docs/mobile/IOS-SETUP.md`).

## Events from other apps

- **Android:** Life OS is offered when an app asks for a calendar to add an event, and for `.ics` files
  (`CalendarPlugin.java`). Apps that open Google Calendar by name, or its website, don't ask.
- **iOS:** Apple has no such choice for adding events. Life OS is offered for `.ics` files, by opening or sharing them.

The event opens in the form (`client/src/utils/nativeEvents.js`) and is saved only when the user presses Save.
