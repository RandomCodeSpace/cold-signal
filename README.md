# Cold Signal

Choose either mission on the title screen in a browser with WebGL 2. Each mission has its own checkpoint.

## [01 / Kestrel Pass](https://randomcodespace.github.io/cold-signal/)

Sixteen guards patrol the communications station. Either of the two map markers numbered 1 will disable the cameras. Cut power at Security or enter through the east fence gap and disconnect the relay on the back of the truck. Copy the intel inside Operations, sabotage the radar and extract at the green flares.

## [02 / Blackwing](https://randomcodespace.github.io/cold-signal/?mission=2)

Twenty guards patrol the airbase. Cut runway power at the west watchtower. Enter Hangar 02 through the aircraft doors or the rear service exit. Copy the flight codes and cross the runway. The blue ramp leads to the underground command bunker. Wiping the server starts a 90-second countdown. Reach the northwest flares and hold the action button before lockdown. Retrying the last checkpoint restores the full escape window.

## Install and play

Open the game online and wait for "Offline ready". On iPhone, use Safari's Share menu and choose Add to Home Screen. On Android, choose Install app or Add to Home screen in the browser menu. The game saves a checkpoint on this device after each of the first three objectives. Keep the same browser or installed app to continue.

Tap the minimap to pause and see patrols, camera coverage and objectives. Green crosses mark supply rooms. Hold the action button at the marked door, then again at the case inside. The first case equips the K9 automatic. Each case gives you ammunition, a medkit and a grenade. Walls block the blast. Fences let bullets through.

On a phone, turn the screen sideways. Move with the left stick and drag to look. Tap the sight to zoom. Hold the bullet button to fire and drag it to adjust aim. Tap the ammo count to reload. Tap the lying figure to crawl with less recoil. Hold the action button near each objective. After you collect supplies, use the bottom buttons to switch weapons, heal or throw a grenade.

On a computer, move with WASD and aim with the mouse. Left click fires. Right click or Q toggles the scope. Press C to crouch, Z to go prone and M to open the map. Press R to reload, F to switch weapons, H to heal and G to throw a grenade. Hold E to interact. Escape pauses the game.

## Run locally

Use Node.js 24 or later. Run `npm ci`, `npm test` and `npm run build`. Serve the output with `python3 -m http.server 8080 --directory dist` and open `http://localhost:8080/`. The service worker caches a complete build. The game checks for updates when it opens, returns to the foreground, reconnects or stays open for a minute. Select "Check for updates" on the main menu to check manually. The game reloads at the main menu after an update, so you can finish a mission first.

GitHub Actions publishes the contents of `dist` to GitHub Pages on pushes to main. The build bundles Three.js and the Latin subset of Anton. Their licenses ship with the game.

The Sculta sources in `tools/sculta` use metres. The game loads the exported models in `assets`. To regenerate a model, export its full scene, for example `sculta eval --strict --scene --out assets/hangar.glb < tools/sculta/hangar.sculta`.
