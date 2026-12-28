# DataScope: The Evidence Lab

DataScope is a website for Grade 5 PYP children (age 10 to 11). Each child runs a full data
investigation in five steps: **Ask, Plan, Collect, Explore, Conclude**. Along the way the app
records *how* the child reasons (predictions, changed guesses, answers, how sure they are),
not only whether an answer is right. It was made for a bachelor thesis at GIU.

- **Live site:** https://habiba-11.github.io/datascope/
- **Teacher dashboard:** https://habiba-11.github.io/datascope/teacher/
- Plain HTML, CSS and JavaScript modules. No framework and no build step.

## The rooms

A child starts on the **start page** (`index.html`): they make an anonymous explorer code
(for example `FOX-4725`) and watch a short story. In the story, Pip the owl shows Sara, an
invented girl, solving a question about sleep in 8 scenes. The lines are read aloud. Then it
is the child's turn, and the rooms open one at a time.

| Step | Room | What the child does |
|---|---|---|
| Ask + Plan | **Question Studio** | Picks one of 4 questions. Fixes two weak survey questions (Fix 1: picks the better of two; Fix 2: rewrites one, with a checklist). There is an optional bonus: writing their own question. Then they predict the answer. |
| Collect | **Data Hub** | Taps "Run survey". The pretend classmates answer one by one, and the tally grows. |
| Explore | **Graph Lab** | Draws a bar, line, pie or dot plot. Then they say what the graph tells them, and what it can NOT tell. |
| Explore | **Number Lab** | Checks their guess with the mean, median, mode and range. Then, depending on the question: "Build it" (choose numbers for a given mean), find Mia's mistake, "Sort the cards" to find the median, a real-life task, "Mean of games?" or "Which spreads out more?". A Maths recap explains each statistic. |
| Explore | **Chance Lab** | Picks a coin, a die, a fair spinner or an unfair spinner. Says how likely an outcome is, tries once, then tests it many times (10, 50 or 500 tries), and compares "should happen" with "did happen". |
| Conclude | **Evidence Board** | Says what they found, picks the proof, and says how sure they are. The result is a stamped Evidence Card. |
| End | **My journey** | Three tabs: What I learned, My journey, My ID. There are fireworks, and a "What next?" choice. |

The four questions are in `data/scenarios/`:

- **Sleep hours:** one extreme value pulls the mean away from the median.
- **Shoe sizes:** the data has two modes.
- **Favourite playground game:** the answers are words, so only the mode makes sense.
- **Reading minutes, Class A vs Class B:** the same mean, but a different spread.

**Extras:**

- **Badges** (12) reward good reasoning, never speed. There are no timers and no leaderboards.
- **Pip's Wardrobe:** the child can dress Pip with 16 items. 5 are free; the others open with a badge or a finished step.
- **Hint** buttons in most tasks (they show example answers the child can change), and an "About this room" tab in every room.
- **Settings:** sound, music, Exit, and "I'm finished" (for shared computers).

## Folder structure

```
index.html            start page (code + story)
rooms/                one HTML page per room
teacher/index.html    teacher dashboard
css/                  styles; theme.css holds every colour, size and timing
js/
  app.js              the frame of every room page (top bar, step bar, task card)
  rooms/              one file per room: what happens on that page
  helpers/            the rules and the maths (stats, generator, checker, badges...);
                      no screen code, so most of them are tested
  storage/            save.js = saving in the browser; sync.js = sending to the database
  teacher/            the teacher dashboard
  scenes/, art/       our own SVG drawings (room places, Pip's outfits)
  vendor/             Chart.js and GSAP (local copies)
  config.js           database settings and feature switches
data/scenarios/       the recipes of the pretend classes
data/content/         every text the children read (story, phases, hints, wardrobe...)
assets/               fonts, the story's voice files, the fireworks sound
backend/schema.sql    the database tables and their safety rules
tests/                automated tests (node --test)
dev/                  developer tools (never loaded by the website)
```

Each code file starts with one line that says what it does.

## How one click travels through the code

Example: the child taps **"Run survey"** in the Data Hub.

1. **Screen:** `rooms/data-hub.html` is an almost empty page. It loads
   `js/rooms/data-hub.js`.
