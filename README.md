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

Enable GitHub Pages for the `main` branch, root folder. The site will be available at https://nikolasconnor.github.io/EfrKews/.

This is the first playable prototype. The bike is a hand-built 3D approximation; the supplied motorcycle photo can be used later to refine its exact decals and geometry.