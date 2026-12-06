# SC-053 pkg-12: Giggle Garden (K11 build, branding removed), 6 Dec 2026, authored by Coco
Same as pkg-11 except the home footer now reads "Nothing is collected" (the "Made by ..." text is removed). One-string change, per client ruling: no branding unprompted.
- jobs/SC-053/game/index-12.html -> index.html (base64 once)
- jobs/SC-053/pkg-12/manifest.webmanifest.b64 -> manifest.webmanifest (unchanged)
- jobs/SC-053/pkg-12/sw.js.b64 -> sw.js (cache giggle-garden-v5)
sha256 of decoded files: jobs/SC-053/k12/sha.txt. Publish as a NEW unlisted folder; K11, K10, K9 stay as rollback. Publishing goes through main's promo agent.
Gates: re-ran the 11f gate on the decoded build (plink on fill only, peak 0.10, muted when Sound off, reduced motion, nav, four pages, delete, no overflow, 0 errors) plus a served-site check (SW v5 active, offline OK). ev/pkg-12-home.png.
