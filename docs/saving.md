# Saving PDFs

In the desktop app, **Save** (Cmd+S on Mac, Ctrl+S elsewhere) writes changes to the opened local PDF. **Save as…** (Cmd/Ctrl+Shift+S) chooses another destination and uses that destination for subsequent saves.

Documents without a known disk destination, including samples, URL imports and legacy cached Recent documents without a destination, ask for a destination on their first save. Cancelling that dialog leaves edits unsaved. The browser version retains its download behavior.

The desktop writes a temporary file in the same directory, flushes it, then renames it over the destination. Failure leaves the unsaved indicator in place. If a previously opened target has changed outside Folio, saving stops and asks the user to use Save as. Read-only locations report an error; use Save as to choose a writable folder.

This is explicit saving, not automatic saving. Existing local annotations/history behavior remains separate from saving PDF bytes.

Verification: `node --test scripts/test-document-save.cjs` and `node scripts/test-save-ui.mjs` cover repeated writes without a dialog, first destination, Save as, cancellation, external changes and invalid PDF data. The main smoke suite exports its fixtures using Save as.

Opened file destinations now persist across app restarts. Recent entries with a saved destination reload the current disk PDF. Legacy cache entries created before destination tracking must be opened once from Finder or the file picker to establish their original location. `node scripts/test-save-reopen.mjs` checks file-picker, restart and Finder launch paths in hidden Electron.
