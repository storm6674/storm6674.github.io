# RSChecklist

Track your RuneScape 3 dailies, weeklies, and monthlies. See what’s left to do and when each list resets.

[Open RSChecklist](https://rschecklist.github.io/)

## What you can do

- Track recurring tasks, subtasks, reset times, and streaks.
- Keep separate lists for each character and add one-time to-dos.
- Keep notes and save links to guides you use often.
- Use `Ctrl + K` or `Cmd + K` to find tasks, notes, and actions.
- Back up your lists from **Backup & Restore**.

You can use the tracker without an account. Your data stays in your browser unless you connect Discord to sync across devices. If you move to another browser without sync, export a backup first and import it there.

## Run it locally

RSChecklist is a static site with no build step. From the project folder, run a local web server. If you have Python installed, you can use this command.

```sh
python -m http.server 8000
```

Open `http://localhost:8000` in your browser. If you’re setting up your own cloud sync, put your Supabase project URL and publishable key in `config.js` and configure Discord sign-in in Supabase.

## Run regression tests

With Node.js 22 or later installed, run `node --test` from the project folder.

## About the project

I built RSChecklist for the RuneScape 3 community to make recurring tasks easier to track. I’ll update the default checklist as the game changes, and you can customize it to fit how you play.

RSChecklist is an unofficial fan project and isn’t affiliated with Jagex.

All rights reserved. Please do not copy, modify, or redistribute the source code without permission.
