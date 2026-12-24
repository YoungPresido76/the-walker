# The Walker

A low-poly sci-fi 1v1 shooter. Two devices, same Wi-Fi or hotspot, no game server. First to 10 eliminations wins.

## Play

1. Put both devices on the same Wi-Fi or phone hotspot and open the game on each.
2. One player taps **Host** and shows the QR code.
3. The other taps **Join**, scans it, and shows the reply code.
4. The host taps **Next: scan their reply** and scans it.

Without a camera, copy each code and paste it on the other device.

| | Move | Aim | Fire |
|---|---|---|---|
| Computer | WASD or arrows | Mouse (click to lock) | Left click or Space |
| Phone | Left stick | Drag right side | Fire button |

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
