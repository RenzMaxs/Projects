# Dodge Challenger SRT Demon 170

Open **Demon-170.html** directly in a WebGL 2 browser. The game has no network dependency. To serve the modular source, run `python3 -m http.server 8080` from the project folder and open `http://localhost:8080`. A phone on the same trusted network can use the computer's LAN address in place of localhost.

Hold W or ↑ for throttle, S or ↓ to brake, and A/D or ←/→ to steer. On touchscreens hold Gas or Brake alongside a steering button. M toggles sound, Esc pauses and R restarts. Sound starts after a gesture. To repeat the launch, restart and hold throttle in the center lane. The quarter mile ends before the first bend. Ease off as you approach traffic.

## Simulation
The 240 Hz simulation uses the supplied 1,025 hp and 945 lb-ft E85 peaks, with an estimated torque curve, 89.7% power transfer, 1,920 kg effective mass, 0.37 m tire radius, 3.09 final drive and eight approximate automatic ratios. It assumes prepared-surface grip for the launch. The initial thrust limit is 19.6 m/s², upshifts take 70 ms, and the speed cap is 96 m/s (215 mph). The automatic coasting shift schedule, drag, braking, lateral dynamics and curve assistance are approximations. Shoulder resistance and impacts are gameplay penalties. The clock starts at first throttle without rollout. Distance measures forward progress on the highway axis. The HUD stores each first split until restart.

The orange body, traffic and landscape are procedural models. Engine and blower tones use Web Audio synthesis. This is an independent simulation with no recorded engine samples or factory CAD.

## Development
Run `node test.mjs` for the launch and handling regressions. Run `node bundle.mjs` after editing the source to rebuild the offline file. The bundled browser libraries are Three.js r180 and GSAP 3.13.0. See vendor/three-license.txt and the GSAP file header for licensing.
