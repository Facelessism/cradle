# Cradle Storage Backup and Recovery

## Overview

Cradle Storage Backup provides versioned JSON export and import for project-specific browser LocalStorage data.

Version 1 supports LocalStorage only. It does not back up IndexedDB, cookies, sessionStorage, browser cache, or files stored outside LocalStorage.

## Backup format

A version 1 backup has this structure:

- `format`: `cradle-storage-backup`
- `version`: `1`
- `projectId`: the Cradle project slug
- `createdAt`: ISO 8601 creation timestamp
- `storageType`: `localStorage`
- `entries`: an array of `{ key, value }` records

Backups with malformed fields, unsupported versions, duplicate keys, invalid project IDs, unsupported storage types, or keys belonging to another project are rejected.

## JavaScript API

Import `src/utils/storage-backup.js` in supported environments.

- `exportBackup(projectId, storage, now)` creates a project-scoped backup.
- `validateBackup(backup, expectedProjectId)` validates backup data.
- `parseBackup(json, expectedProjectId)` parses and validates JSON.
- `restoreBackup(backup, options)` restores validated data.
- `downloadBackup(backup, filename)` downloads a JSON backup.

Restoration requires an explicit confirmation callback. The requested project ID must match the backup project ID. Existing keys belonging to that project are replaced by the backup contents; unrelated project keys are left untouched.

## Project namespace identification

The utility uses Cradle project namespace identification when available. When it is unavailable, it uses conservative project-specific `cradle_`, `cradle:`, and `cradle-` key conventions.

Unscoped generic keys such as `theme` are not automatically included. Legacy or custom namespaces that cannot be identified safely may be omitted.

Credential-like keys, including keys that appear to contain tokens, passwords, secrets, API keys, credentials, cookies, or authorization data, are excluded.

## Limitations and safety

- Version 1 backs up LocalStorage only.
- IndexedDB data, including the shared `CradleDB` registry, is not included.
- Browser storage quotas and browser privacy settings may affect export and restore.
- Backups may contain personal project data. Store downloaded backup files securely.
- Importing a backup replaces the selected project's current namespaced data. Review the backup and confirm before restoring.
