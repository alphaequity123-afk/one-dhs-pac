# Moving a course from the application into Articulate 360 (Rise)

Template built from the first course moved, the DHS Equity Analysis Toolkit (December 21, 2026). Use it for every later course.

## 1. Pick the course (owner decides)
The owner names the course. Find it in the application by its title or cover image.

## 2. Make the course file
- Source: the course's own data in the application (for the toolkit: `public/equity-toolkit-player/course-data.js`; for catalog courses: `data/kb/source/course-lesson-blocks.json.gz`).
- Build one Word file: title, cover image, summary, description, outcomes, then each lesson in order with every block: text, pictures (with their descriptions), statements, quotes, tabs and accordions, flashcards, process steps, numbered lists, two-column text, scenarios (setup, every line of dialogue, the question, each option with ✓ for correct and its feedback), knowledge checks (✓ correct, feedback for right and wrong), sorting activities (each card and its category), "Use it at work" prompts, and sources.
- Pictures: JPEG at about 1400 px wide, saved with a standard encoder (python-docx rejects some ffmpeg JPEGs).
- Owner rules apply: no owner or staff names, no checked dates, no "pilot" or "fictional", no working-group name, no privacy or sign-in lines, no IT mentions, voluntary wording.

## 3. Get it onto the owner's computer
Push the file to the `articulate-packages` branch of the public repository and download it on the owner's computer with `curl.exe` from `raw.githubusercontent.com` into `Documents\Cowork\Articulate`. No one has to click anything.

## 4. Build it in Articulate 360 AI
1. Open `360.articulate.com` (Dashboard), choose **Course**.
2. In the box, type the instruction (below), then the paperclip, **Click to upload**, choose the Word file. Wait for "File attached."
3. Press **Let's go**. Articulate drafts course details, then the outline.
4. Check the outline against the application: same number of lessons, same order, same titles.
5. **Course content options:** Text and interactive content; AI images OFF; final quiz OFF (the course's own knowledge check lesson stays). Press **Create course draft**. All lessons generate in about 4 minutes.

Instruction text used:
> Build this course from the attached document, the [course name] course. Keep all [N] lessons in the same order with their titles. Use the wording, scenarios, knowledge checks with their answers and feedback, sorting activities, flashcards and sources exactly as written. Use the cover image [describe it] as the course cover. Audience: DHS staff and leaders.

## 5. Fix what Articulate changes, every time
- **Title:** Articulate renames the course. Set it back to the application's title.
- **Author:** click the author name under the title, choose **Hide Author**. Learners then see no author line ("Author Hidden" shows only in the editor).
- **Description:** Articulate writes a sales-style description. Replace it with the application's summary and description.
- **Cover:** Articulate picks a stock photo. Replace it with the application's cover image (downloaded to `Documents\Cowork\Articulate`).
- **Lesson wording:** Articulate's AI rewrites lesson text in its own words even when told not to. Decision pending with the owner: rebuild lessons with the exact wording, or keep the AI version.
- Check in **Preview** before finishing.

## 6. Pitfalls met in the first run
- Typing must only happen with Chrome in front; check the front window before every keystroke.
- Opening a page in a new tab (Articulate's tips link to the community site) moves the click target; close stray tabs with Ctrl+W.
- A screen click can land on the thumbs-down feedback button near "Course content options"; close that box without submitting.
- Select-all (Ctrl+A) outside a text field selects the whole page; click into the field first, or triple-click a paragraph to select it.

## 7. Delivery
The owner's choice: finished courses play inside the application. Publish from Rise as Web (or SCORM), then host the export in the application at `/learn/articulate/<course>/`.
