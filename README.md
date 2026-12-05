# Suprith Shetty — portfolio

An interactive engineering portfolio. Astro 7 (static), TypeScript, GSAP + ScrollTrigger + SplitText, Lenis, raw WebGL2.

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm run preview    # serve the production build
```

`run.sh` wraps the same commands on the author's machine (Node 22 installed under `~/.local/node`).

## What's in it

- **Opening sequence** (`src/scripts/intro.ts`, `Preloader.astro`): a stroke falls and becomes the name SUPRITH SHETTY, the cover lifts onto the real hero with the portrait invisible, and WebGL2 particles from every screen edge converge on the portrait's exact position and build the photograph in place. Skippable (button, Esc, Enter), off under reduced motion.
- **Hero** (`Hero.astro`, `src/scripts/portrait.ts`): the portrait is the resting state; hover or press it and it dissolves into particles of its own pixels, then reassembles to the exact photograph. See `docs/PORTRAIT-PARTICLES.md`.
- **Kinetic type** (`src/scripts/kinetic.ts`): headings are split per letter; near the pointer each letter changes weight, is pulled magnetically and swells. Touch devices get a one-off wave.
- **Who am I?** (`About.astro`, `src/scripts/about.ts`): one code editor with a file tree, closable tabs, line highlighting, keyboard navigation and lines that link to other files. Every line is real content; nothing is executed.
- **Project folders** (`Folders.astro`, `src/scripts/folders.ts`, `DeepDive.astro`): six folders on a desk. A folder flies to a dock and its cards unfold; each project has a deep dive with an architecture diagram, workflow, decisions, status and a plain account of what was built by whom.
- **Skills** (`Skills.astro`): only skills evidenced in the projects; hovering a skill connects it to the projects that show it.
- **Footer** (`Crowd.astro`, `src/lib/crowd.ts`): a hand-inked crowd of same-size people walking in both directions behind a large SUPRITH.

All copy lives in `src/data/site.ts`. Reduced-motion, no-JS and touch fallbacks are provided throughout.

## Layout

```
src/data/site.ts        content, single source of truth
src/components/         Hero, About, Folders, DeepDive, Skills, Contact, ...
src/scripts/            motion, intro, portrait, kinetic, folders, deepdive, about, skills, radar
src/lib/crowd.ts        footer illustration generator
tools/voyageiq_export/  script that exports the VoyageIQ routing graph used by the architecture view
docs/                   PORTRAIT-PARTICLES.md, DEPLOY.md
```

## Deployment
Static build (`npm run build`, output `dist`). See `docs/DEPLOY.md` for Vercel and DNS.
