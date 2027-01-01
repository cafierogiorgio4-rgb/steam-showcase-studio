# Showcase Studio

Drop in an image, see how it would look on a Steam profile, and download pieces cut to fit your showcases. It runs entirely in the browser: no install, no account, and your images never leave your computer.

**[Open Showcase Studio](https://cafierogiorgio4-rgb.github.io/steam-showcase-studio/)**

![Showcase Studio first screen: a Steam profile whose showcase continues the scene behind it](docs/screenshot.png)

## Features

- **Instant preview.** Your image is framed for the showcase and shown on a simplified Steam profile.
- **Six ready-made ideas.** Natural, Cinema, Five panels, Neon, Black & white and Dream, all rendered with your own image.
- **Background matching.** Cut pieces out of the Steam background you already use so they line up with it.
- **Built-in artwork.** No image? Generate mountains, nebulas, synthwave, auroras, waves or city skylines in any colors.
- **Profile picture.** Crop your artwork or a separate image, add a frame and check it at every size Steam uses.
- **Step-by-step guide.** Instructions for making and uploading everything, inside the app.
- **English and Italian.** The app follows the browser's language, and a switch in the top bar changes it.
- **Motion.** Add snow, rain, petals, embers, stars, a light sweep, glitches or a border light, and download the pieces as GIF files that loop and fit Steam's 5 MB limit.
- **Finishing touches.** Zoom, flip, text, borders, blur, vignette and grain.
- **Ready to upload.** Export the pieces, the full image (1920 × 1200) and the profile picture (184 × 184) as PNG.

## Getting started

1. Open the [online version](https://cafierogiorgio4-rgb.github.io/steam-showcase-studio/) in a recent version of Chrome, Edge or Firefox. To use it offline, download this repository and open `index.html`.
2. Drop an image on the page, choose one, or paste it with Ctrl+V.
3. Pick an idea and adjust it if you like. Drag the preview to reposition the image.
4. Select **Download pieces**. Several pieces arrive together in a ZIP file.
5. Upload them to Steam as artwork, then select them in a showcase from **Edit Profile**.

## Showcase sizes

| Type | Exported files |
| --- | --- |
| Artwork | 506 px center piece and 100 px side piece |
| Featured artwork | One 630 px piece |
| Workshop | Five 150 px pieces |

## Good to know

- **Steam does not accept custom profile backgrounds.** Only backgrounds obtained on Steam can be used. For a seamless look, load the original image of your background and tick **This is my Steam background**.
- Profile showcases unlock at Steam level 10.
- Workshop showcases display Workshop items, and since December 2026 Steam's upload page saves those pieces as regular artwork instead.
- Upload animated pieces from the same download: they share the number of frames, so they stay in step.
- The preview is an approximation. If the pieces do not line up on your profile, use **Fine alignment**.
- Steam may cut, shrink or reject very tall images. If that happens, lower the height; the guide also covers the community's method for keeping tall images whole, and its risks.
- Animated images are imported as a single still frame.

## Development

Plain HTML, CSS and JavaScript, with no dependencies or build step. Everything lives in `index.html`, `style.css` and `app.js`; the moving effects and the GIF writer are in `motion.js`, the Italian texts in `it.js`.

---

Independent project, not affiliated with or endorsed by Valve. Steam is a trademark of Valve Corporation.
