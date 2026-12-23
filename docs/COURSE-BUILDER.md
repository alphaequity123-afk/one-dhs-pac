# Course Builder

Course Builder is an application for a Windows computer. You write a course in it, see the course as a learner will
see it, and publish it as files you can hand to other people or put into a learning system.

It is an application of its own. It is not a page of One DSD or One DHS, and neither website has a builder in it.

- It works with no internet connection. It sends nothing and fetches nothing: no account, no sign-in, no check for
  updates, and no record of how it is used.
- Your courses are ordinary files in a folder on your own computer.
- The courses it makes are voluntary learning. Nothing about a learner is kept: no scores, no locks, and no step a
  person must pass to go on.
- Everything in it works by keyboard and with a screen reader, and the text can be made larger.

This guide is for the person who uses Course Builder. Two other notes go deeper:
[COURSE-BUILDER-REFERENCE.md](COURSE-BUILDER-REFERENCE.md) describes every screen and kind of block, and
[COURSE-BUILDER-DESKTOP.md](COURSE-BUILDER-DESKTOP.md) is the engineering note.

## Writing a course

Course Builder opens at **Your courses**. From there you can:

- **Start a new course.** Give it a title. You can begin with one blank lesson or with a starting pattern.
- **Open a course file.** A course file saved from Course Builder is added to your courses. It never takes the place
  of another course unless you say so.
- **Open the Equity Analysis Toolkit course.** A copy of that course, which comes with Course Builder, is added to
  your courses for you to read or change. The course in One DSD stays as it is.

A course is a list of lessons, and each lesson is built from blocks: text, photographs, recordings, cards, tables,
charts, questions with feedback, and more. You can use the photographs and recordings that come with Course Builder
or add your own. A photograph of your own is placed only once you have written a description of it for people who
cannot see it.

While you write:

- **Preview** shows the course as a learner sees it, at desktop, tablet and phone width. Recordings, cards and
  questions work there as they do for a learner. A download link saves its file only in the published course; in the
  preview it says so.
- **Checks** lists anything to put right, and takes you to each place.
- **Undo** and **Redo** step back and forward through your changes.
- **Versions** keeps the course as it is now, so you can return to it later. Versions are also kept for you before a
  restore and once on each day you change the course.
- **Notes** are for authors only. No learner sees one.
- **View** in the menu makes the text larger or smaller (Ctrl and plus, Ctrl and minus, Ctrl and 0 for the actual
  size). Course Builder remembers the size you chose.

You do not save. Each change is kept a moment after you make it, when you close the course, and before the window
closes.

If a change cannot be kept, for example because the disk is full or the courses folder cannot be reached, Course
Builder says so at once under the course's title: "The changes to this course are not kept yet". It never says a
course is kept when it is not. While that line shows:

- Course Builder keeps trying, and the line goes away when the course is kept.
- The course stays open. **Close this course** does not close it, so nothing you wrote is put away unkept.
- **Download the course file** saves the course somewhere else of your choosing, for example on another drive.
- If you close Course Builder anyway, it asks first. It sets a copy of the course aside on the computer, and offers
  that copy back at the top of **Your courses** the next time it opens.

## Where your courses are kept

In a folder named `Course Builder` inside your Documents folder, unless you move it. **File, Where courses are kept**
shows the folder, opens it, and can move your courses to another place.

```
Course Builder
  Courses
    <one folder for each course>     the course, its kept versions, and the files you added to it
  Published
    <the course's name>              the three files made when you published it
```

They are ordinary files. To back your courses up, copy the `Course Builder` folder. To take one course to another
computer, use **Download the course file** and open that file in Course Builder there.

If your Documents folder is inside OneDrive, that is fine. Each file is written whole or not at all, so a crash or a
power cut leaves the last good copy of your course, never half of one. Two things help with OneDrive:

- In File Explorer, right-click the `Course Builder` folder and choose **Always keep on this device**. OneDrive can
  otherwise keep a file online only, and a course kept that way cannot be opened while the computer is offline.
  Course Builder then lists it as a course that could not be read just now, leaves its file exactly as it is, and
  offers **Try again**. It never shows such a course as empty.
