"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const guitar = new GuitarEngine();
  if (typeof guitar.onSampleError === "function") {
    guitar.onSampleError(err => {
      showAudioBlocked(`Sample load failed: ${err.message}`);
    });
  }

  const strings = [...document.querySelectorAll("[data-string]")];

  const fretButtons = [...document.querySelectorAll("[data-fret]")];

  const status = document.querySelector("[data-status]");
  const noteDisplay = document.querySelector("[data-note]");
  const tuningDisplay = document.querySelector("[data-tuning]");

  const keyboardMap = {
    a: { string: 0, fret: 0 },
    s: { string: 1, fret: 0 },
    d: { string: 2, fret: 0 },
    f: { string: 3, fret: 0 },
    g: { string: 4, fret: 0 },
    h: { string: 5, fret: 0 },

    q: { string: 0, fret: 3 },
    w: { string: 1, fret: 3 },
    e: { string: 2, fret: 3 },
    r: { string: 3, fret: 3 },
    t: { string: 4, fret: 3 },
    y: { string: 5, fret: 3 },
  };

  let selectedFret = 0;
  let activePointers = new Map();
  let audioBlocked = false;

  function showAudioBlocked(msg) {
    audioBlocked = true;
    if (status) {
      status.classList.add("audio-blocked");
      status.textContent =
        msg || "Audio blocked by browser. Click to enable sound.";
      status.style.cursor = "pointer";
      status.title = "Click to enable sound";
    }
  }

  function clearAudioBlocked() {
    if (!audioBlocked) return;
    audioBlocked = false;
    if (status) {
      status.classList.remove("audio-blocked");
      status.style.cursor = "";
      status.title = "";
      status.textContent =
        selectedFret === 0 ? "Open position" : `Fret ${selectedFret} selected`;
    }
  }

  if (status) {
    status.addEventListener("click", async () => {
      if (
        audioBlocked ||
        (guitar.audioContext && guitar.audioContext.state === "suspended")
      ) {
        try {
          await guitar.resume();
          clearAudioBlocked();
          status.textContent = "Audio enabled";
          setTimeout(() => {
            if (!audioBlocked && status) {
              status.textContent =
                selectedFret === 0
                  ? "Open position"
                  : `Fret ${selectedFret} selected`;
            }
          }, 1200);
        } catch (err) {
          console.warn("Guitar AudioContext resume failed:", err);
          showAudioBlocked("Audio resume failed. Click again to retry.");
        }
      }
    });
  }

  function setStatus(text) {
    if (status) {
      status.textContent = text;
    }
  }

  function displayNote(note, frequency) {
    if (noteDisplay) {
      noteDisplay.textContent = note;
    }

    if (frequency && tuningDisplay) {
      tuningDisplay.textContent = `${frequency.toFixed(2)} Hz`;
    }
  }

  function activateElement(element) {
    if (!element) return;

    element.classList.add("active");

    window.setTimeout(() => {
      element.classList.remove("active");
    }, 120);
  }

  async function playString(stringIndex, fret = 0, element = null) {
    try {
      const result = await guitar.playString(stringIndex, fret);

      activateElement(element);

      displayNote(result.note, result.frequency);

      setStatus(`${result.note} · String ${stringIndex + 1}`);

      return result;
    } catch (error) {
      console.error("Guitar playback error:", error);
      if (guitar.audioContext && guitar.audioContext.state === "suspended") {
        showAudioBlocked();
      } else {
        setStatus("Audio unavailable");
      }
    }
  }

  function getStringElement(stringIndex) {
    return document.querySelector(`[data-string="${stringIndex}"]`);
  }

  function getFretButton(fret) {
    return document.querySelector(`[data-fret="${fret}"]`);
  }

  function selectFret(fret) {
    selectedFret = fret;

    fretButtons.forEach(element => {
      element.classList.remove("selected");
    });

    const element = getFretButton(fret);

    if (element) {
      element.classList.add("selected");
    }

    setStatus(fret === 0 ? "Open position" : `Fret ${fret} selected`);
  }

  function getSelectedFret() {
    return selectedFret;
  }

  function handleFretInteraction(element) {
    const fret = Number(element.dataset.fret);

    if (!Number.isInteger(fret)) {
      return;
    }

    selectFret(fret);
  }

  fretButtons.forEach(element => {
    element.addEventListener("pointerdown", event => {
      event.preventDefault();

      handleFretInteraction(element);
    });
  });

  strings.forEach(element => {
    element.addEventListener("pointerdown", async event => {
      event.preventDefault();

      const stringIndex = Number(element.dataset.string);

      const fret = getSelectedFret();

      activePointers.set(event.pointerId, {
        stringIndex,
        fret,
      });

      await playString(stringIndex, fret, element);
    });

    element.addEventListener("pointerenter", event => {
      if (event.buttons !== 1) {
        return;
      }

      const stringIndex = Number(element.dataset.string);

      const fret = getSelectedFret();

      playString(stringIndex, fret, element);
    });

    element.addEventListener("pointerup", event => {
      activePointers.delete(event.pointerId);
    });

    element.addEventListener("pointercancel", event => {
      activePointers.delete(event.pointerId);
    });
  });

  if (typeof CradleKeybinds !== "undefined") {
    const guitarActions = [
      {
        id: "open0",
        label: "String 1 (Low E) Open",
        group: "Open Strings",
        defaultKey: "a",
      },
      {
        id: "open1",
        label: "String 2 (A) Open",
        group: "Open Strings",
        defaultKey: "s",
      },
      {
        id: "open2",
        label: "String 3 (D) Open",
        group: "Open Strings",
        defaultKey: "d",
      },
      {
        id: "open3",
        label: "String 4 (G) Open",
        group: "Open Strings",
        defaultKey: "f",
      },
      {
        id: "open4",
        label: "String 5 (B) Open",
        group: "Open Strings",
        defaultKey: "g",
      },
      {
        id: "open5",
        label: "String 6 (High E) Open",
        group: "Open Strings",
        defaultKey: "h",
      },
      {
        id: "fret0",
        label: "String 1 Fret 3",
        group: "Fret 3 Strings",
        defaultKey: "q",
      },
      {
        id: "fret1",
        label: "String 2 Fret 3",
        group: "Fret 3 Strings",
        defaultKey: "w",
      },
      {
        id: "fret2",
        label: "String 3 Fret 3",
        group: "Fret 3 Strings",
        defaultKey: "e",
      },
      {
        id: "fret3",
        label: "String 4 Fret 3",
        group: "Fret 3 Strings",
        defaultKey: "r",
      },
      {
        id: "fret4",
        label: "String 5 Fret 3",
        group: "Fret 3 Strings",
        defaultKey: "t",
      },
      {
        id: "fret5",
        label: "String 6 Fret 3",
        group: "Fret 3 Strings",
        defaultKey: "y",
      },
      {
        id: "strumDown",
        label: "Strum Down",
        group: "Strumming",
        defaultKey: "ArrowDown",
      },
      {
        id: "strumUp",
        label: "Strum Up",
        group: "Strumming",
        defaultKey: "ArrowUp",
      },
    ];
    const actionTarget = {
      open0: { string: 0, fret: 0 },
      open1: { string: 1, fret: 0 },
      open2: { string: 2, fret: 0 },
      open3: { string: 3, fret: 0 },
      open4: { string: 4, fret: 0 },
      open5: { string: 5, fret: 0 },
      fret0: { string: 0, fret: 3 },
      fret1: { string: 1, fret: 3 },
      fret2: { string: 2, fret: 3 },
      fret3: { string: 3, fret: 3 },
      fret4: { string: 4, fret: 3 },
      fret5: { string: 5, fret: 3 },
    };

    function syncGuitarHint(kb) {
      const hint = document.querySelector(".keyboard-hint");
      if (!hint) return;
      hint.textContent = "";
      const titleSpan = document.createElement("span");
      titleSpan.textContent = "Strings:";
      hint.appendChild(titleSpan);
      ["open0", "open1", "open2", "open3", "open4", "open5"].forEach(id => {
        const kbd = document.createElement("kbd");
        kbd.textContent = kb.getLabel(id);
        hint.appendChild(kbd);
      });
    }

    const guitarKeybinds = CradleKeybinds.create({
      gameId: "guitar",
      title: "Virtual Guitar",
      mountButton: ".controls",
      ignoreRepeat: true,
      actions: guitarActions,
      onChange: () => syncGuitarHint(guitarKeybinds),
      onAction: (actionId, event) => {
        event.preventDefault();
        if (actionId === "strumDown") {
          document.querySelector('[data-strum="down"]')?.click();
          return;
        }
        if (actionId === "strumUp") {
          document.querySelector('[data-strum="up"]')?.click();
          return;
        }
        const mapping = actionTarget[actionId];
        if (!mapping) return;
        const element = getStringElement(mapping.string);
        playString(mapping.string, mapping.fret, element);
      },
      onActionRelease: actionId => {
        const mapping = actionTarget[actionId];
        if (!mapping) return;
        const element = getStringElement(mapping.string);
        if (element) {
          element.classList.remove("active");
        }
      },
    });
    syncGuitarHint(guitarKeybinds);
  } else {
    document.addEventListener("keydown", event => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }

      const key = event.key.toLowerCase();

      const mapping = keyboardMap[key];

      if (!mapping) {
        return;
      }

      event.preventDefault();

      const { string: stringIndex, fret } = mapping;

      const element = getStringElement(stringIndex);

      playString(stringIndex, fret, element);
    });

    document.addEventListener("keyup", event => {
      const key = event.key.toLowerCase();

      if (!keyboardMap[key]) {
        return;
      }

      const mapping = keyboardMap[key];

      const element = getStringElement(mapping.string);

      if (element) {
        element.classList.remove("active");
      }
    });
  }

  const strumDownButton = document.querySelector('[data-strum="down"]');

  const strumUpButton = document.querySelector('[data-strum="up"]');

  async function strum(direction) {
    try {
      const results = await guitar.strum([0, 1, 2, 3, 4, 5], {
        direction,
        fret: getSelectedFret(),
        delay: 0.045,
      });

      strings.forEach(element => {
        element.classList.add("active");

        window.setTimeout(() => {
          element.classList.remove("active");
        }, 140);
      });

      if (results.length > 0) {
        const last =
          direction === "down" ? results[results.length - 1] : results[0];

        displayNote(last.note, last.frequency);

        setStatus(`${direction === "down" ? "↓" : "↑"} Strum`);
      }
    } catch (error) {
      console.error("Strum error:", error);
      if (guitar.audioContext && guitar.audioContext.state === "suspended") {
        showAudioBlocked();
      } else {
        setStatus("Audio unavailable");
      }
    }
  }

  if (strumDownButton) {
    strumDownButton.addEventListener("pointerdown", event => {
      event.preventDefault();
      strum("down");
    });
  }

  if (strumUpButton) {
    strumUpButton.addEventListener("pointerdown", event => {
      event.preventDefault();
      strum("up");
    });
  }

  const volumeControl = document.querySelector("[data-volume]");

  if (volumeControl) {
    volumeControl.addEventListener("input", event => {
      guitar.setVolume(Number(event.target.value));
      event.target.setAttribute(
        "aria-valuetext",
        `${Math.round(Number(event.target.value) * 100)} percent`
      );
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      guitar.stopAll();
    }
  });

  window.guitar = guitar;

  setStatus("Ready");
});
