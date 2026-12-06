(() => {
  const viewport = document.getElementById("viewport");
  const motionToggle = document.getElementById("motion-toggle");
  const motionLabel = motionToggle.querySelector("[data-motion-label]");
  const aperture = viewport.querySelector(".window-aperture");
  const drift = viewport.querySelector(".window-drift");
  const planet = viewport.querySelector(".window-planet");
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
  let sceneReady = false;
  let sceneRequest = 0;
  let telemetryTimer;

  function resetDrift() {
    drift.style.removeProperty("--drift-x");
    drift.style.removeProperty("--drift-y");
  }

  function updateTelemetry() {
    const elapsed = performance.now() / 1000;
    altitude.textContent = (412.0 + Math.sin(elapsed * 0.53) * 1.4).toFixed(1);
    velocity.textContent = (3.412 + Math.cos(elapsed * 0.39) * 0.007).toFixed(3);
  }

  function syncMotion() {
    const available = sceneReady && !reducedMotion.matches;
    const moving = available && inViewport && !document.hidden &&
      !approachDialog.open && !manuallyPaused;
    viewport.classList.toggle("scene-ready", available);
    viewport.classList.toggle("is-moving", moving);
    motionToggle.hidden = !available;
    motionToggle.setAttribute("aria-pressed", String(manuallyPaused));
    motionLabel.textContent = manuallyPaused ? "Play view" : "Pause view";

    if (moving && telemetryTimer === undefined) {
      telemetryTimer = window.setInterval(updateTelemetry, 1000);
    } else if (!moving && telemetryTimer !== undefined) {
      window.clearInterval(telemetryTimer);
      telemetryTimer = undefined;
    }
  }

  async function loadWindowScene() {
    const request = ++sceneRequest;
    sceneReady = false;
    resetDrift();
    syncMotion();
    if (reducedMotion.matches) return;

    const suffix = mobile.matches ? "-mobile" : "";
    const mask = `media/window-mask${suffix}.png`;
    const plate = `media/mars-plate${suffix}.jpg`;

    try {
      await Promise.all([mask, plate].map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      }));
    } catch {
      // The fixed cabin image remains visible if either motion layer fails.
      return;
    }

    if (request !== sceneRequest) return;
    aperture.style.setProperty("--window-mask", `url("${mask}")`);
    planet.style.setProperty("--planet-plate", `url("${plate}")`);
    sceneReady = true;
    syncMotion();
  }

  motionToggle.addEventListener("click", () => {
    manuallyPaused = !manuallyPaused;
    if (manuallyPaused) resetDrift();
    syncMotion();
  });
  reducedMotion.addEventListener("change", loadWindowScene);
  mobile.addEventListener("change", loadWindowScene);
  document.addEventListener("visibilitychange", syncMotion);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
      syncMotion();
    });
    observer.observe(viewport);
  }

  viewport.addEventListener("pointermove", (event) => {
    if (!viewport.classList.contains("is-moving") || !finePointer.matches || event.pointerType === "touch") return;
    const bounds = viewport.getBoundingClientRect();
    const x = (0.5 - (event.clientX - bounds.left) / bounds.width) * 10;
    const y = (0.5 - (event.clientY - bounds.top) / bounds.height) * 7;
    drift.style.setProperty("--drift-x", `${x.toFixed(2)}px`);
    drift.style.setProperty("--drift-y", `${y.toFixed(2)}px`);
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
      syncMotion();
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
      syncMotion();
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
  loadWindowScene();
})();
