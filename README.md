# Blank Proxy

A small web proxy with a blank white page and one URL box. It uses [Scramjet](https://github.com/MercuryWorkshop/scramjet) to load sites inside the page.

## Deploy on Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/kidisbad1/blank-proxy)

1. Click **Deploy to Render**.
2. Sign in to Render and connect your GitHub account.
3. Select this repository and click **Apply**.
4. Wait for the deploy to finish. Render gives you a public `https://` link.

The repository includes `render.yaml`. Render uses these settings:

- Runtime: Node.js `20.20.2` (from `.node-version`)
- Plan: Free
- Build command: `npm install --omit=dev`
- Start command: `node server.js`
- Health check: `/`
- Host: `0.0.0.0`

Render sets `PORT` for you. The server listens on that port.

### Manual Render setup

If you create the service by hand instead of using the Blueprint:

1. Create a new **Web Service** on Render and pick this repository.
2. Set the runtime to **Node**.
3. Set the build command to `npm install --omit=dev`.
4. Set the start command to `node server.js`.
5. Add an environment variable named `HOST` with the value `0.0.0.0`.
6. Choose the **Free** plan and deploy.

## Use

Open the Render link and type a website address, such as `example.com`.

- Press **Enter** to open the site.
- Press **Esc** or click the small home button to return to the URL box.
- The first load can take about a minute after the free Render service has been idle for 15 minutes.
- Sites that block proxies, require a captcha, or use strict login checks may not work.
- Use the proxy only where you have permission to do so.

## Run locally

You need Node.js 20.

```bash
npm install
npm start
```

Open `http://127.0.0.1:8080`.

You can set `PORT` and `HOST` if you need different values. Service workers need HTTPS or `localhost`, so use the local link above for local testing.

## Files

- `server.js` serves the page and runs the proxy server.
- `public/index.html` is the blank page and URL box.
- `public/style.css` has the page styles.
- `public/app.js` opens sites and returns to the URL box.
- `public/sw.js` is the service worker that routes site requests.
- `render.yaml` is the Render Blueprint.
- `Dockerfile` is an optional container build.

## Credits

Blank Proxy uses Scramjet, Wisp, libcurl.js, and bare-mux from Mercury Workshop.