2. **Room:** `data-hub.js` calls `mountShell()` from `js/app.js`, which draws the top bar,
   the step bar, the task card and Pip. Then it calls `setupActionBar()`
   (`js/action-bar.js`) to put the green "Run survey" button in the bar.
3. **Helpers:** when the page opens, `generateClassData()` (`js/helpers/generator.js`)
   builds the pretend class's answers from the scenario's recipe. The tap calls
   `runSurvey()`, which shows the answers one at a time. It uses `js/helpers/tally.js` for
   the bars, `js/sounds.js` for the ticks and `js/motion.js` for Pip's hop.
4. **Saving:** at the end, `logEvent('data-hub', 'data-seen', { scenarioId, seed, ... })`
   (`js/helpers/log.js`) adds one entry to the reasoning log.
   - `js/storage/save.js` writes the entry into the browser's storage at once.
   - The log sends a `datascope:logged` event. Then `js/storage/sync.js` sends the waiting
     entries to the database about 1.5 s later.
   - With no internet, the entries wait and are sent later, without duplicates.
   - The same event lets `js/celebrate.js` check for new badges.
5. When the class is done, `finishPhase('collect')` (`js/phase-progress.js`) saves the
   step as done and shows the end-of-room card. Then the next step opens.

Every room works the same way. The page loads its room file. The room file uses the shell
and the helpers, and every important moment goes through `logEvent()`.

## Run, test, deploy

| Job | How |
|---|---|
| Run it on your computer | Open the folder in VS Code and start **Live Server** on `index.html`. ES modules do not work from `file://`. |
| Run the tests | `npm test` (Node's built-in test runner; 452 tests) |
| After adding, removing or renaming a JS file or an import | `npm run preload`. It updates each page's list of scripts between `<!-- preload:start -->` and `<!-- preload:end -->`, and `npm test` fails until you run it. |
| Before every push | `npm run deploy-check`. It runs the tests, says if the database is on, and warns you if something is not committed. |
| Put a change online | `git add .`, then `git commit -m "..."`, then `git push`. GitHub Pages serves the `main` branch; the site updates in 1 to 2 minutes. If the browser shows the old version, press Ctrl + Shift + R. |

`npm install` is only needed for two developer tools: `dev/firework-bangs.mjs` uses
playwright-core. `dev/make-voice.mjs` remakes the voice files; how to run it is written at
the top of that file.

## Database, teacher login and privacy

The children's work is stored in a free **Supabase** database (PostgreSQL). The website
talks to it with plain `fetch()`.

**Settings:** these are in `js/config.js`:

- `BACKEND.enabled`
- the project URL
- the **publishable** key (`sb_publishable_...`). This key is meant to be public.

**Never** put the secret key (`sb_secret_...`) or the database password in the code or on
GitHub. A test checks this.

**Setting it up (once):**

1. Create a Supabase project.
2. In **SQL Editor**, paste all of `backend/schema.sql` and press **Run**. It is safe to run twice.
3. Under **Authentication**, turn off "Allow new users to sign up".
4. Under **Authentication → Users**, create the teacher's account (email + password, Auto Confirm).
5. Mark that account as a teacher in the SQL Editor:
   ```sql
   insert into public.teachers (user_id, email)
   select id, email from auth.users where email = 'teacher@example.com'
   on conflict (user_id) do nothing;
   ```

**Who may do what:** this is enforced by the database's row-level security, not only by
the website.

- A child's browser may only **add** log entries.
- Only a logged-in account listed in the `teachers` table may **read or delete** them.
- Nobody can read or change the `teachers` list from the website.

**Teacher dashboard** (`teacher/`): it has 4 tabs.

- **Class:** the big picture.
- **Children:** one row per child; "Open" shows one child's work.
- **Thesis data:** downloads `thesis-metrics.csv`, its data dictionary, and every log moment. It can also show made-up DEMO children, which are never exported.
- **Settings:** "Clear this device", and a preview that opens every room. Turn the preview off before a child uses the device.

**Stored:**

- the anonymous code
- the reasoning-log moments: type, room, time, what the child chose or typed, whether an
  answer was their own words or from a hint, and the scenario and seed
- the teacher's login (Supabase Auth)

**Not stored:** names, emails of children, photos, birthdays, school or class. The code
rule (3 to 10 characters, with at least one letter and one digit) is checked by the app and by the database.

**Honest risk:** children type free text, so a child could type a name. Remind them not to.

**Deleting data:**

- **One child:** in the teacher dashboard, open the child and tap "Delete all of CODE's
  data" twice.
- **One question of one child:** open the child and tap 'Delete only "QUESTION"' twice.
  Only that question's work is deleted (for a two-class question, Class B's part too).
  The child's other questions stay.