- If OneDrive makes a second copy of a course's file (a "conflicted copy"), Course Builder finds it, says so on
  **Your courses** and in the course's **Versions**, and can keep it there as a version, so neither copy is lost.

If the folder is not where it was when Course Builder starts, for example on a drive that is not connected, Course
Builder does not make a new, empty one in its place. It says where your courses were kept and asks: look again once
the drive is back, choose the folder your courses are in now, or start with an empty folder. The same happens if
Windows moves your Documents folder, for example when OneDrive starts keeping it: Course Builder offers to go on
using the folder it used last time.

Installing, updating and removing Course Builder never touch this folder. Do not keep courses inside the folder
Course Builder itself is installed in: an update replaces everything there. Course Builder does not let you choose
that folder, and the installer stops, changing nothing, if it finds courses in it.

## Publishing, and what each file is for

When a course is ready, choose **Publish**. Anything that would stop a published course from working is listed first,
each with a button that takes you to it. Then **Publish** writes three files into
`Course Builder\Published\<the course's name>`, or into a folder you pick with **Choose another folder**. **Open the
folder** shows them.

| File | What it is | What to do with it |
| --- | --- | --- |
| `<name>-web.zip` | The web copy: the whole course as a small website. | Unzip it and open `index.html` in a browser to read the course. To share it, put the unzipped files on any web server or shared drive. |
| `<name>-scorm12.zip` | The TrainLink file (SCORM 1.2). | Add it to a learning system such as TrainLink as it is. Do not unzip it. |
| `<name>.course.json` | The course file: the whole course, with your own photographs, recordings and documents inside it. | Keep it. It opens in Course Builder again on any computer, with everything in the course. One DSD and One DHS cannot show a course from this file as a page yet (see the next section). |

In a learning system, the course reports that a person has completed it when they have finished every lesson. No
score is sent. In TrainLink, set the course to be complete when its status is completed, with no mastery score.

Each course says which application it is for, One DSD or One DHS, in **Course details**. The web copy and the
TrainLink file carry that application's header.

## Bringing a course into One DSD, One DHS or another platform

What works today, and what does not yet:

**A learning system (TrainLink, or any other that takes SCORM 1.2).** Upload `<name>-scorm12.zip` as it is. Nothing
else is needed. Try each new course on a test course in the learning system before people use it: Course Builder's
own tests use a stand-in for a learning system, not TrainLink itself.

**A web address or a shared folder.** Unzip `<name>-web.zip` and put the files there. Whoever opens `index.html` has
the whole course, with nothing to install.

**One DSD or One DHS, as a page of the website.** Not yet, without work in the websites' code.

- Someone who maintains the websites can take in the course file with one command in the code,
  `npm run course:add -- path/to/<name>.course.json`, and release the website. The website then holds the course and
  its files.
- But no page shows an added course yet. Today only the Equity Analysis Toolkit course has a page. One DSD's course
  player can play a course made in Course Builder; a page that offers it has still to be built. One DHS keeps an
  older copy of the player that cannot play one, so a page there would have to use the shared player.
- What is missing is in the websites, not in Course Builder: a page that plays any added course by its name, and a
  way to add a course file to a website without building it again.

Until that is built, the way to offer a Course Builder course to people is the web copy or the TrainLink file.

## Installing Course Builder on Windows

You need a Windows computer and an internet connection for the first install only. You do not need administrator
rights.

Course Builder arrives as a folder of five files:

| File | What it is |
| --- | --- |
| `course-builder-app-<version>.zip` | Course Builder itself. |
| `course-builder-app-<version>.zip.sha256` | A fingerprint (SHA-256) of that file, for a check that it is not damaged. |
| `install-course-builder.ps1` | The installer. It also updates. |
| `uninstall-course-builder.ps1` | Removes Course Builder. |
| `INSTALL.txt` | The steps below, with the exact line to paste for this version. |

Steps:

1. Put the five files together in one folder, for example in Downloads.
2. Open that folder in File Explorer. Click the address bar at the top, type `powershell`, and press Enter. A
   PowerShell window opens in that folder.
