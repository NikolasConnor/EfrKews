# EfrKews Moto

A mobile-friendly 3D enduro free-ride PWA featuring a stylized red/white #28 dirt bike and a forest trail.

## Run locally

Serve this folder over HTTP (ES modules and service workers require a web origin):

```bash
python -m http.server 8000
```

Open http://localhost:8000. Three.js is loaded from jsDelivr, so the first launch requires internet access.

## Controls

- W / ↑: throttle
- S / ↓: brake
- A / ← and D / →: steer
- Touch controls on mobile
- Add to Home Screen / Install for app-like launch

## Deploy

Enable GitHub Pages in repository Settings → Pages → Deploy from a branch, then select `gh-pages` and `/ (root)`. The Actions workflow publishes the static site to that branch automatically. The site will be available at https://nikolasconnor.github.io/EfrKews/.

On desktop use W / ↑ for throttle, S / ↓ for brake and A / ← / D / → to steer. On phones use the on-screen controls in landscape orientation. Tap the sound icon to enable the synthesized engine loop.\n\nThis is the first playable prototype. The bike is a hand-built 3D approximation; the supplied motorcycle photo can be used later to refine its exact decals and geometry.