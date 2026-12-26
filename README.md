# Cold Signal

Start the story in a browser with WebGL 2. On phones and tablets, install the app first: the menu shows how. Tap the chapter name to select a chapter. Each chapter keeps its own checkpoint on this device. After extraction, continue to the next chapter or return to the title. You can replay any of the eight chapters.

## [01 / Kestrel Pass](https://cold-signal-826d7.firebaseapp.com/?mission=1)

Find Mara's recorder on the near bank. Cross the bridge or take the ice below. Twenty-two guards cover the forest and communications station. Use either marker 2 to disable the cameras. Cut power at Security or disconnect the truck relay by the east fence. Copy the flight plan inside Operations, sabotage the radar and extract at the green flares.

## [02 / Blackwing](https://cold-signal-826d7.firebaseapp.com/?mission=2)

Leave the supply truck and intercept the dispatch in the container yard. Twenty-six guards patrol the yard and airfield. Pass through either gap in the west fence. Cut runway power at the west tower. Use the aircraft doors or rear exit to enter Hangar 02. Copy the flight codes and cross the runway. Follow the blue ramp into the bunker. Wiping the server gives you 90 seconds to escape to the northwest flares. Retrying the last checkpoint restores the escape window.

## [03 / Silent Harbour](https://cold-signal-826d7.firebaseapp.com/?mission=3)

Climb the slip beneath the docks in heavy rain. Cut the power at Customs and board the Corvane by the gangway or the bow ladder. Copy the manifest, flash the lighthouse and escape along the coast road.

## [04 / The Informant](https://cold-signal-826d7.firebaseapp.com/?mission=4)

Leave the safe house in Orsa. Cut the telephone exchange and search the town hall for the arrest log. Free the clockmaker at the mill and meet the helicopter in the meadow.

## [05 / Iron Valley](https://cold-signal-826d7.firebaseapp.com/?mission=5)

Leave the helicopter wreck with a V9 pistol. Reach the survey radio to pick up a rifle. Take the west ravine or the east ledge past the checkpoint. Stop the generator, inspect the cargo and open the ventilation shaft at the mine.

## [06 / Underground](https://cold-signal-826d7.firebaseapp.com/?mission=6)

Follow the intake duct into the cavern and tap the intercom. Cut camera power in the west tunnel. Copy the forged order in the recording lab and trace the master reel to the freight platform.

## [07 / Dead Freight](https://cold-signal-826d7.firebaseapp.com/?mission=7)

Board the moving train at the rear ramp. Follow the numbers on the cars and use the side walkways to bypass cargo. Taking the master tape starts a 75-second countdown. Cut off the escort and reach the locomotive.

## [08 / Last Transmission](https://cold-signal-826d7.firebaseapp.com/?mission=8)

Enter the fortress through either gate in the blizzard. Silence the jammer, collect the key and start the broadcast. Stay in the gold circle for 18 seconds. You can move, shoot and take cover. Leaving the circle pauses the broadcast. Escape through the northwest tunnel.

## Weapons and enemies

Kestrel starts with the suppressed SR4 rifle and a quiet V9 pistol. The SR4 starts with 12 rounds loaded and 60 in reserve. The recorder unlocks the K9 automatic. Blackwing starts with the V9 and K9. The dispatch unlocks the M12 shotgun. Each shell fires seven pellets. Each weapon has its own magazine and reserve. The swap button shows the next weapon.

The map marks patrols in red, scouts in yellow and armoured guards in purple. Scouts see and hear farther. Armoured guards advance under fire and shoot in pairs. Only medkits restore health. Each medkit restores 60. In chapter 1, use them manually. From chapter 2, a medkit applies itself when health drops to 40 or less.

In chapter 1, reload every weapon manually. From chapter 2, the V9 and K9 reload when the magazine is empty. Always reload the SR4 and M12 manually.

Green diamonds mark equipment on the ground and on fallen guards. Near an item, its name replaces the diamond. Move within 2.4 metres and tap **Collect** or press **E**. A new weapon replaces the one in your hands. You keep your other weapons. If you already have the weapon, you get a spare magazine. An ammo box gives you ammunition for the weapon in your hands.

| Guard | Weapon and ammunition | Other equipment |
| --- | --- | --- |
| Patrol | K9 with 30 rounds | None |
| Patrol | V9 with 10 rounds | One medkit |
| Scout | SR4 with 12 rounds | None |
| Armoured guard | M12 with 6 shells | One grenade |

## Install and play

Open the game online and wait for "Offline ready". On iPhone, use Safari's Share menu and choose Add to Home Screen. On Android, choose Install app or Add to Home screen in the browser menu. The game saves a checkpoint on this device after each of the first four objectives. Keep the same browser or installed app to continue.

