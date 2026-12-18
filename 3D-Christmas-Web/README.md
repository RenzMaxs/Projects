# Merry Christmas in Starlight

From this folder, start a local server.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the greeting](http://127.0.0.1:8000/) in a WebGL 2 browser. An internet connection is needed for Three.js, GSAP and the Great Vibes font from jsDelivr. There is no build step. Press Ctrl+C in the terminal to stop the server.

- **Personalize** lets you enter a recipient and a wish. **Apply** updates the page and URL. **Copy link** copies the current draft. Try [a personal greeting](http://127.0.0.1:8000/?to=Sam&msg=Wish+you+were+here%21).
- To share beyond your computer, host `index.html`, `styles.css` and `main.js` together on a static web server and copy the link from there. The name and message are visible in the URL.
- Drag to orbit, scroll or pinch to zoom, and tap the tree for sparkles. The bottom bar switches palettes, toggles rotation, and transforms the tree into a nebula and back.
- Use the speaker to play or pause a synthesized arrangement of *Silent Night*. The corner icon hides the controls. Tap it again or press Escape to restore them.

The scene starts muted. Reduced motion skips the fly-in and automatic movement.
On devices that consistently take more than 200 ms per frame, motion starts paused. Use the rotation control to turn it on. Without WebGL 2, the page displays a still tree.
