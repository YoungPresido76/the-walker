# The Walker

A low-poly sci-fi 1v1 maze shooter. The maze is mirrored for fairness and changes every match. Two devices, same Wi-Fi or hotspot, no game server. First to 10 eliminations wins.

## AI mode

Choose **AI mode** to play alone: clear 5 waves of robots that hunt you through the maze. Health refills between waves. Play in landscape on phones.

## Play with a friend

1. Put both devices on the same Wi-Fi or phone hotspot and open the game on each.
2. One player taps **Host** and shows the QR code.
3. The other taps **Join**, scans it, and shows the reply code.
4. The host taps **Next: scan their reply** and scans it.

Without a camera, copy each code and paste it on the other device.

| | Move | Aim | Fire |
|---|---|---|---|
| Computer | WASD or arrows | Mouse (click to lock) | Left click or Space |
| Phone | Left stick | Drag right side | Fire button |

## Assets

- Walls: [KayKit Platformer Pack](https://www.kaylousberg.com) by Kay Lousberg, CC0.
- Button frame: Sci Fi Game UI by [SunGraphica](https://sungraphica.itch.io/).
- Menu background and crosshair: UI packs from the `source-packs` release.

- Robots: Sci-Fi Essentials Kit by [Quaternius](https://quaternius.com), CC0.
- Blaster and characters: [Kenney](https://www.kenney.nl), CC0.

## Limits

- The page needs internet to load. Match traffic then stays on the local network.
- Bluetooth is not supported: browsers cannot host a Bluetooth connection.
- Some public or school networks block device-to-device traffic. Use a hotspot there.

## Development

```bash
npm install
npm run dev
npm run build
```

Camera scanning requires HTTPS or `localhost`. Pull requests are build-checked; pushes to `main` deploy to GitHub Pages.
