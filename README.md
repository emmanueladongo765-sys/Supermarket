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

> If your browser does not support camera-based QR scanning, use the manual plate entry form.
