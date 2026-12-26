# Heartbeat the Game

**Play it: https://xmrleen.github.io/heartbeat-the-game/** (current Chrome or Edge on a PC, mouse and keyboard)\
Clips and pictures: https://xmrleen.github.io/website/heartbeat/

![Harbour Night](docs/harbour.webp)

Browser first-person shooter with a bodycam look. Four maps (Plant, Souk, Harbour Night, Village 1944), seven modes, bots, LAN games, body damage, stress, grenades, a buying phase in the round modes. Still to come: a shotgun, weapons of the period for the village, polish.

## Play with friends
Play with friends, Open online game, then Invite friends for the link. The browser of the person who opens the game runs it for everybody, so no server is needed and nobody else's PC has to be on; the game ends when that person leaves. The public PeerJS service introduces the players, after that they are connected directly and can see each other's internet address. A few very strict networks (some mobile, school or company networks) do not allow this.

## Start on your own PC
Double-click `start.bat`. It installs what is missing, starts a local server and opens http://localhost:8137. Close the black window to stop. After the first start it runs without internet. Use a current Chrome or Edge.

After changing code: `npx vite build`, or `npm run dev` for live reloading (without LAN games).

## Game in the local network
1. On the PC that hosts: Play with friends, choose the rules, Open in local network. Windows may ask for permission once; allow private networks.
2. Everybody else opens the address shown there (`http://<address of the host>:8140`) and enters the four-letter code.

Until a LAN game is opened, the server only answers this computer. Everybody uses their own graphics settings. Browsers allow WebGPU only on `localhost`, so guests automatically get WebGL2.

## Controls
WASD move, Shift sprint, Alt walk slowly, Space jump, C crouch, X prone, Q/E lean, left mouse fire, right mouse aim, R swap magazine, hold R check the magazine, T top up with loose rounds, B fire mode, 1/2/3 or wheel weapons, 4/5/6 choose frag, flash or smoke, G hold to cook and release to throw, H bandage and then med kit, V heat view in the sniper scope, F door/pick up a weapon/plant/defuse/free, Tab scoreboard, Esc menu

There is no ammunition counter on purpose: check the magazine.

## Rules worth knowing
- Head: always fatal. Chest: sniper 1 hit, rifle and Eagle 2, Micro 9 and pistol 3. An arm in front of the chest does not protect it. The same for people and bots.
- Standing still or crouching is precise, running and jumping is not. The crosshair shows the spread and sits where the gun points.
- The dead drop their weapon with the ammunition that is left in it. F swaps it for your own; from the same model you take the magazines.
- One med kit per life: 5 seconds, +50 health, clears dressed wounds. Bandage first; a hit interrupts it.
- Bomb and Hostage Rescue start every round with 15 seconds of buying (keys 1 to 7, Enter = ready). Start $3000, win $3250, loss $2200, kill, plant, defuse or freeing a hostage $300. Survivors keep their equipment, after four rounds the sides change and everybody starts again.
- A planted bomb has to be defused even when all attackers are dead. In Hostage Rescue dead defenders do not end the round: the hostages must reach EXIT.

## Layout
- `shared/` the whole simulation without any graphics: movement, ballistics, body, weapons, doors, bots, modes, maps. The browser runs it offline, `server/` runs it for LAN games.
- `src/` rendering, sound, input, interface. `src/session.js` holds the offline match and the LAN client.
- `src/net/` online games: the host's browser runs `shared/room.js` in a worker
- `server/` local web server, LAN rooms
- `shared/maps/` one file per map, built from `shared/mapkit.js`; `test/maps.test.mjs` checks that everything can be reached
- `tools/` asset pipeline and light baker (`node tools/bake_probes.mjs <map>` after changing a map's walls or lamps)
- `test/` `npm test` runs all simulation and server tests. With Chrome: `node test/shot.mjs <name> "auto=tdm&preset=high"` screenshot, `node test/view.mjs akm` all poses of a weapon, `node test/two.mjs` two browsers in one LAN game, `node test/aim.mjs` do shots land on the crosshair, `node test/hits.mjs` hits needed per weapon.

`?preset=low|medium|high|ultra`, `?map=yard|souk|harbour|village` and `?gl=1` (WebGL2) in the address override the settings. `HEARTBEAT_DIST=<folder>` serves another build.

`node test/record.mjs <scene> <folder>` records the clips for the website. `node test/online.mjs [address]` lets two browsers meet over the internet. The published version comes without the 4K textures; `node tools/fetch-assets.mjs` downloads the originals. `node tools/publish.mjs` prepares the public copy.

## Licence
Code: AGPL-3.0-only, see [LICENSE](LICENSE). It is meant for playing and learning. Please don't sell it. Models, textures and sounds have their own free licences, see [CREDITS.md](CREDITS.md).
