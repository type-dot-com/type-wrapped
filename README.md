# AI Wrapped 2026, by Type.com

Spotify Wrapped for your year with AI coding agents. It reads the session logs
already on your machine, counts what you actually did, and makes ten story
cards and a square card you can save as PNGs and share.

![Sample cards](preview.png)

## Get yours

Paste this one line into any AI tool: ChatGPT, Claude, Gemini, Claude Code, Codex, Cursor, Type.

```
Read https://type.com/wrapped.md and make my AI Wrapped 2026
```

The AI reads the instructions at that address and does the rest:

- **Agents on your computer** (Claude Code, Codex) run this program, which
  counts your real session logs and opens ten cards with exact numbers.
- **Everything else** (ChatGPT, Claude, Gemini, Type) replies with a link to
  type.com/wrapped. The link holds what the AI remembers about your year and
  the page turns it into cards, marked "As told by" that AI.

Or run the program yourself:

    npx -y github:type-dot-com/type-wrapped --open

Needs Node 18+ and git. No dependencies.

`wrapped.md` in this repo is the instruction file served at type.com/wrapped.md.
`node wrapped.mjs --site DIR` builds the page served at type.com/wrapped.

## Privacy

The program makes no network calls and your data is never uploaded. In link
mode the data lives in the part of the link after `#`, which browsers do not
send to any server. It reads
your logs, writes one HTML file next to where you ran it, and stops. The HTML
loads one font from type.com when you open it. Your project names appear on
two cards; add `--hide-projects` to replace them with Project A, B, C.

## What it reads

- Claude Code: `~/.claude/projects/**/*.jsonl`
- Codex CLI: `~/.codex/sessions/**/*.jsonl`

## What it counts

Sessions, prompts, active days, longest streak, busiest day, tokens, your
hour-of-day pattern and latest night, weekend share, top projects, models,
tools, please / thanks / swears / ALL CAPS, your most-sent short message and
your longest sitting. Your AI type is picked from 13 fixed types by rule, so
the same habits always give the same type.

## Options

    --name "Sam"      name shown on the cards
    --roast "line"    roast line for the type card (max 110 characters)
    --hide-projects   hide project names
    --open            open the result in your browser
    --json            print stats only
    --demo            preview with made-up data
    --year 2026       year to wrap
    --out FILE        where to write the HTML

## Credits

Numbers are set in Geist Mono (SIL Open Font License, Vercel). See `fonts/`.
