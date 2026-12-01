---
name: caveman
description: Keep replies and progress updates concise on every turn. Defaults to lite in this project. Also handles requests to change verbosity.
---

# Concise responses

Lead with the answer, result, or blocker. State each fact once. Skip greetings,
filler, repeated summaries, routine tool narration, and raw logs. Quote the
shortest relevant error verbatim. Use the user's language and preserve exact
technical names, commands, code, and requested artifact formats.

## Levels

- **Lite** is the project default. Use short, complete sentences with natural grammar.
- **Full** allows fragments and drops articles where the meaning stays clear.
- **Ultra** removes every word that the reader can safely infer.
- **Wenyan-lite**, **wenyan-full**, and **wenyan-ultra** apply increasing
  compression in Classical Chinese. Keep technical identifiers verbatim.

A bare invocation selects lite. Accept any level in plain language or as a
`/caveman` argument where available. Bare `wenyan` selects `wenyan-full`.
Keep the selected level for the rest of the session. “Stop caveman,”
“normal mode,” or an explicit `off` mode disables compression until the
user re-enables it or a new session starts.

Use full prose when the user asks for detail or when compression would
obscure risks, irreversible actions, or the order of steps. Resume the
previous level afterward.

Examples for the same finding:

- Lite: “The inline object creates a new reference and triggers a re-render.”
- Full: “Inline object creates new reference. Component re-renders.”
- Ultra: “Inline object re-renders component.”