Tap the minimap to pause and see patrols, camera coverage and objectives. Green crosses mark supply rooms. Hold the action button at the marked door, then again at the case inside. Each case adds a missing weapon if one remains, one spare magazine per weapon, a medkit and a grenade. Walls block the blast. Fences let bullets through.

On a phone, turn the screen sideways. Move with the left stick and drag to look. Tap the sight to zoom. Hold the bullet button to fire and drag it to adjust aim. Tap the ammo count to reload. Tap the lying figure to crawl with less recoil. Hold the action button near each objective. After you collect supplies, use the bottom buttons to switch weapons, heal or throw a grenade.

On a computer, move with WASD and aim with the mouse. Left click fires. Right click or Q toggles the scope. Press C to crouch, Z to go prone and M to open the map. Press R to reload, F to switch weapons, H to heal and G to throw a grenade. Hold E to interact. Escape pauses the game.

## Run locally

Use Node.js 24 or later. Run `npm ci`, `npm test` and `npm run build`. Serve the output with `python3 -m http.server 8080 --directory dist` and open `http://localhost:8080/`. The service worker caches a complete build. The game checks for updates when it opens, returns to the foreground, reconnects or stays open for a minute. Select "Check for updates" on the main menu to check manually. The game reloads at the main menu after an update, so you can finish a mission first.

GitHub Actions publishes the contents of `dist` to GitHub Pages on pushes to main. The build bundles Three.js and the Latin subset of Anton. Their licenses ship with the game.

## Preview and release

Install the [Firebase CLI](https://firebase.google.com/docs/cli) and sign in with an account that can deploy the game. This command tests and builds the game, then puts it on the preview address:

```sh
npm run preview
```

The output shows the address and the version. Players keep their current version, and the Firestore rules do not change. The address stays the same for 30 days after the last preview. After that, the command makes a new address.

The preview address has no sign-in, so a test cannot change the saves or scores of a player. It keeps its own saves on the device. On phones and tablets, chapters also run in the browser. Test sign-in with the local emulators, as shown in the next section.

After the owner approves the preview, send the same build to the players. Replace `VERSION` with the approved version from the output:

```sh
firebase hosting:clone cold-signal-826d7@VERSION cold-signal-826d7:live
```

This command does not deploy `firestore.rules`. If the rules changed, deploy them first with `firebase deploy --only firestore:rules --project cold-signal-826d7`.

## Family scores

The game works without an account. At its Firebase address, players can sign in with Google to keep saves and best results on every device. `src/progress.js` stores them on the device first. `src/family.js` exchanges them with Firestore, and `src/cloud.js` contains all Firebase code. Other addresses hide the button. The old address, https://randomcodespace.github.io/cold-signal/, sends players and their saves to the Firebase address. Without a network, it still starts the game. On phones and tablets, the Firebase address runs chapters only in the installed app.

Only accounts with a document `family/{email in lower case}` in Firestore can use the family scores. The owner has the field `role: "owner"` there. Add the owner in the Firebase console. Any other Google account can sign in and keep its saves. To see the scores, a player asks to join, and the owner approves the request on the scores page. `firestore.rules` controls all access. Test the rules with the local emulators:

```sh
firebase emulators:exec --project demo-cold-signal --only firestore "node --test test/rules.test.js"
```

`node build.js --local` makes a build that uses the local emulators.

## Rebuild the models

The game loads the exported models in `assets`. Run these Blender commands at the repository root. The exports use Blender 4.5.

```sh
for model in patrol field nature grove props loadout rifle hands clockmaker vehicles; do
  blender -b --factory-startup -t 2 --python-exit-code 1 -P "tools/$model.py" || break
done
```

`tools/patrol.py` writes `assets/guard.glb`. `tools/weapon_mesh.py` holds the shared tools for the weapons. `tools/hands.py` writes `assets/hands.glb`, the gloved hands and sleeves for all weapons. It bends the rest hand in `tools/hand.json` into the grips at the top of the file, puts the cloth on it and bakes the details into one texture atlas. The rest hand comes from the [Human Base Meshes](https://www.blender.org/download/demo-files/) of Blender Studio (CC0). If you change a grip, run `hands`, `loadout` and `rifle` again, because the hands also shade the weapons. `tools/vehicles.py` writes the hauler, watchtower, hangar and interceptor models. The files in `tools/sculta` are no longer the source for these models.

## Rebuild the effects

The game includes the fire and smoke atlases in `assets/tex`. A normal build needs no graphics tools.
To render the atlases again, use Blender 4.5, Apple Clang, Metal and `cwebp` on a Mac.
The script uses Metal to trace light through the gas on the GPU because Blender has no graphics context in background mode.
The renderer runs only on macOS. The exported WebP files work on all supported devices.

```sh
blender -b --factory-startup -t 2 --python-exit-code 1 -P tools/effects.py
```
