import { DungeonGenerator } from "./generator.js";
import { DungeonRenderer } from "./renderer.js";

document.addEventListener("DOMContentLoaded", () => {
  const renderer = new DungeonRenderer("dungeon-canvas");

  const btnGenerate = document.getElementById("btn-generate");
  const inputWidth = document.getElementById("map-width");
  const inputHeight = document.getElementById("map-height");
  const inputMinRoom = document.getElementById("min-room-size");
  const inputSeed = document.getElementById("seed");

  function generateDungeon() {
    const width = parseInt(inputWidth.value, 10) || 40;
    const height = parseInt(inputHeight.value, 10) || 30;
    const minRoom = parseInt(inputMinRoom.value, 10) || 4;
    const seed = inputSeed.value ? parseInt(inputSeed.value, 10) : null;

    const generator = new DungeonGenerator(width, height, minRoom, seed);
    const map = generator.generate();

    renderer.render(map);

    // Update seed input with the actual seed used if it was random
    if (!inputSeed.value) {
      inputSeed.value = generator.seed;
    }
  }

  btnGenerate.addEventListener("click", generateDungeon);

  // Generate initial dungeon
  generateDungeon();

  // Regenerate on theme change to update colors
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      generateDungeon();
    });

  if (typeof window.CradleKeybinds !== "undefined") {
    window.CradleKeybinds.create({
      gameId: "procedural-dungeon-generator",
      title: "Procedural Dungeon Generator",
      mountButton: ".controls",
      buttonTitles: {
        generate: { element: btnGenerate, label: "Generate New Dungeon" },
      },
      presets: [
        {
          label: "Arrow Keys",
          bindings: {
            wider: "ArrowRight",
            narrower: "ArrowLeft",
            taller: "ArrowDown",
            shorter: "ArrowUp",
          },
        },
        {
          label: "WASD",
          bindings: { wider: "d", narrower: "a", taller: "s", shorter: "w" },
        },
      ],
      actions: [
        {
          id: "generate",
          label: "Generate Dungeon",
          group: "Generator Controls",
          defaultKey: "g",
          defaultAliases: ["Space"],
        },
        {
          id: "randomSeed",
          label: "New Random Seed",
          group: "Generator Controls",
          defaultKey: "r",
        },
        {
          id: "wider",
          label: "Increase Map Width",
          group: "Dimensions",
          defaultKey: "ArrowRight",
          defaultAliases: ["d"],
        },
        {
          id: "narrower",
          label: "Decrease Map Width",
          group: "Dimensions",
          defaultKey: "ArrowLeft",
          defaultAliases: ["a"],
        },
        {
          id: "taller",
          label: "Increase Map Height",
          group: "Dimensions",
          defaultKey: "ArrowDown",
          defaultAliases: ["s"],
        },
        {
          id: "shorter",
          label: "Decrease Map Height",
          group: "Dimensions",
          defaultKey: "ArrowUp",
          defaultAliases: ["w"],
        },
      ],
      onAction: (actionId, event) => {
        event.preventDefault();
        const clampDim = (input, delta) => {
          const val = parseInt(input.value, 10) || 40;
          input.value = String(Math.max(20, Math.min(100, val + delta)));
        };
        if (actionId === "generate") {
          generateDungeon();
        } else if (actionId === "randomSeed") {
          inputSeed.value = "";
          generateDungeon();
        } else if (actionId === "wider") {
          clampDim(inputWidth, 5);
          generateDungeon();
        } else if (actionId === "narrower") {
          clampDim(inputWidth, -5);
          generateDungeon();
        } else if (actionId === "taller") {
          clampDim(inputHeight, 5);
          generateDungeon();
        } else if (actionId === "shorter") {
          clampDim(inputHeight, -5);
          generateDungeon();
        }
      },
    });
  }
});
