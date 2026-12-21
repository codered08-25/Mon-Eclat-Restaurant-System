# GitHub upload procedure

Repository: https://github.com/codered08-25/Mon-Eclat-Restaurant-System

Use a fresh clone and keep your working system untouched. The name assigned to this package is Member-3-Customer-Kiosk.

1. Extract the recovery ZIP on a computer with Git installed.
2. Open PowerShell in a different directory and clone the group repository:

```powershell
git clone https://github.com/codered08-25/Mon-Eclat-Restaurant-System.git
cd Mon-Eclat-Restaurant-System
git remote -v
git status --short
git branch --show-current
```

3. Inspect whether the assigned folder already exists:

```powershell
Get-ChildItem Member-3-Customer-Kiosk -Force -ErrorAction SilentlyContinue
```

If the folder contains a teammate's existing implementation, stop. Compare it with the recovered package before replacing anything. Otherwise copy the extracted Member-3-Customer-Kiosk folder into the clone. Do not copy to other folders.

4. Inspect file names and ensure no credentials or unnecessary files are included:

```powershell
Get-ChildItem Member-3-Customer-Kiosk -Force -Recurse -File |
  Where-Object { $_.Name -eq '.env' -or $_.Name -match '\.(pem|key|bak|backup)$' -or $_.FullName -match 'node_modules' }
git status --short
git add -- Member-3-Customer-Kiosk/
git diff --cached --name-only
git diff --cached --stat
git diff --cached -- Member-3-Customer-Kiosk/
```

The staged file list must contain only Member-3-Customer-Kiosk paths. Inspect the diff for real credentials, access tokens and personal data before committing. Evidence must be reviewed visually as well. If the initial file check reports real .env files or node_modules, remove them from the upload copy only before staging. Never upload confidential files.

5. If the staged diff is correct, commit:

```powershell
git commit -m "Add Member 3 customer kiosk recovery package"
git pull --rebase origin main
```

If a rebase conflict occurs, stop and coordinate with the group. Do not force push or modify other members' folders. For an unwanted rebase use git rebase --abort.

6. Check the commit and push only after successful rebase:

```powershell
git status
git show --stat --oneline HEAD
git push origin main
```

7. Verify the GitHub repository displays the assigned folder and its README. Do not commit actual .env or node_modules. If there is an authentication problem, sign in through Git Credential Manager or GitHub's official flow. Never paste an access token into a shared chat or source file.
