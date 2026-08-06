# Supermarket QR Vehicle Logger

This is a simple prototype for a QR-based vehicle entry and exit logging system.

## What it does
- scans QR codes using the browser camera
- records vehicle plate identifiers
- marks entry and departure times automatically
- stores records in browser storage for later review
- exports data to CSV

## Files
- `index.html` — app UI
- `styles.css` — clean dark interface
- `app.js` — QR scanning and record management

## How to run
Open `index.html` in a browser that supports camera access and the `BarcodeDetector` API.

If you are running the app from this workspace, you can also start a local server and open it in a browser:

```bash
cd /workspaces/Supermarket
python3 -m http.server 42515
```

Then open:

`http://127.0.0.1:42515`

### Login credentials
- ID number: `123456`
- PIN: `0000`

> If your browser does not support camera-based QR scanning, use the manual plate entry form.
