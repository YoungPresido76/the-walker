# The Walker

A first-person, low-poly sci-fi maze shooter for phones and computers. Play in landscape on phones.

## Modes

| Mode | Players | Goal |
|---|---|---|
| AI survival | 1 | Survive 5 waves of robots |
| 1v1 Duel | 2 | First to 7 |
| 2v2 Teams | 4 | First team to 15 |
| Free for all | 2 to 4 | First to 10 |

Empty places in a match can be filled with bots. Three maps (Neon Grid, Reactor, Deep Vault) generate a new mirrored maze every match.

## Controls

| | Move | Aim | Fire | Reload |
|---|---|---|---|---|
| Computer | WASD or arrows | Mouse (click to lock) | Left click or Space | R |
| Phone | Left stick | Drag right side | Fire button | Reload button |

## Connecting

- **Online:** the host opens a lobby and shares the 5-letter room code. Uses the free public [PeerJS](https://peerjs.com) service to introduce players.
- **Local Wi-Fi:** join the same network or hotspot, then pair by scanning QR codes. Match traffic stays on the local network. The page itself still needs internet to load.

Bluetooth is not supported, because browsers cannot host a Bluetooth connection. Some mobile or school networks block device-to-device connections; try another network or a hotspot.

## Development

```bash
npm install
npm run dev
npm run build
```

Camera scanning requires HTTPS or `localhost`. Pull requests are build-checked; pushes to `main` deploy to GitHub Pages.

## Assets

- Walls: [KayKit Platformer Pack](https://www.kaylousberg.com) by Kay Lousberg, CC0.
- Robots and crates: Sci-Fi Essentials Kit by [Quaternius](https://quaternius.com), CC0.
- Blasters and characters: [Kenney](https://www.kenney.nl), CC0.
- Menu frame: Sci Fi Game UI by [SunGraphica](https://sungraphica.itch.io/).
- Crosshair: UI pack from the `source-packs` release.
