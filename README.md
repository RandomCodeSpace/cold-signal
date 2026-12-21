# Cold Signal

Start the story in a browser with WebGL 2. Tap the chapter name to select a chapter. Each chapter keeps its own checkpoint on this device. Completing Kestrel Pass opens Blackwing.

## [01 / Kestrel Pass](https://randomcodespace.github.io/cold-signal/?mission=1)

Find Mara's recorder on the near bank. Cross the bridge or take the ice below. Twenty-two guards cover the forest and communications station. Use either marker 2 to disable the cameras. Cut power at Security or disconnect the truck relay by the east fence. Copy the flight plan inside Operations, sabotage the radar and extract at the green flares.

## [02 / Blackwing](https://randomcodespace.github.io/cold-signal/?mission=2)

Leave the supply truck and intercept the dispatch in the container yard. Twenty-six guards patrol the yard and airfield. Pass through either gap in the west fence. Cut runway power at the west tower. Use the aircraft doors or rear exit to enter Hangar 02. Copy the flight codes and cross the runway. Follow the blue ramp into the bunker. Wiping the server gives you 90 seconds to escape to the northwest flares. Retrying the last checkpoint restores the escape window.

## Weapons and enemies

Kestrel starts with the suppressed SR4 rifle and a quiet V9 pistol. The recorder unlocks the K9 automatic. Blackwing starts with the V9 and K9. The dispatch unlocks the M12 shotgun. Each shell fires seven pellets. Each weapon has its own magazine and reserve. The swap button shows the next weapon.

The map marks patrols in red, scouts in yellow and armoured guards in purple. Scouts see and hear farther. Armoured guards advance under fire and shoot in pairs. Break contact to recover up to 60 health. Use a medkit to recover another 60.

## Install and play

Open the game online and wait for "Offline ready". On iPhone, use Safari's Share menu and choose Add to Home Screen. On Android, choose Install app or Add to Home screen in the browser menu. The game saves a checkpoint on this device after each of the first four objectives. Keep the same browser or installed app to continue.

Tap the minimap to pause and see patrols, camera coverage and objectives. Green crosses mark supply rooms. Hold the action button at the marked door, then again at the case inside. Each case adds a missing weapon if one remains, one spare magazine per weapon, a medkit and a grenade. Walls block the blast. Fences let bullets through.

On a phone, turn the screen sideways. Move with the left stick and drag to look. Tap the sight to zoom. Hold the bullet button to fire and drag it to adjust aim. Tap the ammo count to reload. Tap the lying figure to crawl with less recoil. Hold the action button near each objective. After you collect supplies, use the bottom buttons to switch weapons, heal or throw a grenade.

On a computer, move with WASD and aim with the mouse. Left click fires. Right click or Q toggles the scope. Press C to crouch, Z to go prone and M to open the map. Press R to reload, F to switch weapons, H to heal and G to throw a grenade. Hold E to interact. Escape pauses the game.

## Run locally

Use Node.js 24 or later. Run `npm ci`, `npm test` and `npm run build`. Serve the output with `python3 -m http.server 8080 --directory dist` and open `http://localhost:8080/`. The service worker caches a complete build. The game checks for updates when it opens, returns to the foreground, reconnects or stays open for a minute. Select "Check for updates" on the main menu to check manually. The game reloads at the main menu after an update, so you can finish a mission first.

GitHub Actions publishes the contents of `dist` to GitHub Pages on pushes to main. The build bundles Three.js and the Latin subset of Anton. Their licenses ship with the game.

## Rebuild the models

The game loads the exported models in `assets`. To rebuild the guards, field equipment and weapons with Blender 4.5, run the following commands at the repository root.

```sh
for model in patrol field loadout rifle; do
  blender -b --factory-startup -t 2 --python-exit-code 1 -P "tools/$model.py" || break
done
```

`tools/patrol.py` writes `assets/guard.glb`. The older `tools/sculta/guard.sculta` is no longer the source for that file. The hangar, watchtower, interceptor and Kestrel truck still use Sculta. Export their full scenes in metres, for example `sculta eval --strict --scene --out assets/hangar.glb < tools/sculta/hangar.sculta`.
