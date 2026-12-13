# compass-pharmacy · FOLDLINE

A Compass Digital concept landing page for a fictional Colombo pharmacy, told as a folded patient leaflet in 3D.

Live: https://compass-pharmacy.vercel.app/

## Run locally
Any static server from the repo root, for example:

```
npx serve .
```

## Tests
```
npm test
```

## Rebuilding the 3D scene
`src/scene.js` (three.js) is bundled into `assets/js/scene.bundle.js`. After changing anything in `src/`, rebuild:

```
npm i --no-save three@0.187.0 esbuild@0.25
npx esbuild src/scene.js --bundle --format=esm --minify --outfile=assets/js/scene.bundle.js
```

The page has no other build step. Vercel serves the repo root as is.

## Without WebGL
If WebGL is missing, reduced motion is on, or the scene fails to load, the page switches to a 2D version: the six panels stack with their photos and a CSS still of the folded leaflet.

See DESIGN.md, CREDITS.md and PROJECT-HANDOVER.md.
