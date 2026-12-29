# Green Kerala – Visual Upgrade

This update adds material-specific procedural surface detail and moves the existing water wave deformation from a per-frame CPU vertex loop into the GPU vertex shader.

## Included
- Three-scale, world-space procedural variation (broad, medium, fine) for land and scene materials.
- Procedural micro-normal response, with distance fade to reduce far-distance shimmer.
- Material-specific roughness plus spatially varying worn/damp patches.
- Separate ON/OFF switches for procedural noise, micro-normal detail and roughness variation (🎨 Visual).
- Live CPU-side per-frame profiler, sorted slowest to fastest (📊 Perf).
- Water wave formula preserved while vertex deformation is performed in the GPU shader instead of rewriting all 6,561 vertices on the CPU every frame.

## Run locally
Requires Node.js 18 or newer.

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Notes and limits
- Three.js is loaded from jsDelivr using the import map in `public/index.html`; an internet connection is needed to load the 3D engine.
- The profiler reports CPU-side JavaScript time for each measured section. It does not report GPU shader execution time, so it is not a complete GPU benchmark.
- The scene's current procedural placeholder geometry, object positions, collision rules, player movement, networking and UI behavior are retained. Ready-made GLB replacements have not been installed because no specific asset/style/license option was selected from the preview shortlist.
- This is a visual/performance update to the supplied prototype, not a complete implementation of all previously discussed open-world features.
