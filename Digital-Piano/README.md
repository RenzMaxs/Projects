# Digital Piano

## Start playing

Run `python3 server.py` from this folder and open [the piano](http://127.0.0.1:8765/). You only need Python 3 and a recent browser. The app loads its files locally and generates the sound on your device. No package installation or internet connection is needed.

For a phone on the same trusted Wi-Fi, stop the local server with Ctrl+C, then run `python3 server.py --host 0.0.0.0`. Visit `http://YOUR-COMPUTER-IP:8765/` on your phone. Replace YOUR-COMPUTER-IP with the computer's Wi-Fi address. On Linux, `hostname -I` lists addresses. This shares the web folder with devices that can reach your computer. Stop sharing with Ctrl+C. If the port is busy, add `--port 8766` and change the address to match.

## Controls

- Press, tap or drag across the keys. Play chords with several fingers or computer keys. The upper label gives the pitch. The small box gives the shortcut on a US keyboard.
- The 37 keys cover C3 through C6. Below 900 pixels wide, choose a range above the keys. A computer shortcut automatically shows its range.
- Try Q, T and I together for C major. Hold Space while playing for temporary sustain, or turn on Sustain for hands-free use. Notes gradually fade even with sustain on.
- Switch between Grand, Soft and Bright to change the strength of the higher tones on new notes. The volume slider affects all voices. The amber wave responds to pitch and key presses. It is a visual effect, not a recording.
- Tab to a control and use Enter to activate it. Escape closes the guide. Full screen appears in browsers that support it. Use wired headphones or speakers to avoid Bluetooth delay.

## Files and functions

`server.py` uses Python's built-in web server. Its **main** function reads the address and port, serves only the web folder and handles Ctrl+C.

`web/index.html` supplies the controls, keyboard area, waveform canvas and help dialog. `web/style.css` sets the colors, key sizes, switch movement, focus rings and layouts for different screen sizes.

`web/piano.js` runs the instrument. The browser plays local piano samples. The volume starts at 85%. A compressor and a soft limiter keep loud chords under control. Even a quick tap rings for 140 milliseconds before fading out. A held note gradually fades like a piano string.

The 13 WAV files in `web/sounds/` each provide one reference pitch. The filename counts semitones above C3. Nearby keys shift that sound by one semitone. These notes were rendered from TimGM6mb with FluidSynth. See [credits](web/sounds/CREDITS.txt) and [license](web/sounds/LICENSE.txt). While a file loads, or if you open the HTML directly without the server, the piano uses synthesized tones.

If you get silence, make sure the browser tab is unmuted, check the selected speaker or headphones, and tap a key directly in the browser. Some phones require a touch before they allow audio.

| JavaScript function | What it does |
| --- | --- |
| buildKeys | Makes one button for each note and adds the two labels. |
| layout | Shows the correct range and places black keys across the gaps between white ones. |
| chooseOctave | Shows the group selected on a small screen. |
| setVolume | Updates the percentage, slider color and overall loudness smoothly. |
| loadSamples | Loads the piano sounds in the background, starting around middle C. |
| enableSound | Requests audio playback when you interact with the piano. |
| strike | Chooses a sample, adjusts its pitch and applies the selected tone. |
| synthesize | Makes a note from sine waves if the sample is unavailable. |
| damp | Fades one note and stops its sound generators. |
| display | Lights the keys being held and lists their names. |
| play | Moves an input to a note and starts its sound and visual feedback. |
| release | Lets go of one input and checks whether another input or sustain still holds the note. |
| updatePedal | Combines Space with the sustain switch and fades any notes that are free to stop. |
| stopAll | Clears all held notes on loss of focus or when opening help. |
| startPointer | Starts tracking a finger, pen or mouse press. |
| movePointer | Finds the note under that pointer as it moves. |
| endPointer | Stops tracking a lifted or interrupted pointer. |
| activate | Plays a short note when a button is activated without a pointer. |
| keyDown | Matches a shortcut to a pitch or presses the temporary pedal. |
| keyUp | Releases a shortcut or lifts the temporary pedal. |
| toggleSustain | Changes the persistent pedal setting. |
| toggleLabels | Shows or hides the printed labels. |
| showGuide | Silences the piano and opens the instructions. |
| fullscreen | Enters or leaves full screen and hides the option if denied. |
| drawWave | Draws the amber lines on the canvas. |
| resizeWave | Fits the drawing to the display and redraws it. |
| pulse | Plays the wave animation with a position based on the pitch. |
| enter | Gently introduces the piano when motion is allowed. |

`web/gsap.min.js` is the unmodified third-party [GSAP 3.15.1 library](https://gsap.com/standard-license/). Its internal functions are outside the app code. We use timeline to sequence animation, to and from to animate changes, fromTo to set start and end positions, restart to replay a sequence, utils.mapRange to convert pitch to position and matchMedia to respect reduced motion.

`PRODUCT.md` records the intended experience. The hidden .taste-skill directory contains local design check data and is unnecessary for running the app.

## Quick checks

Open the browser console. Play every key from left to right, then repeat with the printed shortcuts. Hold a chord, lift one finger, and check that only its key goes dark. Test sustain, mute and release, switch tabs during a chord, and rotate a phone. Listen for clicks or late attacks and check that no key stays lit after release.

[Browser screenshots](browser-checks.jpg) show the desktop, tablet, phone and reduced-motion checks in Chromium and WebKit.
