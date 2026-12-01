# Rebuilding the deliverables

Use the root npm workspace. After `npm ci`, run `npm run test:browser`, then `npm run documents`. A Chromium-based browser is needed; Windows uses Edge. This exports PDFs from self-contained HTML with embedded local fonts, checks page overflow, then uses PDF.js to render the actual PDFs and extract their text. Review the montages in `.work/document-preview` after edits.

The source identity is in `scripts/documents/identity.json`. No instructor name is included. Report content is in content.mjs; the separate bilingual study guide is in study.mjs. Architecture/database sections share the same objects in their standalone PDFs and final report. The data dictionary is generated from the migrated test schema.

The PowerPoint is a native editable deck, not slide screenshots. On Windows with Microsoft PowerPoint installed:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/documents/build-powerpoint.ps1
```

This saves and reopens Presentation.pptx, checks text/bounds and exports slide PNGs under `.work/powerpoint-preview`. Content and speaker notes are in slides.mjs and the generated Presentation_Content.json. Rebuild PDFs first so the screenshots and presentation content exist.

Final deliverables are in `deliverables/submission` and `deliverables/study`; editable HTML, SVG, slide JSON and verification evidence are in `deliverables/sources`.
