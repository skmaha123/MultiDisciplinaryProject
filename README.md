# Interdisciplinary CEP Projects & Internships — RUAS FET

Portal for 3rd-year B.Tech interdisciplinary Complex Engineering Problem (CEP) projects and 8-week internships across Mechanical, Aerospace, Civil, CSE, ECE, EEE and Science.

| Tab | Who | What |
|---|---|---|
| Projects | Everyone | Metro map and catalogue of 16 projects, full briefs with WP1–WP7 justification, team finder, CEP idea checker, 14-week plan, PO1–PO11 (NBA Tier-I, GAPC v4.0) and rubric |
| Register | Team lead | Choose the project (first and second choice) and start immediately |
| My team | Students | Research notebook (objectives, literature review, methodology, simulation with runs and parameter sweeps, results, validation against reference data, prediction with uncertainty, conclusion) that compiles a downloadable report (.html / .doc). Also: project-specific task plan for M1–M7, requirements conflict matrix (M2), starter engineering model for the chosen project (M3), milestone submissions, logbook, mentor feedback and marks |
| Mentor desk | Faculty mentors | Accept or return milestones, score the rubric at Review 1, Review 2 and Final (weighted 20 : 30 : 50) |
| Coordinator | Coordinator | Confirm or change each team's project (cap per project), assign mentors, task and milestone progress, PO attainment, CSV export |

## Files
- `index.html` — the portal
- `shim.js` — sign-in and data adapter (talks to the Apps Script backend, or to the browser in demo mode)
- `config.js` — the only file you edit: the backend URL
- `apps-script/Code.gs` — backend for Google Sheets (not served by GitHub; paste it into Apps Script)

## 1. Set up the shared backend (Google Sheets, about 10 minutes)
1. Create a new Google Sheet, e.g. **CEP Portal Data**, in the institutional Google account that should own the data.
2. In the sheet: **Extensions → Apps Script**. Delete the sample code, paste all of `apps-script/Code.gs`, and save.
3. At the top of the script, change `COORD_CODE` and `MENTOR_CODE` to your own access codes. Share the mentor code only with faculty, and keep the coordinator code to yourself.
4. **Deploy → New deployment → Select type: Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, approve the permissions, and copy the **Web app URL** (ends in `/exec`).
5. Open `config.js` and paste the URL into `API: "…"`.

The sheet gets two tabs automatically: `data` (registrations, allocations, submissions, reviews, notebooks) and `people` (names, roles and hashed PINs).
If you edit `Code.gs` later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## 2. Publish on GitHub Pages
1. Create a public repository, e.g. `cep-portal`, and upload `index.html`, `shim.js`, `config.js` and this README (the `apps-script` folder is optional).
2. **Settings → Pages → Deploy from a branch → main / (root) → Save.**
3. The portal is live at `https://<username>.github.io/cep-portal/` after about a minute.

Direct project links work, e.g. `…/cep-portal/#p-agri-uav`. Other views: `#register`, `#workspace`, `#mentor-desk`, `#coordinator`.

## 3. Roll-out order
1. You sign in as **Coordinator** with the coordinator code.
2. Faculty sign in once as **Faculty mentor** with the mentor code, so you can find them by name.
3. Team leads sign in as **Student** and register their teams.
4. Teams start work at once on their first choice; other members sign in and join their team on **My team**.
5. You confirm projects and assign mentors on the **Coordinator** tab (mentors see teams once assigned).

Everyone signs in with name, email and a 4–8 digit PIN chosen the first time. To reset a forgotten PIN, open Apps Script, run `resetPin("student@email")` from the editor, and the person chooses a new PIN at next sign-in.

## Demo mode
With `API` left empty, the portal runs in demo mode: everything is saved in the visitor's browser only (banner at the top). Demo access codes are `dean` and `mentor` (set in `config.js`). Use it to try the full flow before setting up the backend.

## Notes
- Sign-in uses email + PIN; it is not single sign-on. Anyone who knows a person's email and PIN can act as them, so ask students not to share PINs.
- The data URL can be read by anyone who has it, including marks. Each team's screen shows only its own marks, but do not put confidential remarks in comments.
- Students submit links (Drive, OneDrive, GitHub), not files.
- Google Apps Script quotas comfortably cover a cohort of a few hundred students; pages refresh every 15 seconds.
