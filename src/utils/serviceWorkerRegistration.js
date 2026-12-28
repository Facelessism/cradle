/**
 * Cradle — Service Worker Registration & Lifecycle Management
 * ───────────────────────────────────────────────────────────
 * Manages service worker lifecycle, installation detection,
 * and user prompt for new deploys.
 */

const UPDATE_TOAST_ID = "cradle-update-toast";
export const UPDATE_CHECK_THROTTLE_MS = 60 * 1000;

/**
 * Creates and displays an accessible prompt asking the user to refresh
 * when a newly deployed service worker is installed and waiting.
 *
 * @param {ServiceWorker} waitingWorker
 */
export function showUpdatePrompt(waitingWorker) {
  if (typeof document === "undefined") return null;
  if (document.getElementById(UPDATE_TOAST_ID)) {
    return document.getElementById(UPDATE_TOAST_ID);
  }

  const toast = document.createElement("div");
  toast.id = UPDATE_TOAST_ID;
  toast.className = "cradle-update-toast";
  toast.setAttribute("role", "alert");
  toast.setAttribute("aria-live", "polite");

  toast.innerHTML = `
    <div class="cradle-update-content">
      <span class="cradle-update-icon" aria-hidden="true">🚀</span>
      <span class="cradle-update-message">A new update is available!</span>
    </div>
    <div class="cradle-update-actions">
      <button id="cradle-update-refresh-btn" class="cradle-update-btn cradle-update-btn--primary">
        Refresh
      </button>
      <button id="cradle-update-dismiss-btn" class="cradle-update-btn cradle-update-btn--dismiss" aria-label="Dismiss update notification">
        ✕
      </button>
    </div>
  `;

  document.body.appendChild(toast);

  const refreshBtn = toast.querySelector("#cradle-update-refresh-btn");
  const dismissBtn = toast.querySelector("#cradle-update-dismiss-btn");

  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      if (waitingWorker && typeof waitingWorker.postMessage === "function") {
        waitingWorker.postMessage({ type: "SKIP_WAITING" });
      }
      toast.remove();
    });
  }

  if (dismissBtn) {
    dismissBtn.addEventListener("click", () => {
      toast.remove();
    });
  }

  return toast;
}

/**
 * Registers the service worker and hooks into update events.
 *
 * @param {string} [swUrl="./sw.js"]
 * @returns {Promise<ServiceWorkerRegistration|undefined>}
 */
/**
 * Shows accessible feedback when connectivity changes.
 */
export function initializeConnectionStatus() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const status = document.getElementById("connection-status");
  if (!status) return;

  let wasOffline = window.navigator.onLine === false;
  let recoveryTimer;

  const hideStatus = () => {
    clearTimeout(recoveryTimer);
    status.hidden = true;
    status.textContent = "";
    status.removeAttribute("data-state");
  };

  const showStatus = (message, state) => {
    clearTimeout(recoveryTimer);
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = false;
  };

  const handleOffline = () => {
    wasOffline = true;
    showStatus(
      "You're offline. Previously opened projects may still be available.",
      "offline"
    );
  };

  const handleOnline = () => {
    if (!wasOffline) return;

    wasOffline = false;
    showStatus("Connection restored. You're back online.", "online");

    recoveryTimer = window.setTimeout(hideStatus, 5000);
  };

  if (wasOffline) {
    handleOffline();
  } else {
    hideStatus();
  }

  window.addEventListener("offline", handleOffline);
  window.addEventListener("online", handleOnline);

  return () => {
    clearTimeout(recoveryTimer);
    window.removeEventListener("offline", handleOffline);
    window.removeEventListener("online", handleOnline);
  };
}
/**
 * Checks for service worker updates when a backgrounded tab becomes visible,
 * throttled to avoid redundant network requests on rapid tab switches.
 *
 * @param {ServiceWorkerRegistration} registration
 * @param {object} [options]
 * @param {number} [options.throttleMs=UPDATE_CHECK_THROTTLE_MS]
 * @param {() => number} [options.now=Date.now]
 * @returns {() => void} Cleanup function to remove the listener
 */
export function attachVisibilityUpdateCheck(
  registration,
  { throttleMs = UPDATE_CHECK_THROTTLE_MS, now = () => Date.now() } = {}
) {
  if (
    typeof document === "undefined" ||
    typeof document.addEventListener !== "function" ||
    !registration ||
    typeof registration.update !== "function"
  ) {
    return () => {};
  }

  let lastCheckAt = now();

  const handleVisibilityChange = () => {
    if (document.visibilityState !== "visible") return;

    const currentTime = now();
    if (currentTime - lastCheckAt < throttleMs) return;

    lastCheckAt = currentTime;
    Promise.resolve(registration.update()).catch(error => {
      console.warn("[SW] Update check failed:", error);
    });
  };

  document.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    document.removeEventListener?.("visibilitychange", handleVisibilityChange);
  };
}

/**
 * Registers the service worker and hooks into update events.
 *
 * @param {string} [swUrl="./sw.js"]
 * @param {object} [options]
 * @param {number} [options.updateThrottleMs]
 * @param {() => number} [options.now]
 * @returns {Promise<ServiceWorkerRegistration|undefined>}
 */
export async function registerServiceWorker(
  swUrl = "./sw.js",
  { updateThrottleMs = UPDATE_CHECK_THROTTLE_MS, now = () => Date.now() } = {}
) {
  initializeConnectionStatus();
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    typeof navigator.serviceWorker.register !== "function"
  ) {
    return;
  }

  // Reload the client when the newly installed service worker takes control
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });

  try {
    const registration = await navigator.serviceWorker.register(swUrl);

    attachVisibilityUpdateCheck(registration, {
      throttleMs: updateThrottleMs,
      now,
    });

    // Listen for new worker updates
    registration.addEventListener("updatefound", () => {
      const newWorker = registration.installing;
      if (!newWorker) return;

      newWorker.addEventListener("statechange", () => {
        // Only prompt if there is already an active controller running
        if (
          newWorker.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          showUpdatePrompt(newWorker);
        }
      });
    });

    // If an updated worker is already waiting, prompt immediately
    if (registration.waiting) {
      showUpdatePrompt(registration.waiting);
    }

    return registration;
  } catch (error) {
    console.warn("[SW] Registration failed:", error);
  }
}
