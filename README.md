# Reports Dashboard

Professional dashboard and statistics portal for Excel-based reporting.

## Included

- Dedicated `reports.html` page with:
  - Dynamic report filters
  - KPI cards
  - Statistics list (total, average, min, max)
  - Charts and filtered table
  - CSV export for the statistics list
- `settings.html` page with:
  - General website settings
  - Unlimited custom settings (key/value)
  - Multi-file Excel source management and active-source switching
- Branding inspired by the provided logo (gold + charcoal visual style)
- Imported files:
  - `data/XL1.xlsx`
  - `templates/PPT1.pptx` ... `templates/PPT4.pptx`

## How to use

1. Start a local server from this folder:
   - `powershell -ExecutionPolicy Bypass -File .\start-server.ps1 -Port 8080`
2. Open [http://localhost:8080](http://localhost:8080), then go to `Reports` and `Settings`.
3. In `Settings`, import one or more Excel files and set one as active.
4. In `Reports`, select source + worksheet and apply filters.
5. Export the statistics list as CSV when needed.

## Note

This project uses browser-side Excel parsing and chart libraries from CDN.
