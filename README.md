# Carou

A free carousel and collage maker that runs entirely in the browser. No server, database or API keys.

## Run it on your computer
    npm install
    npm run dev

## Put it on Vercel for free
**With GitHub:** push this folder to a new repository, then on vercel.com choose Add New, Project, pick the repository and press Deploy. Vercel detects the settings.

**Without GitHub:** run `npx vercel --prod` in this folder and follow the prompts.

## Change the name
Search the project for `Carou`. It appears in `index.html`, `public/manifest.webmanifest`, `src/Home.tsx` and a few messages. The icon is `public/icon.svg`. The app is black with white controls; those colours are the first lines of `src/styles.css`.

## Where things are
| File | What it does |
| --- | --- |
| `src/templates.ts` | Templates. Add an entry to `TEMPLATES` to make a new one |
| `src/shapes.ts` | Shapes, photo masks and stickers |
| `src/fonts.ts` | Included fonts |
| `src/gl.ts` | Photo looks and adjustments |
| `src/render.ts` | Draws the board, for both the editor and exports |
| `src/Stage.tsx` | Dragging, resizing, snapping, zooming |
| `src/exporter.ts` | Pictures, zip, video and project files |
| `vercel.json` | Sends `/stock` requests to Openverse for free photo search |

## Outside services
Only two features use the internet after the page loads:
- **Search free photos** uses Openverse (public domain results only, with limits on anonymous use).
- **Remove background** downloads Transformers.js from jsDelivr and the MODNet model from Hugging Face the first time. Both are Apache-2.0. Photos are processed on the device.

Projects are stored in the browser on each device. Clearing site data deletes them; use Export, Project file for backups.
