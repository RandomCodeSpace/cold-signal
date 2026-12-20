# Cold Signal

[Play Kestrel Pass](https://randomcodespace.github.io/cold-signal/) in a browser with WebGL 2.

Cut camera power at Security, copy the intel inside Operations, sabotage the radar and extract at the green flares. The front gate gives a clear view of the courtyard. The gap in the west fence offers cover on the approach. Crouch to move quietly. Fences let bullets through.

## Install and play

Open the game online and wait for "Offline ready". On iPhone, use Safari's Share menu and choose Add to Home Screen. On Android, choose Install app or Add to Home screen in the browser menu. The game saves a checkpoint on this device after each of the first three objectives. Keep the same browser or installed app to continue.

Tap the minimap to pause and see the 16 patrols, camera coverage and objectives. Green crosses mark four supply rooms. Hold the action button at the marked door, then again at the case inside. The first case equips the K9 automatic. Each case gives you ammunition, a medkit and a grenade. Walls block the blast.

On a phone, turn the screen sideways. Move with the left stick and drag to look. Tap the sight to zoom. Hold the bullet button to fire and drag it to adjust aim. Tap the ammo count to reload. Tap the lying figure to crawl with less recoil. Hold the action button near each objective. After you collect supplies, use the bottom buttons to switch weapons, heal or throw a grenade.

On a computer, move with WASD and aim with the mouse. Left click fires. Right click or Q toggles the scope. Press C to crouch, Z to go prone and M to open the map. Press R to reload, F to switch weapons, H to heal and G to throw a grenade. Hold E to interact. Escape pauses the game.

## Run locally

Use Node.js 24 or later. Run `npm ci`, `npm test` and `npm run build`. Serve the output with `python3 -m http.server 8080 --directory dist` and open `http://localhost:8080/`. The service worker caches a complete build. Close all game tabs to activate a pending update.

GitHub Actions publishes the contents of `dist` to GitHub Pages on pushes to main. The build bundles Three.js and the Latin subset of Anton. Their licenses ship with the game.
