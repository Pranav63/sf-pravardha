# Pravardha Advisors

An advisory website built with React, TypeScript, Vite, Motion, Lenis and Three.js. Local artwork and fonts; no backend or environment variables.

Live website: [sf-pravardha.vercel.app](https://sf-pravardha.vercel.app).

## Local development

Use Node.js 22.12 or later and npm.

```sh
npm install
npm run dev
```

Open the address printed by Vite. For a production preview:

```sh
npm run build
npm run preview
```

## Checks

```sh
npm run check
npm run build
npm run test:e2e
```

Browser tests start their own production preview. Google Chrome must be installed. For bundled Chromium, run `npx playwright install chromium`, then `CHROME_CHANNEL=chromium npm run test:e2e`.

The tests run five journeys side by side against the built site: the full desktop story shot by shot, layout from 1920px down to 320px, the phone header and menu, reduced motion, and a browser without WebGL. They also check the contact sheet, links and touch targets. Screenshots go into the ignored `test-results/` folder.

## Edit content

- `src/content.ts`: every word on the page, including services, regions, leadership and contact copy. Put a phrase between `*asterisks*` to have it light up as the visitor scrolls.
- `src/App.tsx`: the page itself, section by section, and the header.
- `src/voyage/shots.ts`: the storyboard. Each named shot sets the camera, light, sun position and where the subject sits on wide and upright screens.
- `src/styles.css`: the only stylesheet.
- `src/components/ContactSheet.tsx`: the “Let’s talk” dialog.

Enquiry links open the visitor's email application addressed to `Pravardha.Advisors@gmail.com`. The site does not send or store enquiries itself.

## How the picture works

One full-screen canvas sits behind the page. Each section names its shots in `data-shots`, and scrolling plays between them. To change what a section shows, edit the shot; to reorder the story, change the attribute.

- `src/voyage/voyage.ts`: renderer, cameras and the frame loop.
- `src/voyage/ship.ts`: the container ship, built in code.
- `src/voyage/shaders.ts`: sky, sea, chart and the engraving effect.
- `src/components/Voyage.tsx`: turns scroll position into a place in the storyboard.

Sections marked `data-cover` are opaque, so drawing stops behind them. It also stops in hidden tabs, and resolution drops on hardware that cannot keep up.

The operating system's reduced-motion setting is followed, including changes during a visit: smooth scrolling, the loupe and the sea all stop, and each section shows a still picture. If WebGL is missing or the browser reclaims it, `public/images/voyage-still.jpg` takes over and the dark sections use a plain dark ground.

The 3D code is about 150 kB compressed and loads after the page text.

[Design direction](DESIGN.md) records the concept, colours, type and asset sources.

## Vercel

Import `Pranav63/sf-pravardha` and select:

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Root directory | Repository root |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variables | None |

## Web Analytics

Vercel Web Analytics is enabled for `sf-pravardha`. The official `@vercel/analytics/react` component is mounted once in `src/main.tsx` and records page views on Vercel. View traffic in the [project Analytics dashboard](https://vercel.com/pranav63s-projects/sf-pravardha/analytics).

The setup uses the project's free allowance, with no paid add-ons or custom events. Development mode does not collect visits. The local browser tests stub Vercel's hosted script; production collection is verified after deployment. A local production preview does not provide Vercel's analytics endpoint.
