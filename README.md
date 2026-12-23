# Atlas HUD

Skins for Claude Code's desktop app that show the work instead of just decorating it.

- **The background is a place, lit by the job.** Career Atlas has mountains under an aurora, Ultraviolet a ringed planet, Sunrise a sea of clouds. It stays still and dark enough to read over, and gets brighter as the job gets closer to done. For a few seconds in a big moment a small map of the job shows on top: files read light up stars, passing tests fill in the rest, and a failing test blows it up.
- **One row above the message box** says what Claude is doing in plain words, which other project needs you, and how much of your plan is left.
- **A hand-drawn icon beside each step**, so you can skim a long answer by its left edge.
- **A launch when you ship.** It plays behind the chat for about eight seconds, only after a push to `main` or a deploy went through.

There is no panel, no popup and nothing to click.

## Skins

| Skin | Shipping | A bug |
| --- | --- | --- |
| Career Atlas | a rocket launch | a planet blows up |
| Ultraviolet | a slingshot around a black hole | a star goes |
| Sunrise | a climb into the dawn | a strike on the horizon |

| Type | To |
| --- | --- |
| `/skin` | go to the next skin |
| `/skin atlas`, `violet`, `sunrise` | pick one |
| `/skin off` | go back to plain Claude; the row and icons stay |
| `/skin launch`, `/skin bug` | play the animation without shipping or breaking anything |
| `/skin 30`, `/skin 60` | play the Career Atlas launch at 30 or 60 frames a second |

The pick is saved, and every open session on the computer follows within 15 seconds.

## What it counts

- **Shipping** is a push that lands on `main`, `master` or `production`, a production deploy, or a merged pull request. A rejected push, a push with nothing new, and a deploy left running in the background do not count.
- **Broken** is a failing test or build. A command that was declined, timed out or could not be found is not a failure.
- **"Done"** says "not tested" when files changed and no test passed after them.

## Limits

- The launches need the desktop app and a graphics chip that can keep up. Otherwise, or with Reduce Motion on, a simpler drawing shows.
- Projects on another computer or in the cloud do not show in the row. Only sessions on the same computer do.

## Working on it

```bash
claude plugin validate .
```

```bash
claude plugin test .
```

`hooks/register.tsx` says which part answers which event, `flow.ts` holds what happens, `work.ts` turns commands into plain words, `scene.ts` draws the background and `row.tsx` the row. The three places are drawn by `node art/stills.mjs` into `hooks/stills.ts`. The launches are written in `art/*.glsl`; `node art/build.mjs` turns them into `hooks/shaders/`, and `node art/preview.mjs > preview.html` plays them in a browser.
