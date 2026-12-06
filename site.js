(() => {
  const viewport = document.getElementById("viewport");
  const orbitVideo = document.getElementById("orbit-video");
  const motionToggle = document.getElementById("motion-toggle");
  const motionLabel = motionToggle.querySelector("[data-motion-label]");
  const windowMedia = viewport.querySelector(".window-media");
  const altitude = document.getElementById("alt");
  const velocity = document.getElementById("vel");
  const approachLink = document.getElementById("approach-link");
  const approachDialog = document.getElementById("approach-dialog");
  const approachVideo = document.getElementById("approach-video");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 700px)");
  const finePointer = matchMedia("(pointer: fine)");

  let inViewport = !("IntersectionObserver" in window);
  let manuallyPaused = false;
  let playbackBlocked = false;
  let currentSource = "";
  let playAttempt = 0;

  function showMotionState() {
    const paused = manuallyPaused || playbackBlocked;
    motionToggle.hidden = reducedMotion.matches;
    motionToggle.setAttribute("aria-pressed", String(paused));
    motionLabel.textContent = paused ? "Play view" : "Pause view";
  }

  function resetDrift() {
    windowMedia.style.removeProperty("--drift-x");
    windowMedia.style.removeProperty("--drift-y");
  }

  function syncOrbit() {
    const attempt = ++playAttempt;
    const source = mobile.matches ? "media/mars-orbit-portrait.mp4" : "media/mars-orbit.mp4";
    showMotionState();

    if (reducedMotion.matches || (currentSource && currentSource !== source)) {
      orbitVideo.classList.remove("is-playing");
      resetDrift();
      if (currentSource) {
        currentSource = "";
        orbitVideo.removeAttribute("src");
        orbitVideo.load();
      }
    }

    if (reducedMotion.matches || !inViewport || document.hidden || approachDialog.open ||
        manuallyPaused || playbackBlocked) {
      orbitVideo.pause();
      return;
    }

    if (currentSource !== source || orbitVideo.error) {
      orbitVideo.classList.remove("is-playing");
      currentSource = source;
      orbitVideo.src = source;
    }

    orbitVideo.play().catch((error) => {
      if (attempt !== playAttempt || error.name === "AbortError") return;
      playbackBlocked = true;
      showMotionState();
    });
  }

  orbitVideo.addEventListener("playing", () => {
    if (!reducedMotion.matches && !orbitVideo.paused) orbitVideo.classList.add("is-playing");
  });
  orbitVideo.addEventListener("error", () => {
    if (!currentSource) return;
    orbitVideo.classList.remove("is-playing");
    playbackBlocked = true;
    showMotionState();
  });

  if (altitude && velocity) {
    let lastUpdate = 0;
    orbitVideo.addEventListener("timeupdate", () => {
      if (orbitVideo.paused || reducedMotion.matches) return;
      const now = performance.now();
      if (now - lastUpdate < 1000) return;
      const elapsed = now / 1000;
      altitude.textContent = (412.0 + Math.sin(elapsed * 0.53) * 1.4).toFixed(1);
      velocity.textContent = (3.412 + Math.cos(elapsed * 0.39) * 0.007).toFixed(3);
      lastUpdate = now;
    });
  }

  motionToggle.addEventListener("click", () => {
    manuallyPaused = !(manuallyPaused || playbackBlocked);
    playbackBlocked = false;
    if (manuallyPaused) resetDrift();
    syncOrbit();
  });
  reducedMotion.addEventListener("change", syncOrbit);
  mobile.addEventListener("change", () => {
    playbackBlocked = false;
    syncOrbit();
  });
  document.addEventListener("visibilitychange", syncOrbit);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
      syncOrbit();
    });
    observer.observe(viewport);
  }

  viewport.addEventListener("pointermove", (event) => {
    if (manuallyPaused || reducedMotion.matches || !finePointer.matches || event.pointerType === "touch") return;
    const bounds = viewport.getBoundingClientRect();
    const x = (0.5 - (event.clientX - bounds.left) / bounds.width) * 10;
    const y = (0.5 - (event.clientY - bounds.top) / bounds.height) * 7;
    windowMedia.style.setProperty("--drift-x", `${x.toFixed(2)}px`);
    windowMedia.style.setProperty("--drift-y", `${y.toFixed(2)}px`);
  });
  viewport.addEventListener("pointerleave", resetDrift);
  finePointer.addEventListener("change", resetDrift);

  if (typeof approachDialog.showModal === "function") {
    const closeButton = approachDialog.querySelector("[data-close-dialog]");
    let backdropPressed = false;

    approachLink.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (approachDialog.open) return;
      approachDialog.showModal();
      syncOrbit();
      if (!approachVideo.hasAttribute("src") && !approachVideo.querySelector("source")) {
        approachVideo.src = approachLink.href;
      }
      approachVideo.play().catch(() => {});
    });

    closeButton.addEventListener("click", () => approachDialog.close());

    function isBackdrop(event) {
      if (event.target !== approachDialog) return false;
      const { left, right, top, bottom } = approachDialog.getBoundingClientRect();
      return event.clientX < left || event.clientX > right ||
        event.clientY < top || event.clientY > bottom;
    }

    approachDialog.addEventListener("pointerdown", (event) => {
      backdropPressed = isBackdrop(event);
    });
    approachDialog.addEventListener("click", (event) => {
      if (backdropPressed && isBackdrop(event)) approachDialog.close();
      backdropPressed = false;
    });
    approachDialog.addEventListener("close", () => {
      approachVideo.pause();
      approachLink.focus({ preventScroll: true });
      syncOrbit();
    });
  }

  const menuToggle = document.getElementById("menu-toggle");
  const menuLabel = menuToggle.querySelector("[data-menu-label]");
  const siteHeader = menuToggle.closest(".site-header");
  const siteNav = document.getElementById("site-nav");

  function setMenuOpen(open) {
    siteHeader.toggleAttribute("data-menu-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuLabel.textContent = open ? "Close menu" : "Menu";
  }

  menuToggle.hidden = false;
  menuToggle.addEventListener("click", () => {
    setMenuOpen(!siteHeader.hasAttribute("data-menu-open"));
  });
  siteNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !siteHeader.hasAttribute("data-menu-open") || approachDialog.open) return;
    setMenuOpen(false);
    menuToggle.focus();
  });
  mobile.addEventListener("change", () => setMenuOpen(false));

  const routeButtons = [...document.querySelectorAll("[data-route-controls] [data-route]")];
  const routePanels = document.querySelectorAll("[data-route-panel]");
  const routeMap = document.querySelector("[data-route-map]");

  function selectRoute(route) {
    for (const button of routeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.route === route));
    }
    for (const panel of routePanels) {
      panel.hidden = panel.dataset.routePanel !== route;
    }
    routeMap.dataset.active = route;
  }

  for (const button of routeButtons) {
    button.addEventListener("click", () => selectRoute(button.dataset.route));
  }
  const initialRoute = routeButtons.find((button) => button.getAttribute("aria-pressed") === "true");
  selectRoute((initialRoute || routeButtons[0]).dataset.route);

  const requestForm = document.getElementById("request-form");
  const requestStatus = document.getElementById("request-status");
  const requestKey = "tharsis-orbital:demo-request";

  function showRequestStatus(state, message) {
    requestStatus.dataset.state = state;
    requestStatus.textContent = message;
  }

  try {
    if (localStorage.getItem(requestKey)) {
      showRequestStatus("success", "A demo request is already saved on this device.");
    }
  } catch {
    // The form reports storage availability when submitted.
  }

  requestForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!requestForm.reportValidity()) return;

    const data = new FormData(requestForm);
    const request = { email: data.get("email").trim(), guests: data.get("guests") };

    try {
      localStorage.setItem(requestKey, JSON.stringify(request));
      showRequestStatus("success", "Demo request saved on this device only.");
      requestForm.reset();
    } catch {
      showRequestStatus("error", "This browser couldn’t save your demo request. Local storage is unavailable.");
    }
  });

  document.documentElement.classList.add("is-enhanced");
  syncOrbit();
})();
