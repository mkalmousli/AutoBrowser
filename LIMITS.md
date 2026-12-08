## Limits

Firefox (140+) has no debugger API: clicks and typing are always simulated, and `key`, `hover`,
`upload`, `pdf`, `dialog`, console and network logs are unavailable. Screenshots work on hidden
tabs. A new agent window may take focus for a moment. From source, reinstall the add-on after
changes.

The debugger cannot share a tab with DevTools. Logs start at `page.attach`.
Uploads skip cross-origin frames; full-page shots stop at 16000 px; rotated frames may be misplaced.
