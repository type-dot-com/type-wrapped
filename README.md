# AI Wrapped 2026, by Type.com

Spotify Wrapped for your year with AI coding agents. It reads the session logs
already on your machine, counts what you actually did, and makes ten story
cards and a square card you can save as PNGs and share.

![Sample cards](preview.png)

## Get yours

Paste this into any AI tool: ChatGPT, Claude, Gemini, Claude Code, Codex, Cursor, Type.

```
Make my AI Wrapped 2026 (by Type.com). Follow these steps exactly.

STEP 1. If you can run terminal commands on my own computer, run:
npx -y github:type-dot-com/type-wrapped --open
If it prints "Open:", tell me my AI type and where the file is, and stop. If you cannot run commands, or it says no sessions were found, go to step 2.

STEP 2. Use only what you actually know about me from this year: your memory, our past chats, and anything in this workspace you can search. Do not invent anything. If you know almost nothing about me, ask me 5 quick questions first.

Pick the ONE type that fits me best: night-shift, dawn-patrol, weekend-warrior, streak-freak, one-word-boss, novelist, polite-society, rage-prompter, project-hopper, monogamist, delegator, rabbit-holer, co-author, second-opinion, confidant, eternal-student, builder, steady-hand.

Then reply with this link filled in, and nothing else. Use + for spaces and URL-encode other special characters.
https://type-dot-com.github.io/type-wrapped/#tool=YOUR_NAME&name=MY_FIRST_NAME&type=TYPE_ID&topics=TOPIC_1|TOPIC_2|TOPIC_3|TOPIC_4|TOPIC_5&ask=MY_MOST_REPEATED_REQUEST&odd=MY_STRANGEST_QUESTION&roast=ONE_ROAST_LINE

Rules: topics are 1 to 3 words each. ask is max 60 characters, odd max 80, roast max 110. Leave out any part you do not know. Only if you can truly count them, add &days=N&sessions=N&streak=N to the end.
```

What happens depends on the tool:

- **Agents on your computer** (Claude Code, Codex): they run the program, which
  counts your real session logs and opens ten cards with exact numbers.
- **Everything else** (ChatGPT, Claude, Gemini, Type): the AI replies with a
  link. The link holds what it remembers about your year, and the page turns
  it into cards. Those cards are marked "As told by" the AI, and only show
  numbers the AI could really count.

Or run the program yourself:

    npx -y github:type-dot-com/type-wrapped --open

Needs Node 18+ and git. No dependencies.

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