3. Open `INSTALL.txt`, copy the install line from it, paste it into the PowerShell window, and press Enter. It looks
   like this:

   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File ".\install-course-builder.ps1" -Payload ".\course-builder-app-<version>.zip" -PayloadSha256 "<fingerprint>"
   ```

4. Read what it prints. It ends by saying that Course Builder is installed, and where.
5. Start Course Builder from its shortcut on the Desktop or in the Start menu.

The long row of letters and numbers at the end of the install line is the fingerprint of the application's file. The
installer checks the file against it before it installs anything, and installs nothing without it. Use the line as
it is written in the `INSTALL.txt` you were given. If you were also told the fingerprint another way, for example
read out or in a separate message, compare the two: that is what shows the files are the ones meant for you.

If an install or an update is interrupted, for example the window is closed or the computer goes to sleep, the
shortcuts can stop opening Course Builder. Nothing is lost. Run the install line again: it puts back the copy you
had, says so, and then installs.

What the installer does, and all it does:

- Course Builder runs on Electron, the same free engine many desktop applications are built on. The installer
  downloads one named version of it (about 160 MB) from the Electron project's own release page, and checks the file
  against a fingerprint written inside the installer before using it. It keeps that file, so an update does not
  download it again.
- It builds the new copy in a folder of its own and puts it in place only when it is complete.
- It installs into `Programs\Course Builder` in your own local application data folder
  (`%LOCALAPPDATA%\Programs\Course Builder`), and makes two shortcuts named Course Builder: on the Desktop and in the
  Start menu.
- It changes nothing else on the computer, and never touches your courses.

If Course Builder is open, the installer says so and stops. If the download does not work, `INSTALL.txt` says how to
fetch the file in a browser and hand it to the installer.

### Checking that the installed copy works

Course Builder can check itself. It writes a small course, keeps a version, changes the course, restores the version,
publishes the three files, opens the course again from disk and compares it. It does this in a new folder of its own,
shows no window, and does not touch your courses. `INSTALL.txt` has the three lines to paste. The check ends with code
0 when every step passed and writes a report, `self-check.json`, that lists each step with a plain reason, the versions
it ran on, how long it took, and how many times it used or asked the network, which must be 0.

## Updating

Course Builder never updates itself and never looks for an update. To update, close Course Builder and install the
new files exactly as above. The copy you have is replaced only when the new one is complete, so if anything goes
wrong the copy you had still works. Your courses and your settings stay as they are.

## Removing Course Builder

Close Course Builder. In a PowerShell window opened in the folder that holds the five files, paste:

```
powershell -NoProfile -ExecutionPolicy Bypass -File ".\uninstall-course-builder.ps1"
```

It removes the installed copy, the Electron file the installer kept, and the two shortcuts, and says what it removed.

It leaves two things alone, and says so:

- **Your courses.** They stay in `Documents\Course Builder`, or wherever you moved them. Delete that folder yourself
  only if you no longer want the courses.
- **Course Builder's own settings**, in `%APPDATA%\Course Builder`: the size of its window, the text size, and where
  your courses are kept. It holds a course only if Course Builder could not keep one when it last closed: that copy
  is in a folder named `Courses not kept` there, and the removal says so when it finds one. Otherwise you can delete
  the folder yourself.

If you installed into another folder with `-InstallTo`, give the same `-InstallTo` when you remove it.

## What Course Builder does not do

- It does not put a course on One DSD or One DHS by itself (see above).
- It does not answer learners' questions inside a course. No helper of that kind (an AI tutor) is built into Course
  Builder or into the courses it publishes, and there is no setting for one. It has not been built; it needs
  decisions first about what it would answer from and how it would be run.
- It has one look for each of the two applications, One DSD and One DHS, and no third look for a course that is for
  neither.

## For whoever makes the install files

In a copy of the code, with its tools installed (`npm ci`, then `npm ci --prefix desktop`):

```
npm run desktop:package
```

writes the five files into `desktop/out/`. The command prints the size of the payload and its fingerprint, and
`INSTALL.txt` is written with that fingerprint in its install line.
