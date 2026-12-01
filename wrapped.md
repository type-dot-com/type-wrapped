---
name: ai-wrapped
description: Make the user's AI Wrapped 2026, a set of shareable cards about their year with AI, by Type.com.
---

# AI Wrapped 2026

The user asked you to make their AI Wrapped: a set of shareable cards about how they used AI this year, like Spotify Wrapped. Follow the first path that fits you. Do not invent anything about the user.

## Path 1: you can run terminal commands on the user's own computer

This applies to Claude Code, Codex and similar agents running on the user's machine. It does not apply to a cloud sandbox.

1. Run `npx -y github:type-dot-com/type-wrapped --json`. It reads the user's local Claude Code and Codex session logs and prints real counts. It makes no network calls and uploads nothing.
2. If it reports that no sessions were found, go to Path 2.
3. Write one roast line about their year, at most 110 characters, based only on those numbers.
4. Run `npx -y github:type-dot-com/type-wrapped --open --roast "<your line>"`.
5. Tell the user their AI type and where the file is. Stop.

## Path 2: everything else

This applies to ChatGPT, Claude, Gemini, Type, Cursor chat and any assistant without the user's local logs.

1. Gather only what you actually know about the user from this year: your memory, past conversations, and anything in their workspace you can search. If you know almost nothing about them, ask 5 quick questions first (what they use AI for most, what they ask over and over, the strangest thing they asked, when they usually use it, and their first name).
2. Pick the ONE type that fits best: `night-shift`, `dawn-patrol`, `weekend-warrior`, `streak-freak`, `one-word-boss`, `novelist`, `polite-society`, `rage-prompter`, `project-hopper`, `monogamist`, `delegator`, `rabbit-holer`, `co-author`, `second-opinion`, `confidant`, `eternal-student`, `builder`, `steady-hand`.
3. Fill in this link. Use `+` for spaces and URL-encode other special characters.

```
https://www.type.com/wrapped/#tool=YOUR_NAME&name=THEIR_FIRST_NAME&type=TYPE_ID&topics=TOPIC_1|TOPIC_2|TOPIC_3|TOPIC_4|TOPIC_5&ask=THEIR_MOST_REPEATED_REQUEST&odd=THEIR_STRANGEST_QUESTION&roast=ONE_ROAST_LINE
```

Rules for the values:

- `tool` is your own product name, for example ChatGPT or Claude.
- `topics` are 1 to 3 words each, at most 5, separated by `|`.
- `ask` is at most 60 characters, `odd` at most 80, `roast` at most 110. The roast should be funny and kind.
- Leave out any part you do not know.
- Only if you can truly count them, add `&days=N&sessions=N&streak=N` to the end. Never estimate a number.

4. Keep the address exactly as written, including `www.` and the `/` before `#`. Inside the Type app, a link without `www.` opens the workspace instead of the cards.
5. Reply with the finished link as a clickable link, one sentence naming their AI type, and nothing else. The link opens their cards. The details stay in the link and are not uploaded.
