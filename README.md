# AppTrack

Track internship applications, deadlines and follow-ups. Data stays in your browser.

## Features
- Board and table views, search, and quick stage changes
- Reminders for deadlines within 7 days and applications quiet for 14 days
- Response and interview rates
- CSV import and export (protected against spreadsheet formulas) and JSON backup
- Sample data to try it out

## Run it
```bash
npm install
npm run dev
```
`npm test` runs the tests. `npm run build` writes a static site to `dist/`.

## Limits
Data is stored in `localStorage`, so it does not sync between devices and clearing site data removes it. Export a backup now and then.
