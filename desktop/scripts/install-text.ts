/**
 * INSTALL.txt: the steps a person follows to install, check, update and remove a program, in plain words.
 *
 * The words are written here once, for Course Builder. Slide Builder's are these same words with the changes
 * scripts/windows-made.ts lists (installText), so a correction made here reaches both. scripts/package.mjs fills in
 * what belongs to one delivery: the program's file names, this payload's SHA-256, and the one Electron it runs on.
 */
export type Delivery = {
  /** The program's name, for the title: the rest of the words say Course Builder until they are made for another program. */
  name: string;
  version: string;
  /** The payload's file name, and its SHA-256. */
  payload: string;
  sha256: string;
  /** The install script and the uninstall script, by name. */
  scripts: readonly [string, string];
  /** The one Electron the installer installs: its version, where it is downloaded from, and its SHA-256. */
  electron: { version: string; url: string; sha256: string };
};

export function installWords(to: Delivery): string {
  const title = `${to.name} ${to.version} for Windows`;
  return `${title}
${"=".repeat(title.length)}

What is in this folder
  ${to.payload.padEnd(42)}Course Builder itself: the application's own files.
  ${`${to.payload}.sha256`.padEnd(42)}The SHA-256 of that file, for a check that it is not damaged.
  ${to.scripts[0].padEnd(42)}Installs Course Builder, or updates a copy that is already installed.
  ${to.scripts[1].padEnd(42)}Removes it.
  ${"INSTALL.txt".padEnd(42)}This file.

Course Builder runs on Electron ${to.electron.version}. The installer downloads that one file (about 160 MB) once, from the
Electron project's own release page, and checks it before using it:
  ${to.electron.url}
  SHA-256 ${to.electron.sha256}

You do not need administrator rights. Nothing here touches the folder your courses are kept in.

To install
  1. Put the files of this folder together in one folder on the computer, for example in Downloads.
  2. Open that folder in File Explorer. Click the address bar at the top, type  powershell  and press Enter.
     A PowerShell window opens in that folder.
  3. Copy this line, paste it into the PowerShell window, and press Enter:

powershell -NoProfile -ExecutionPolicy Bypass -File ".\\${to.scripts[0]}" -Payload ".\\${to.payload}" -PayloadSha256 "${to.sha256}"

  4. Read what it prints. It ends by saying that Course Builder ${to.version} is installed, and where.
  5. Start Course Builder from its shortcut on the Desktop or in the Start menu.

  The long row of letters and numbers at the end of that line is the SHA-256 of the application's file. The
  installer checks the file against it before it installs anything, and installs nothing without it. Use the line as
  it is written here, in the INSTALL.txt that was given to you with the files.

To check that the installed copy works
  Course Builder can check itself. It writes a small course, keeps a version of it, publishes it and opens it again,
  in a new folder of its own. It shows no window and does not touch your courses. Paste these three lines, one at a
  time, pressing Enter after each:

$check = Join-Path $env:TEMP ("course-builder-check-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
$run = Start-Process -FilePath "$env:LOCALAPPDATA\\Programs\\Course Builder\\Course Builder.exe" -ArgumentList "--self-check", ('"' + $check + '"') -Wait -PassThru
"Code " + $run.ExitCode + ". The report is " + (Join-Path $check "self-check.json")

  Code 0 means every step passed. The report is a text file that lists each step and why it passed or did not. The
  folder it is in can be deleted afterwards.

To update
  Close Course Builder. Then do the same as to install, with the new files. The copy you have is replaced only when
  the new one is complete, and the Electron file is not downloaded again unless the new version needs another one.

If an install or an update was interrupted
  If the PowerShell window was closed, or the computer went to sleep or lost power, while the install line was
  running, the shortcuts can stop opening Course Builder. Nothing is lost. Run the install line again: it puts back
  the copy you had before it does anything else, says so, and then installs. Your courses are not part of this.

To remove
  Close Course Builder, then paste this line and press Enter:

powershell -NoProfile -ExecutionPolicy Bypass -File ".\\${to.scripts[1]}"

  It removes the installed copy, the kept Electron file and the two shortcuts. Your courses stay where they are.

Never keep courses in the folder Course Builder is installed in
  An update or a removal replaces everything in that folder. Course Builder does not let you choose it as the place
  for courses, and the install and remove lines stop, changing nothing, if they find a folder named Courses or
  Published in it. They then say where those folders are, so you can move them first.

If you want it in another folder
  Add  -InstallTo "<the folder>"  to the install line, and the same to the remove line. Not the folder your courses
  are kept in (Documents\\Course Builder), and not a folder inside it: the installer refuses those.

If the download does not work
  Download the file at the address above in a browser. Then add  -Runtime "<where you saved it>"  to the install line.

Where things are
  Course Builder       %LOCALAPPDATA%\\Programs\\Course Builder
  The Electron file    %LOCALAPPDATA%\\Programs\\Course Builder runtime
  Your courses         Documents\\Course Builder, unless you chose another place in Course Builder
  Its own data         %APPDATA%\\Course Builder  (the size of its window and where your courses are kept; and,
                       in "Courses not kept", a copy of a course it could not keep when it last closed, if any)
`;
}
