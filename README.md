# Planner Training Program: Week 1

An interactive training page for new maintenance planners in a feed mill, covering the process lessons, the plant mapping exam, the layman's terms exam, the spare parts exam and CMMS orientation.

Accounts and saved progress live in **one Google Sheet** that you own. The website runs on **GitHub Pages**.

```
GitHub Pages website  ──►  Google Apps Script (in your sheet)  ──►  Google Sheet tabs
(index.html + config.js)      sign-in, save, load                Users, Results, …
```

## Files

| File | What it is |
|---|---|
| `index.html` | The training page |
| `config.js` | Holds the link to your Google Sheet script; it's the only file you edit |
| `apps-script/Code.gs` | The script you paste into the Google Sheet |

## One-time setup (about 15 minutes)

### 1. Create the training sheet
1. Go to sheets.google.com and create a blank spreadsheet. Name it **Planner Training**.
2. Click **Extensions → Apps Script**.
3. Delete everything in the editor, paste in all of `apps-script/Code.gs`, and click **Save**.
4. In the function dropdown at the top, choose **setup**, then click **Run**. Google asks you to authorize the script: choose your account, then **Advanced → Go to project → Allow**.
5. Go back to the sheet. You now have a **Users** tab and a **Results** tab. The other tabs are hidden because the website uses them.

### 2. Publish the script as a web app
1. In Apps Script, click **Deploy → New deployment**.
2. Click the gear icon and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy** and copy the **Web app URL**, which ends in `/exec`.
5. Paste that URL into `config.js`:
   ```js
   window.TRAINING_CONFIG = { api: "https://script.google.com/macros/s/XXXX/exec" };
   ```

> **Changed `Code.gs` later?** Go to **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same.

### 3. Create the accounts
In the **Users** tab, add one row per person:

| Username | Full name | Role | Password | Active |
|---|---|---|---|---|
| trainer | Your Name | trainer | (your password) | yes |
| juan | Juan Dela Cruz | trainee | (temporary password) | yes |

- **Change the first row** that setup created: replace `change-me-now` with your own password.
- **Role** is `trainer` or `trainee`. A trainer can see and mark everyone's work and edit the spare parts answer keys.
- **Active**: set it to `no` to lock someone out without deleting their work.
- **Forgotten password**: type a new one in the Password cell.

> Passwords are stored as plain text in this tab, so share the sheet with no one except the trainers. Use passwords made only for this training, not people's email or bank passwords.

### 4. Put the website on GitHub Pages
1. Upload `index.html`, `config.js`, `.nojekyll` and the `apps-script` folder to your repository.
2. In the repository, go to **Settings → Pages → Build and deployment**, then set **Source: Deploy from a branch**, **Branch: main**, **Folder: / (root)**, and **Save**.
3. After a minute, your site is live at `https://<your-username>.github.io/<repo-name>/`.

## Daily use

- **Trainees** open the site, sign in, and work through the lessons and exams. Their work saves to the sheet automatically ("All changes saved" at the top).
- **Trainer** signs in to see the **Trainee results** table. Click **Open** to view a trainee's map and answers, then:
  - Exam 1: tick "I walked this map on the floor" after checking the map on the floor.
  - Exam 2: tick **Correct** or **Not in our plant** for each machine.
  - Exam 3: enter your answer keys once with **Trainer: edit answer keys**; they apply to every trainee.
- The **Results** tab in the Google Sheet updates on every save, so you can sort, filter or print it from Sheets.
- **Printing**: in Exam 1, use **Print completed map** or **Print blank field sheet**, then choose your printer or **Save as PDF**.

## Things to know

- **Who can open the site:** the GitHub Pages site is public, so anyone with the link can open it, but they need a username and password from the Users tab to sign in and save anything.
- **Running without the sheet:** if `config.js` is left empty, the page runs without logins and saves only in that browser.
- **Sign-in length:** a sign-in stays valid for 30 days on that device. **Sign out** ends it.
