# Exercise database

The exercises behind the workout search and the calories they burn. It is part of the code, so it works without an account, the internet or MongoDB.

```bash
node scripts/workouts/build.mjs          # write the files the server and the app use
node scripts/workouts/build.mjs --check  # only report whether they are up to date
node server/testExercises.js             # check the values, the search and the API
```

The build writes `server/config/exerciseDatabase.js`, `server/config/exercisePhotos.js`, `client/src/i18n/exerciseNames.js` and `client/src/config/quickExercises.js`. Don't edit those by hand.

## Where the calories come from

Every exercise has a MET value from the [2024 Adult Compendium of Physical Activities](https://pacompendium.com/adult-compendium/), the table researchers use for energy spent. `ref` is the activity code there, and `sources/compendium-2024.json` has the values that are used.

- **Calories** = MET × body weight in kg × hours.
- **Sets and reps:** the Compendium measures lifting by time, so the time is worked out: 4 seconds a rep and 90 seconds of rest a set. Those two numbers are a usual pace chosen for this app, not from the table.
- **Single lifts** have no value of their own there. Each one uses the group it belongs to: 3.5 for general lifting at 8 to 15 reps, 5.0 for squats and deadlifts, 3.8 for push-ups, pull-ups and lunges, 2.8 for crunches and planks, 6.0 for Olympic lifts.
- **The kilos lifted** do not change the calories, because the table has no value for them.
- **Kabaddi and padel** are not in the Compendium, so they are not included.
- **An exercise the user adds** gets a general value for its type (`server/config/workoutDataset.js`).

The muscles, equipment and usual sets, reps and minutes were written for this project. The weights are for a beginner.

## Files

- `strength.txt`, `strength-timed.txt`, `cardio.txt`, `sports.txt`, `flexibility.txt`: the exercises, one per line. The first line says what each column is. The best known come first, because the search keeps that order.
- `words.txt`: muscles and equipment in three languages.
- `sources/`: the values copied from the Compendium.
- `photos.json`: file, artist, licence and page of every picture in `client/public/exercises/`. The photos are from Wikimedia Commons and the drawings are by Everkinetic, from Wikimedia Commons and [wger](https://wger.de). All are free to use with credit, cropped and made smaller. The app shows the credit next to the chosen exercise. Slower or harder versions of an exercise may share its photo. The ones marked `drawing` were drawn for this app; their sources are in `drawings/`. Other pictures on wger were left out, because many were copied from other websites.

## API

`GET /api/exercises?q=&target=&muscle=&equipment=&limit=&offset=` and `GET /api/exercises/:id`. No account needed.