- **Codes that never picked a question** (for example, a child who only used the
  Wardrobe): they show as "No question yet" rows in Children, with their own Delete button.
- **Test data, before a study:** run this in the SQL Editor:
  ```sql
  delete from public.log_entries where code like 'TEST-%' or code like 'OWL-%';
  delete from public.log_entries where code in ('EMU-3966', 'PUMA-1683', 'CAMEL-1282', 'ZEBRA-1510', 'TIGER-3508');
  ```
  This keeps the simulated children below.
- **Simulated children (kept on purpose):** these 16 codes are not real children. A script
  played them in a browser on 27 December 2026, typing made-up answers. Keep them apart from
  real pilot data:
  HIPPO-5561, SWAN-9398, PANDA-6541, CAMEL-2096, FROG-1212, ZEBRA-9802, MOOSE-1584,
  HAWK-7606, MOOSE-3402, FOX-5890, BEE-4440, LION-4053, LION-8213, LLAMA-1857,
  CAMEL-8299, BISON-3788 (BISON-3788 stopped after Collect).
- **After the study:** delete the Supabase project (Project Settings → General).

**Free projects pause after about 7 days without use.** Open the Supabase dashboard before
each school session. If the project is paused, click **Restore project** and wait a few minutes.

## The survey data is synthetic

No real child's answers are used in the rooms. Each "pretend class" is made by a seeded
random generator (`js/helpers/generator.js`, mulberry32) from a recipe in
`data/scenarios/`. The recipe sets the class size, the possible answers and the target mean,
median, mode and range.

The generator checks its own result against the recipe. If the result does not match, it
tries the next seed. The scenario and the seed are logged, so the exact data a child saw can
be made again. The app tells the children that the class is made up.

## Libraries, fonts, voices and AI assistance

- **Chart.js 4.5.1** (MIT licence), `js/vendor/chart.umd.min.js`: the charts.
- **GSAP 3.15.0** (GreenSock standard no-charge licence, https://gsap.com/standard-license),
  `js/vendor/gsap.min.js`: the bigger motions.
- **Fonts:** Baloo 2 and Nunito, SIL Open Font License 1.1, stored in `assets/fonts/`. The
  licence note is in `css/fonts.css`.
- **Voices:** Pip's and Sara's lines are audio files in `assets/voice/`. They were made with
  **Kokoro-82M**, an open text-to-speech model (Apache 2.0), so the voices are AI-made and
  belong to no real person. The class's lines use the browser's own voice.
- **Fireworks sound:** `assets/sounds/fireworks.mp3`.
- Everything is stored with the app, so no page loads anything from the internet except the
  database.
- **AI assistance:** the code, the tests and this README were written with the help of
  **Claude** (Anthropic), an AI assistant. The design decisions, the content choices and the
  testing with children are the author's.

## Known limitations

- **Real devices:** mainly checked in Chrome on Windows. Not yet checked on a real
  Chromebook or tablet, or with a screen reader.
- **English only.** Arabic (right-to-left) is future work.
- **Children cannot read the database.** A child who types their code on another computer
  carries on online, but the step bar starts again at Ask. Pip's outfit is saved per browser.
- **The class's voice:** their lines use the browser's voice, which sounds different on each
  computer and may start late or stay silent on a slow connection. Pip and Sara use files;
  if a file has not loaded after 4 s, the browser's voice reads the line instead.
- **The database must be awake:** if the free Supabase project is paused, the work waits in
  the browser until it is restored.
- **Bar colours:** Graph Lab's colours repeat after 5 values (the labels carry the meaning).
- **Harmless console message:** the fade between rooms sometimes logs "Transition was
  aborted". Children don't see it.
