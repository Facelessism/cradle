"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CradleStorageBackup = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const FORMAT = "cradle-storage-backup";
  const VERSION = 1;
  const SENSITIVE_KEY =
    /(?:token|password|passwd|secret|api[-_]?key|credential|cookie|authorization|auth)/i;

  function normalizeProjectId(projectId) {
    if (typeof projectId !== "string") {
      throw new TypeError("Project ID must be a string.");
    }

    const id = projectId.trim().toLowerCase();

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      throw new Error("Invalid project ID.");
    }

    return id;
  }

  function projectPrefix(projectId) {
    return `cradle_${normalizeProjectId(projectId).replace(/-/g, "_")}_`;
  }

  function belongsToProject(key, projectId) {
    let identify = null;

    if (
      typeof globalThis !== "undefined" &&
      globalThis.CradleStorage &&
      typeof globalThis.CradleStorage.identifyMini === "function"
    ) {
      identify = globalThis.CradleStorage.identifyMini;
    } else if (typeof require === "function") {
      try {
        identify = require("../components/ui/storage.js").identifyMini;
      } catch {
        identify = null;
      }
    }

    if (typeof identify === "function") {
      const result = identify(key);
      return Boolean(result && result.id === projectId);
    }

    // Conservative fallback when CradleStorage is unavailable.
    const normalized = projectId.replace(/-/g, "_");
    return (
      key.startsWith(`cradle_${normalized}_`) ||
      key.startsWith(`cradle:${projectId}-`) ||
      key.startsWith(`cradle-${projectId}-`)
    );
  }
  function getStorage(storage) {
    const target =
      storage ||
      (typeof globalThis !== "undefined" ? globalThis.localStorage : null);

    if (
      !target ||
      typeof target.getItem !== "function" ||
      typeof target.setItem !== "function" ||
      typeof target.removeItem !== "function" ||
      typeof target.key !== "function"
    ) {
      throw new Error("A compatible LocalStorage implementation is required.");
    }

    return target;
  }

  function collectEntries(projectId, storage) {
    const target = getStorage(storage);

    const entries = [];

    for (let index = 0; index < target.length; index++) {
      const key = target.key(index);

      if (
        typeof key !== "string" ||
        !belongsToProject(key, projectId) ||
        SENSITIVE_KEY.test(key)
      ) {
        continue;
      }

      const value = target.getItem(key);

      if (typeof value === "string") {
        entries.push({ key, value });
      }
    }

    return entries.sort((a, b) => a.key.localeCompare(b.key));
  }

  function exportBackup(projectId, storage, now = new Date()) {
    const id = normalizeProjectId(projectId);

    if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
      throw new Error("Invalid backup timestamp.");
    }

    return {
      format: FORMAT,
      version: VERSION,
      projectId: id,
      createdAt: now.toISOString(),
      storageType: "localStorage",
      entries: collectEntries(id, storage),
    };
  }

  function validateBackup(backup) {
    if (!backup || typeof backup !== "object" || Array.isArray(backup)) {
      return { valid: false, error: "Backup must be a JSON object." };
    }

    if (backup.format !== FORMAT) {
      return { valid: false, error: "Unrecognized backup format." };
    }

    if (backup.version !== VERSION) {
      return { valid: false, error: "Unsupported backup version." };
    }

    let projectId;

    try {
      projectId = normalizeProjectId(backup.projectId);
    } catch {
      return { valid: false, error: "Invalid project identifier." };
    }

    if (
      typeof backup.createdAt !== "string" ||
      Number.isNaN(Date.parse(backup.createdAt))
    ) {
      return { valid: false, error: "Invalid backup timestamp." };
    }

    if (backup.storageType !== "localStorage") {
      return { valid: false, error: "Unsupported storage type." };
    }

    if (!Array.isArray(backup.entries)) {
      return { valid: false, error: "Backup entries must be an array." };
    }

    const seen = new Set();

    for (const entry of backup.entries) {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof entry.key !== "string" ||
        typeof entry.value !== "string"
      ) {
        return { valid: false, error: "Malformed backup entry." };
      }

      if (
        !belongsToProject(entry.key, projectId) ||
        SENSITIVE_KEY.test(entry.key)
      ) {
        return {
          valid: false,
          error: "Backup contains an invalid or restricted storage key.",
        };
      }

      if (seen.has(entry.key)) {
        return { valid: false, error: "Duplicate storage key detected." };
      }

      seen.add(entry.key);
    }

    return { valid: true, projectId };
  }

  function restoreBackup(backup, options = {}) {
    const validation = validateBackup(backup);

    if (!validation.valid) {
      return {
        success: false,
        restored: 0,
        error: validation.error,
      };
    }

    let requestedProject;

    try {
      requestedProject = normalizeProjectId(options.projectId);
    } catch {
      return {
        success: false,
        restored: 0,
        error: "A valid target project ID is required.",
      };
    }

    if (requestedProject !== validation.projectId) {
      return {
        success: false,
        restored: 0,
        error: "Backup belongs to a different project.",
      };
    }

    if (typeof options.confirm !== "function") {
      return {
        success: false,
        restored: 0,
        error: "Explicit restoration confirmation is required.",
      };
    }

    if (options.confirm(backup) !== true) {
      return {
        success: false,
        restored: 0,
        cancelled: true,
        error: "Restoration cancelled.",
      };
    }

    let storage;

    try {
      storage = getStorage(options.storage);
    } catch (error) {
      return { success: false, restored: 0, error: error.message };
    }

    const snapshot = new Map();

    try {
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);

        if (
          typeof key === "string" &&
          belongsToProject(key, requestedProject)
        ) {
          snapshot.set(key, storage.getItem(key));
        }
      }

      const incoming = new Map(
        backup.entries.map(entry => [entry.key, entry.value])
      );

      for (const key of snapshot.keys()) {
        if (!incoming.has(key)) {
          storage.removeItem(key);
        }
      }

      for (const [key, value] of incoming) {
        storage.setItem(key, value);
      }

      return {
        success: true,
        restored: incoming.size,
        projectId: requestedProject,
      };
    } catch (error) {
      try {
        for (let index = storage.length - 1; index >= 0; index--) {
          const key = storage.key(index);
          if (
            typeof key === "string" &&
            belongsToProject(key, requestedProject)
          ) {
            storage.removeItem(key);
          }
        }

        for (const [key, value] of snapshot) {
          storage.setItem(key, value);
        }
      } catch {
        return {
          success: false,
          restored: 0,
          error: "Restoration failed and rollback was incomplete.",
        };
      }

      return {
        success: false,
        restored: 0,
        error: `Restoration failed; previous data was recovered: ${error.message}`,
      };
    }
  }

  function downloadBackup(backup, filename) {
    const validation = validateBackup(backup);

    if (!validation.valid) {
      throw new Error(validation.error);
    }

    if (
      typeof document === "undefined" ||
      typeof Blob === "undefined" ||
      typeof URL === "undefined"
    ) {
      throw new Error("File downloads are unavailable in this environment.");
    }

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      filename || `${validation.projectId}-backup-${Date.now()}.json`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function parseBackup(text) {
    if (typeof text !== "string") {
      throw new TypeError("Backup file content must be text.");
    }

    let backup;

    try {
      backup = JSON.parse(text);
    } catch {
      throw new Error("Backup file contains malformed JSON.");
    }

    const validation = validateBackup(backup);

    if (!validation.valid) {
      throw new Error(validation.error);
    }

    return backup;
  }

  return {
    FORMAT,
    VERSION,
    exportBackup,
    validateBackup,
    restoreBackup,
    downloadBackup,
    parseBackup,
  };
});
