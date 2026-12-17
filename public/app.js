(() => {
  "use strict";

  const form = document.getElementById("form");
  const input = document.getElementById("url");
  const error = document.getElementById("error");
  const home = document.getElementById("home");

  const { ScramjetController } = $scramjetLoadController();
  const scramjet = new ScramjetController({
    files: {
      wasm: "/scram/scramjet.wasm.wasm",
      all: "/scram/scramjet.all.js",
      sync: "/scram/scramjet.sync.js"
    }
  });
  scramjet.init();

  const connection = new BareMux.BareMuxConnection("/baremux/worker.js");
  let frame = null;
  let view = null;
  let busy = false;

  // Start the service worker early so the first search is fast.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  function normalize(raw) {
    let value = raw.trim();
    if (!value) return null;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = "https://" + value;
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      if (!url.hostname) return null;
      if (!url.hostname.includes(".") && !url.hostname.includes(":") && url.hostname !== "localhost") return null;
      return url.href;
    } catch {
      return null;
    }
  }

  function setBusy(state) {
    busy = state;
    form.classList.toggle("busy", state);
    document.getElementById("go").disabled = state;
  }

  function waitForController() {
    if (navigator.serviceWorker.controller) return Promise.resolve();
    return new Promise((done) => {
      const finish = () => {
        navigator.serviceWorker.removeEventListener("controllerchange", finish);
        done();
      };
      navigator.serviceWorker.addEventListener("controllerchange", finish);
      setTimeout(finish, 1000);
    });
  }

  function closeView() {
    if (frame) {
      frame.frame.remove();
      frame = null;
      view = null;
    }
    document.body.classList.remove("browsing");
    error.textContent = "";
    input.focus();
    input.select();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;

    const target = normalize(input.value);
    if (!target) {
      error.textContent = "Enter a website address, like example.com";
      input.focus();
      return;
    }

    error.textContent = "";
    setBusy(true);

    try {
      if (!("serviceWorker" in navigator)) {
        throw new Error("This browser does not support the proxy.");
      }

      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      await waitForController();

      const wispUrl =
        (location.protocol === "https:" ? "wss" : "ws") +
        "://" +
        location.host +
        "/wisp/";

      if ((await connection.getTransport()) !== "/libcurl/index.mjs") {
        await connection.setTransport("/libcurl/index.mjs", [{ websocket: wispUrl }]);
      }

      if (frame) frame.frame.remove();
      error.textContent = "";

      frame = scramjet.createFrame();
      view = frame.frame;
      view.id = "view";
      view.title = "Browsing";
      view.hidden = true;
      document.body.appendChild(view);
      document.body.classList.add("browsing");
      view.hidden = false;

      frame.go(target);
    } catch (err) {
      if (frame) {
        frame.frame.remove();
        frame = null;
        view = null;
      }
      document.body.classList.remove("browsing");
      error.textContent = !window.isSecureContext
        ? "This proxy needs HTTPS (or localhost) to work."
        : "Could not open that website. Try again.";
    } finally {
      setBusy(false);
    }
  });

  home.addEventListener("click", closeView);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && frame) {
      event.preventDefault();
      closeView();
    }
  });
})();
