# Articulate Rise 360 — Practical Reference (December 2026)

Built from Articulate's official Rise 360 user guide (articulatesupport.com), the Rise 360 Version History (last entry Dec 18, 2026) and the Labs forum post on Block Defaults. Written for two readers: an AI agent that operates Rise by clicking its web UI in Chrome, and a course owner who is not technical.

**How to read this**
- **Bold** = the exact name of a button, menu, tab or toggle as Rise shows it.
- `A > B > C` = a menu path (click A, then B, then C).
- "**unverified**" = not stated in the official guides I read. Treat it as a hint and check it in the app.
- "**field note**" = seen while building a real course in this repo (see `ARTICULATE-PLAYBOOK.md`), not in official docs.
- "Standard license only" = needs a standard Articulate 360 AI license (not a Trial or a reduced seat).

Main index of all guides: https://www.articulatesupport.com/article/Rise-360-User-Guide

---

## 0. The editor at a glance (top toolbar, left to right)

| Item | What it does | Who can use it |
|---|---|---|
| Return to Library/Dashboard (top-left icon) | Back to library, or from the library to the dashboard | All |
| Title / lesson navigation | Shows the course or lesson title. Inside a lesson, click it to jump to another lesson or back to the outline | All |
| Language dropdown | Switch between languages of a translated course | All |
| **Snapshots** | Save and restore versions | Owner, Manager |
| Undo / Redo | Up to 50 steps (Ctrl/Cmd+Z, Ctrl/Cmd+Y). History resets when you leave a lesson or reload. The custom block editor has its own history | All |
| **Labs** | Turn experimental features on or off (the number of available experiments shows next to the icon) | Creators |
| View Review Comments | Review 360 comments panel | All |
| **Theme** | Brand, layout style, cover page, navigation, lesson headers, colors, fonts, blocks | Owner, Manager |
| **Settings** (gear) | Tabs: **Source Content**, **AI Tutor**, **Translations**, **Labels**, **Collaborators** | Owner, Manager |
| **Manage blocks** | Sidebar for bulk move, duplicate, style, copy and delete of blocks (inside a lesson) | All |
| **Collaborate** | Add or remove collaborators | Owner, Manager |
| **Review** | Publish to Review 360 | All |
| **Translate** | Translate into 80+ languages | Owner, Manager |
| **Publish** | Quick Share, LMS, Web, PDF, Reach 360 and more. A dot shows when there are unpublished changes | Owner, Manager |
| **Update content** (pencil with a sparkle) | AI find-and-replace and rewrite across the whole course | All |
| **Preview** | Preview as a learner, on desktop, tablet or phone | All |

Inside a lesson there is a **blocks shortcut bar** at the bottom (for example **Text**, **Image**, **AI Block**, **AI Image**, **AI Audio**, **Video**, **Flashcards**, **Sorting**, **All Blocks** / **Block Library**). Hover between two blocks to get the **insert block (+)** icon, which opens the block library.

Every block has two floating toolbars when you hover over it:
- **Left toolbar:** **Content** (pencil: edit content in a sidebar or full screen), **Style** (background), **Format** (padding, width and block-specific options), **AI Block Tools** (sparkle), and a **block type selector** to switch variants (for example Accordion ↔ Tabs, or one list style to another).
- **Right toolbar:** **Move up**, **Move down**, **Duplicate**, **Delete**, **More (…)** → **Copy link to block**.

Sources: https://www.articulatesupport.com/article/Articulate-360-AI-Navigating-the-Top-Toolbar · https://www.articulatesupport.com/article/Rise-360-Manage-Block-Settings · https://www.articulatesupport.com/article/Articulate-360-AI-Undoing-and-Redoing-Actions

---

## 1. Course structure

### Create
- Dashboard: select **Course** and follow the AI prompt flow, or **Start from blank** → **Course**. In the Library, click **Create new** (with AI, or blank). Templates: the **Templates** option.
- **Microlearning** is a single scrolling page of blocks with no lessons and no quizzes. It is complete when the learner has viewed 100% of it. Navigation is **Continuous** or **Stepped** (`Theme > Navigation`). In Stepped mode, click **Connect** or **Disconnect** between two blocks to show them in the same step.

### Course overview (cover/outline page in the editor)
- **Logo:** added automatically if your default Brand has one.
- **Title:** up to 100 characters.
- **Author:** click the name to choose another collaborator or **Hide Author**. This can also be done per lesson.
- **Describe your course:** optional description. It appears on the cover above the outline.
- **Outline:** type a title in **Add a Lesson Title**. Press **Enter** for a lesson, or **Shift+Enter** for a section header.
  - Insert between two items: hover the divider line and click the **+**.
  - Reorder: drag sections and lessons up or down.
  - Rename: click the title and type. It saves immediately.
  - Delete: hover and click the trash icon. For a lesson that has content: **•••** > **Delete**.
  - **•••** > **Duplicate** (the copy appears directly below), **Copy to Another Course** (the copy goes to the bottom of the other course; click **View** to jump there), **Change Icon**.
- A course needs at least one lesson. There is no maximum.

### Lesson types (`Add content` on an empty lesson)
- **Blank Lesson**: blocks lesson.
- **Quiz**: graded quiz lesson (courses only).
- **Lesson templates**: prebuilt lessons on business topics.
- **Course summary**: AI-generated summary lesson.
- AI options: **Lesson > Generate lesson**, **Lesson > Magic import** (turn a PDF, Word or PowerPoint file into a lesson), **Quiz > Generate quiz**, **Quiz > Magic import**. See section 5.

### Quiz lessons
- Question types: **Multiple Choice**, **Multiple Response**, **Fill in the Blank** (up to 10 accepted answers, optional **Case sensitive**), **Matching** (up to 10 pairs; the left column shuffles). Paste a list of lines into an answer field to add several choices at once.
- Feedback options: **Any Response**, **Correct/Incorrect**, **By Choice** (multiple choice only).
- Quiz **Settings** (gear, top right of the quiz editor; settings apply to that quiz only):
  - **Quiz retries** (default: unlimited) · **Include in lesson count** · **Continue button style** (Next Lesson or Continue)
  - **Timer**: default 10 minutes. Show remaining, elapsed, or elapsed/total time. When time runs out the quiz is submitted automatically and unanswered questions count as wrong.
  - **Passing score**: default 80%. **Require passing score to continue**.
  - **Skip ahead if passed** → **If passed, skip to**, plus **Skip optional**. Turning this on also turns on Restrict Navigation.
  - **Randomize question order**, **Shuffle answer choices**, **Reveal answers** (Reveal all / Show selected / Hide all).
  - **Correct/Incorrect answer color**: set separately from the theme color.
- Question banks: `Settings`/library flow. Add questions to a bank from the question **More** menu. You can draw questions from a bank into knowledge checks or quizzes. Translating banks needs Articulate Localization.

### Navigation modes and completion (`Theme > Navigation`)
- **Free navigation (default)**: learners can open any lesson in any order.
- **Restrict Navigation** On: learners must take lessons in order. This also turns off search and marking lessons complete.
- Other toggles:
  - **Navigation** Off: learners see no outline and start from the cover only.
  - **Begin with sidebar open**
  - **Begin with sections expanded** (sidebar and compact menus)
  - **Search**
  - **Marking Lessons Complete** (quizzes can't be marked complete)
  - **Video Playback Speed** (0.25x–2x)
- `Buttons` tab: **Previous/Next Lesson Buttons** On/Off. Turn them off to build branching with button blocks.
- `Lesson Headers`: **Lesson Count Labels** On/Off (removes "Lesson # of #").
- **Continue block → Completion Type:**
  - **None**
  - **Complete Block Directly Above**
  - **Complete All Blocks Above** (only back to the previous continue block)
  - Blocks that can be required: carousel, checkbox list, audio, video, accordion, tabs, labeled graphic, process, sorting, flashcard, knowledge check, scenario, code (with a completion snippet) and Storyline. Button and attachment blocks can't be required.
- **Completion reported to an LMS** is set when you export (section 8): by percent of course viewed, by quiz result, or by Storyline block.

Sources: https://www.articulatesupport.com/article/Rise-360-Create-a-New-Course · https://www.articulatesupport.com/article/Rise-360-Create-New-Microlearning · https://www.articulatesupport.com/article/Rise-Question-Types-for-Quiz-Lessons · https://www.articulatesupport.com/article/Rise-Quiz-Settings · https://www.articulatesupport.com/article/Rise-360-Control-Course-Navigation · https://www.articulatesupport.com/article/Rise-360-Create-and-Manage-Question-Banks

---

## 2. Block library — every block type

Open the library with **All Blocks** or the **+** icon. Categories, in order: **AI Blocks**, **Text**, **Statement**, **Quote**, **List**, **Image**, **Gallery**, **Multimedia**, **Interactive**, **Knowledge Check**, **Survey**, **Chart**, **Divider**, **Code**\*, **Custom Block**\*, **Block Templates**\* (\* = standard license only).

General rules for every block:
- Click **Content** to edit.
- Most text can also be edited directly on the canvas. Titles, media and marker settings are usually edited in the sidebar.
- The block type selector switches variants and keeps the content.
- Audio can be added to: Text, Statement, List, Image, Gallery, Accordion, Tabs, Labeled graphic, Process, Timeline, Flashcards, Scenario, Knowledge check, quizzes and question banks. The Quote block has no audio.

### AI Blocks
| Variant | Use |
|---|---|
| **Generate AI block** | Draft a Paragraph, Statement, List, Accordion, Tabs, Process, Sorting or Flashcard block from a prompt |
| **Generate AI avatar** | Presenter-style video (uses Nova credits, section 5) |
| **Generate or edit an image** | AI image |
| **Generate AI audio** | Text-to-speech narration |
| **Generate AI knowledge check** | One question from your lesson content |
| **Generate AI summary** | Recap paragraph at the end of a lesson |
| **Magic text import** | Paste your text and pick a block type. Your exact wording is kept |

### Text
- Variants: **Paragraph**, **Paragraph with heading**, **Paragraph with subheading**, **Heading**, **Subheading**, **Columns**, **Table**.
- Format menu: padding, content width, heading padding, audio placement. Columns: number of columns, and an optional image on top of each. Table: 3 preset width and cell-padding options.
- Default body text size is 17. Headings: Rise uses H1 for lesson titles, H2 for block headings and H3 for subheadings. You can set text to H2–H5 with **Paragraph Format**.
- Accessibility: fully supported. Use headings in order and don't skip levels. Use tables only for data, not for layout.

### Statement
- Variants: **Statement A, B, C, D**, **Note**.
- Format: content width, divider on/off, divider size and padding, audio placement.
- Note block: upload your own **.svg** icon, corner radius, note size, note background color, icon on/off, icon color.

### Quote
- Variants: **Quote A, B, C, D**, **Quote on image**, **Quote carousel**.
- Format: content width, quote padding, avatar on/off, quote icon on/off. Quote on image adds alignment, overlay and opacity.
- Avatars are shown 1:1, so crop them square. The carousel arrows stop at the first and last quote.

### List
- Variants: **Numbered list**, **Checkbox list**, **Bulleted list**.
- Numbers can be edited on the canvas. Format: content width, bullet padding, audio placement, and a color picker that overrides the theme color for this block only.
- A checkbox list can be required by a continue block.

### Image
- Variants: **Image** (and **Image centered**), **Image full width**, **Image & text**, **Text on image**. **Banner** blocks (full-width header images) were added on Mar 16, 2026. Exactly where they sit in the library is **unverified**.
- Content action toolbar: upload, generate with AI, pick from source materials, Content Library 360, crop, alt text, and link (to a URL or another lesson).
- Format: click to zoom on/off, corner radius (not for full-width images). Image & text: image position and size. Text on image: opacity and color.
- Full-width, text-on-image, quote-on-image and banner images are cropped to fit each screen size. Use Image centered or Image & text when nothing may be cut off.

### Gallery
- Variants: **Carousel**, **Two column grid**, **Three column grid**, **Four column grid**.
- Format: zoom, corner radius. When you switch to a smaller grid, the extra images are hidden, not lost.
- A carousel can be required by a continue block.

### Multimedia
| Variant | Key facts |
|---|---|
| **Audio** | `Content` → **Replace audio** (microphone icon) → **AI audio** / **Record** / **Upload**. Max 5 GB per file, all major formats. Transcript: see below. `Format` → untick **Allow forward seeking** to stop skipping ahead. Learners can change speed, volume and mute. Progress is bookmarked when they leave |
| **Video** | `Content` → **Replace** → upload or **AI Avatar**. Best: 16:9, max 1920×1080, ≤10 Mbps, <5 GB. Anything else is re-encoded to H.264/AAC MP4 unless **Preserve file quality** is on. Captions are auto-generated by default (**Generate captions with AI**). Custom **Thumbnail**. Format: width, corner radius, forward seeking |
| **Embed** | Paste a URL or embed code (uses Embedly, 400+ providers such as YouTube, Vimeo and Scribd). Embedded videos don't auto-pause; upload the file if you need that. If the embed fails, see "Fix invalid embed code" (wrap it in an `<iframe>`) |
| **Attachment** | Any file type up to 5 GB. **Change** replaces the file. You can set a custom file name that learners see and download |
| **Code snippet** | Shows formatted code with a copy button. This is not the interactive Code block |

**How to add an audio transcript (audio block, or any block with audio):**
1. Hover over the block → **Content** → **Replace audio** / **Add audio** (microphone).
2. In the **Course media** window:
   - **Record** or **Upload**: turn on **Transcribe audio file**. Then either type the transcript yourself or let AI transcribe it, and check the AI text for errors. You can edit the field only after the audio has finished processing.
   - **AI audio**: the script you wrote becomes the transcript automatically.
3. Click **Insert audio**.
4. To change the transcript later: **Content** → **Edit transcript** (paper-with-speaker icon), or the **…** next to the player → **Edit transcript**. In that window you can edit the text and switch the transcript's visibility on or off.

Learners open the transcript from an icon on the audio player. It opens in a sidebar that works with a keyboard and screen readers. Transcripts are translated automatically by Articulate Localization. Accessibility guidance also suggests putting a copy of the transcript in a text or accordion block.

Custom blocks: select the audio object → **Edit transcript**, and **Seeking**.

### Interactive
| Block | Purpose | Key settings / notes |
|---|---|---|
| **Accordion** / **Tabs** (switchable) | Expandable or switchable sections | Add images, video, embeds and audio per item. More than 4 tabs makes learners scroll. Format: padding, accordion behavior, audio placement, image zoom, option to keep item backgrounds white. Built on WAI-ARIA patterns |
| **Labeled graphic** | Clickable markers on an image | Click the image to add a marker, then drag to place it. **Marker Style** (numbers 0–9 or icons), **Card Position**, media and audio per marker. Image width: Small 760 px / Medium 1100 px (default) / Full. Marker color, zoom, corner radius. Restarts each time the lesson is revisited. Marker pulse stops when the learner's device is set to reduced motion |
| **Process** | Steps in order, shown as a carousel | Intro and summary cards (hide with the eye icon). **Add Step**, drag to reorder. Format: step label on/off or custom, heading levels |
| **Scenario** | Branching dialogue with Content Library characters | Supports audio. Accessible (alt text, screen reader). Standard license only |
| **Sorting activity** | Drag items into categories | Up to 4 categories × 80 items. Text only, 80 characters per item. Paste a list to add many items. Fully accessible (click a category instead of dragging) |
| **Timeline** | Dated events | **Add Event**, drag to reorder, media and audio per event, heading levels |
| **Flashcard grid** / **Flashcard stack** | Flip cards | Card side can be text, **Centered Image** or **Full Card Image** (use square images). Format: auto-size off, card size, flip hint off |
| **Button** / **Button stack** | Links | **Destination**: **Link to a webpage**, **Link to a relative URL**, **Send an email**, a lesson title, **Exit the course (LMS only)**. Labels can only be edited in the sidebar. Format: color with Auto/Light/Dark contrast, alignment, corner radius, width, spacing, hide description |
| **Storyline** | Embed a Storyline 360 interaction | Publish the Storyline file to Review 360 first, then **Browse Review 360**. After updating the Storyline file, use **Change** to re-select it. Width: Small, Medium or Full Width. Restarts on revisit. Doesn't work in phone preview. Standard license only |

### Knowledge Check (ungraded)
- Variants: **Multiple choice**, **Multiple response**, **Fill in the blank**, **Matching**. Change type later with **Question Type** at the top of the sidebar.
- Feedback: **Any Response**, **Correct/Incorrect**, **By Choice**.
- Settings: limit retries (**Take Again**). When answered wrong: reveal all, show selected, or hide all answers. Require a correct answer to continue, and add to a question bank (both standard license only).
- Format: content width, correct and incorrect colors.

### Survey (Beta)
- Types: Linear scale (2–10), Sentiment (2–5), Multiple response, Multiple choice, Short response (300 characters), Long response (5,000 characters). **Required** toggle, **Add Item** for more questions.
- Results: with Quick Share, on the Analytics page. With an LMS, Rise shows no results; the data goes to the LMS.

### Chart
- Variants: **Bar**, **Line**, **Pie**. Up to 12 items. Labels up to 30 characters. Pie charts ignore negative values. Each pie slice can have its own color.
- Format: chart color (**Clear** = back to theme color), line type, percentage type, heading levels.
- Screen readers present the chart as an HTML table.

### Divider
- Variants: **Continue**, **Divider**, **Numbered divider** (can restart numbering), **Spacer**. Divider color can be set (since Nov 2026).
- Continue block: **Completion Type**, **Label**, **Hint text**. Format: button color (Auto/Light/Dark contrast), width, corner radius. The button text size can't be changed.

### Code (standard license only)
- **Add code**: write HTML, CSS and JS in the editor; changes show live.
- **Upload project**: a ZIP with `index.html` at the root, all assets included, up to 5 GB.
- To make the block count as complete: turn on **Set completion requirements** and have your code call `window.parent.postMessage({ type: 'complete' }, '*');`.
- The block runs inside an iframe and can only use its own files. It can't be previewed from local exported files, and it doesn't export to PDF.
- Format: padding, content width, max height.

### Custom Block (standard license only)
- A free-form canvas: **Responsive** (default; built with containers) or **Fixed**. You can't switch layout type later without clearing the block. Start from **+Blank** or a template.
- Objects: text, shapes, lines, images, audio, video (including avatars and auto-captions).
- Tools: order, align, resize, rotate, group, lock, duplicate, delete.
- **Interactivity**: Show a hidden object, Hide a visible object, Toggle object visibility.
- A focus-order and alt-text panel, and hyperlinks to lessons.
- Has its own undo/redo history.

### Block Templates (standard license only)
- **Block Templates** > **New Block Template** → tick the blocks you want → **Save** → name it (max 42 characters) and optionally tick **Share with team** (Teams plans).
- Inserting a template copies the blocks into the lesson. A saved template can't be edited; to change one, insert it, edit, and save it as a new template. Templates take the fonts of the course you insert them into but keep their own text formatting.

Sources: https://www.articulatesupport.com/article/Rise-360-Choose-Lesson-and-Block-Types · https://www.articulatesupport.com/article/Rise-360-Manage-Course-Media · https://www.articulatesupport.com/article/AI-Assistant-in-Rise-360-AI-Generated-Text-to-Speech · https://www.articulatesupport.com/article/Rise-Media-Supported-by-Lesson-and-Block-Type · per-block guides: …/Rise-360-How-to-Use-Text-Blocks, …/Rise-360-How-to-Use-Statement-Blocks, …/Rise-360-How-to-Use-Quote-Blocks, …/Rise-360-How-to-Use-List-Blocks, …/Rise-360-How-to-Use-Image-Blocks, …/Rise-360-How-to-Use-Gallery-Blocks, …/Rise-360-How-to-Add-Videos-to-Your-Lessons, …/Rise-360-How-to-Use-Attachment-Blocks, …/Rise-How-to-Use-Tabs-Blocks, …/Rise-How-to-Use-Labeled-Graphic-Blocks, …/Rise-How-to-Use-Process-Blocks, …/Rise-360-How-to-Use-Scenario-Blocks, …/Rise-How-to-Use-Sorting-Activity-Blocks, …/Rise-How-to-Use-Timeline-Blocks, …/Rise-360-How-to-Use-Flashcard-Blocks, …/Rise-How-to-Use-Button-Blocks, …/Rise-Use-Storyline-Blocks-to-Embed-Storyline-360-Courses, …/Rise-How-to-Use-Knowledge-Check-Blocks, …/Rise-360-Using-Survey-Blocks-Beta, …/Rise-360-How-to-Use-Chart-Blocks, …/Rise-360-How-to-Use-Divider-Blocks, …/Rise-360-How-to-Use-Continue-Blocks, …/Rise-360-How-to-Use-Code-Block, …/Rise-360-Create-Custom-Blocks, …/Rise-Creating-Sharing-and-Reusing-Block-Templates (all under https://www.articulatesupport.com/article/)

---

## 3. Block formatting and bulk actions

### Style menu (left toolbar → **Style**): the block background
- Options: **Light**, **Gray**, **Theme**, **Theme Tint**, **Dark**, **Black**, **Custom**, **Image**.
- **Theme** and **Theme Tint** follow the theme color. If you change the theme color, every block using them updates.
- **Custom**: enter a hex code or pick a color. It then shows **Contrast**:
  - **Auto** keeps 4.5:1 contrast by switching text between light and dark.
  - **Light** and **Dark** force one text color and may fail contrast checks.
- Inline graphics (numbers, bullets, checkboxes) keep the theme color. Change them in **Format**.
- **Image**: a random stock background image. Upload, replace or crop it, and set **Overlay** (light or dark, opacity %).
- Many interactive blocks offer an option to keep their cards or items white on a colored background.

### Format menu (left toolbar → **Format**)
- Padding: **Small** / **Medium** / **Large** (standard is 30 px). Click **…** for sliders from 0 to 200 px. Top and bottom are linked; click **Unlink Padding** to set them separately.
- Plus block-specific options: content width, media size and position, button and marker colors, corner radius, zoom, audio placement, heading levels, interaction behavior.

### Text formatting toolbar (select text)
| Control | Notes |
|---|---|
| **Edit with AI** | AI rewrite of the selected text |
| Font Family | Any theme or default font |
| **Paragraph Format** | Normal, H2–H5 |
| Font Size | The guide says 6–144 pt, or type a size. Version history says 1–800 px. Default body text is 17 |
| Font Color / Background Color | Hex code, eyedropper (not in Safari or Firefox), Brand/Theme palette, **Reset** |
| Text styles | Bold, italic, underline, strikethrough, subscript, superscript |
| **Insert Link** | URL or a lesson in this course |
| Spacing | **Line Height** (1–4), **Letter Spacing** (−2 to 10) |
| Paragraph | Align, lists, **Bullet Styles** (bullet color and size), indent |
| Insert | **Math Equation** (LaTeX) |
| Clean-up | Select All, **Clear Formatting** |

- Paste keeps the source formatting. **Ctrl+Shift+V** pastes plain text.
- **Quick Insert (+)** on an empty line adds a table, list, math equation, or **Write with AI**.
- Link to a block: right toolbar **More** → **Copy link to block**.
- Font size is set on the selected text only. There is no theme-wide body text size setting; Labs Block Defaults is the closest option (see below).

### Manage blocks panel: bulk actions (courses and microlearning)
Open it with the **Manage blocks** icon at the top of a lesson. The left side lists every block.
- **Select**: click blocks to select or deselect them. **Select all** selects every block.
- **Style**: apply one background color to all selected blocks. This is the way to color many blocks at once.
- **Move**: drag a block's handle. Several selected blocks move together.
- **Duplicate**: copies go directly under the selection.
- **Copy to another course**: copies go to the bottom of a chosen lesson in another course or microlearning.
- **Copy to lesson** (courses only): copies go to another lesson in the same course. Click **Copy**, then **View** to jump there.
- **Delete**: trash icon in the bottom toolbar, then confirm **Delete**.
- Field note: the bottom bar shows palette (style), copy and trash icons, and the panel icon is a stack next to the comments icon.

### Block Defaults (Labs experiment; changes over time)
- Turn it on: profile → **Account** → **Labs**, or the **Labs** icon in the editor → toggle → **Turn on and continue**.
- Then `Theme > Block Defaults`: add the block types you use most and set content width, padding, background, and font size, color and letter spacing for each type.
- New blocks use the defaults. You can also apply them to existing blocks (**Apply to All** overwrites every block in the course).
- Rise saves a Snapshot first, so you can undo it.
- Quiz lessons are not affected. Only collaborators who also enabled the experiment can change defaults.
- Labs features aren't tested for accessibility and may change. Articulate advises not using them in training learners receive.

### Format presets (Beta, account level)
- Account settings → **Format presets**: set default appearance and navigation for all *new* courses (only **Courses** during the beta). Existing content isn't changed. **Reset to default** undoes it.

Sources: https://www.articulatesupport.com/article/Rise-360-Manage-Block-Settings · https://www.articulatesupport.com/article/Rise-360-Add-Text-Tables-and-More · https://community.articulate.com/discussions/labs/new-in-labs-block-defaults/1252378 · https://www.articulatesupport.com/article/Articulate-360-Teams-Explore-New-Features-with-Labs · https://www.articulatesupport.com/article/Articulate-360-Managing-Your-Profile-and-Account · https://www.articulatesupport.com/article/Rise-Version-History

---

## 4. Theme (`Theme` icon; owners and managers only)
Menu sections:
- **Apply a brand**
- Layout style (**Edit**)
- **Cover Page**
- **Navigation**
- **Lesson Headers**
- **Colors**
- **Fonts**
- **Blocks**
- **Block Defaults** (only with the Labs experiment)

Most panels need **Save** (top left) or **Cancel**. Cover image and logo changes save automatically. Theme settings apply only to the current course. In a translated course stack, they apply to every language.

### Brand
- **Apply a brand** → pick one → **Save** → **Confirm**. This sets the logo, colors and fonts and overwrites any custom ones.
- **Manage Brands** (account Brands tab) to create a brand:
  - **Primary brand color** and **Additional colors**
  - **Upload logo** (square, minimal white space)
  - Heading and body fonts
  - **Apply by default** for all new content
  - Brands can be duplicated, and applied to many items at once from the Library with the **Apply Brands** icon.
- Fonts uploaded to a brand under **Manage organization fonts** don't appear in the theme's custom font list.

### Layout style
- **Edit** → choose a style (new content uses the "Rise" style). This preloads cover, sidebar and header layouts. Colors, fonts and navigation stay as they are.

### Cover Page
- Choose a cover layout. Layout names are shown in the app but not listed in the guide (**unverified** names; field note: **Split left image** exists).
- **Cover image**: **Edit** → upload, AI-generate, or Content Library 360.
  - **Overlay**: light or dark, with opacity %. It also affects the sidebar image.
  - **Add alt tag**.
  - Cover images **can't be cropped** with the crop tool.
  - The cover image always shows on the dashboard and in preview links, even if the layout doesn't use it.
- **Logo**: **Upload** (file, AI, or Content Library 360), then **Edit** to change it.
  - **Crop logo**, **Constrain to square**. SVG and GIF can't be cropped.
  - **Logo size**: **Small** (default), **Medium** (1.5×), **Large** (2×).
  - AI tip: use the **Square** aspect ratio.
- **Start/Resume Button** toggle: hides the button under the title, so learners must click a lesson to start. Its text can be changed in `Settings > Labels`; leave it blank to hide it.
- **Author avatar**: on the cover, click the avatar → **Hide Author** (hides it everywhere).
- Field note: the logo setting puts the logo in the white area below the cover panel, not on the colored or photo panel. To get a logo on the colored panel, make it part of the cover image itself.

### Navigation
- Courses:
  - Menu style: **Sidebar** (default), **Compact** (a small card at the bottom left), or **Overlay** (a large card at the top).
  - **Buttons** tab: previous/next buttons full-width or floating, or off. Color schemes: white, dark, or theme (3:1 contrast).
  - Lesson completion can be shown as a circular fill instead of checkmarks.
- Microlearning: **Continuous** or **Stepped**. Stepped has an indicator: unnumbered, numbered, or off.
- Behavior toggles: see section 1.

### Lesson Headers (courses only)
- **Hide Lesson Headers** hides the count label, title and author.
- Layouts include an **Image** style: **Edit Image** offers upload, AI, crop, overlay and alt text.
- Header **height** drop-down.
- Toggles: **Lesson Count Labels**, **Author Avatar** (all lessons). You can also hide the author per lesson.

### Colors
- **Theme color**: suggested colors or **Custom** (hex code, palette, eyedropper) → **Done**. It is used for buttons, links, status icons, radio buttons and checkboxes. Button text switches light or dark to keep 4.5:1 contrast.
- **Contrast**:
  - **Auto** (4.5:1)
  - **Light**
  - **Dark**

  Light and Dark can fail accessibility checks.

### Fonts
- Choose a recommended heading and body **pairing**, or use the **More** tab to mix your own.
- **Custom fonts** (`Fonts > More > Manage Custom Fonts > Add Custom Font`):
  - Name the font, then upload **WOFF** files for **Regular** (required), **Bold** and **Italic** → **Save**.
  - **WOFF2 isn't supported.** Convert TTF or OTF files with Font Squirrel or Transfonter. File names must have no spaces.
  - Uploaded fonts are available in all your courses. Editing a font updates every course using it. Deleting one switches those courses back to the default font.

### Blocks
- **Block Entrance Animations** toggle. Non-text blocks animate in by default. The animation is skipped automatically when the learner's device asks for reduced motion.

### Recommended sizes
- Video: 16:9, max 1920×1080. Labeled graphic: 760, 1100 or full width. Flashcard and quote avatars: 1:1 (square).
- Images: Rise compresses them with little visible loss (example: 4.42 MB down to 173 KB). Articulate recommends the highest pixel dimensions you can, because full-width images are cropped differently on each device.
- **Cover image and full-width pixel sizes are not specified in the guides (unverified).** Keep important content in the center of the image.

Sources: https://www.articulatesupport.com/article/Rise-360-Personalize-the-Theme · https://www.articulatesupport.com/article/Using-Brands-to-Style-Your-Content · https://www.articulatesupport.com/article/Rise-Adding-and-Managing-Custom-Fonts · https://www.articulatesupport.com/article/Rise-360-How-to-Crop-Images · https://www.articulatesupport.com/article/Best-Practices-for-Images-Videos-and-Audio-in-Rise-Courses

---

## 5. AI features (look for the sparkle icon)
If AI is hidden, it is turned off for your subscription. If it is visible but greyed out, an admin turned it off.

### Course level
- **Course draft**: dashboard → **Course** → describe the course and add source files → **Let's go** (or **Create with AI**).
  - Step 1: context. Step 2: course details (duration, topic, tone, audience, objectives). Step 3: outline (export to PDF or Word for stakeholder sign-off). Step 4: **Draft Lessons in Rise**.
  - Length options: Single Lesson (<5 min), Short (1–3 lessons), Standard (4–8 lessons), Extended (10+ lessons).
  - You can choose interactive blocks or text only.
- **Generate lesson**: `Add content > Lesson > Generate lesson` (Beta). Chat, approve the outline, choose where it goes, **Generate**.
- **Magic import**: `Lesson > Magic import` (a document becomes a lesson with your original text) and `Quiz > Magic import` (your existing questions become a quiz).
- **Generate quiz**: `Quiz > Generate quiz` → choose **Create quiz without customization** or **Customize quiz** (topic, difficulty). Produces 3 to 25 questions.
- **Course summary**: `Add content > Course summary`.
- **Source Content**: `Settings > Source Content`. Upload or paste reference documents that all AI features use.
- **AI Tutor**: `Settings > AI Tutor`. A chat assistant for learners; you can turn it off or set its image and button text.

### Find & replace / bulk rewrite: **Update content**
1. Click **Update content** (top right).
2. Type a prompt, for example: "Find any instances of 'utilize' and replace them with 'use'".
3. Confirm the scope.
4. Choose **Confirm all**, **Review changes** (step through the edits), or **Reject all**.

Limits:
- Works on titles, descriptions, sections and most blocks.
- **Doesn't work on**: attachment, audio, avatar, code, custom, question-bank draws, embed, image, scenario, Storyline, video and survey blocks. It also skips alt text, captions, knowledge-check feedback, TTS scripts and transcripts.
- There is no "find only" mode. Ask the AI to *list* where a term appears instead.
- Pending changes are lost if you reload or close the chat.
- Not safe while several people edit at once.
- The only non-AI search is the browser's Ctrl/Cmd+F. Since Aug 2026 it also finds text in collapsed or hidden block parts, except in scenario, sorting and custom blocks.

### Block level
- **Write with AI** / **Edit with AI**: select text, or use Quick insert on an empty line. Options include fix grammar, shorten or lengthen, change tone, make a list, make a table.
- **Edit with AI** on a block: give a prompt → **Replace block** or insert below.
- **AI Block Tools → Instant convert**: change the block type. You can keep your words or let the AI adapt them.
- **Generate block**: **AI Block** → pick a topic → pick a block type → **Insert Block**.

### Images
- **AI Image** (or `Generate AI block > Generate or edit an image`): chat prompts, **Try again**, **Start over**, a filmstrip of versions, **Download**.
- Content policy filters block some prompts.

### Text-to-speech (AI voices)
1. Click **AI Audio**, or use the **Add audio** icon in a block.
2. Pick a **Voice**. **View all** has tabs: **Articulate Voices** (kept long-term), **Community** (5,000+ voices), **Favorites**.
3. Enter a script of up to 5,000 characters. You can use **Insert block text**, **Write with AI**, and audio tags (theater-mask icon).
4. Optional: **Advanced settings** (model, speed and more).
5. Click **Generate voiceover**, then **Insert**.

Notes:
- The script becomes the transcript automatically.
- Learners can change playback speed but can't download the audio.
- Some voices are being retired on **Jan 1, 2027**, and Rise warns you when you pick one.
- TTS doesn't use credits.

### AI avatars (Nova, uses credits)
- Where:
  - `Block Library > AI blocks > Generate AI avatar`
  - The media slot of accordion, tabs, labeled graphic, process, timeline or knowledge check blocks (**Create with AI Avatar**)
  - Custom blocks
- Steps:
  1. Choose a stock character, create one by prompt, or upload one (JPG, PNG or WEBP, 10 MB max).
  2. Choose a voice and add a script (up to 5,000 characters).
  3. Set video options: **Optimize for LMS compatibility** for highest quality; **Generate captions with AI** is on by default.
  4. Check the estimated credit cost, then click **Generate AI avatar video**.
- Limits:
  - Up to 5 minutes; under 2 minutes works best. One speaker only.
  - You can't prompt the video directly.
  - In a translated course only the captions are translated.
  - Trial videos have a watermark.
  - Regenerating costs credits again.

### Credits (Nova)
| Feature | Credits |
|---|---|
| AI Avatars | 1,000 per minute of video |
| Multi-format translation | 2 per source character per target language |

- Everything else in Rise is included: course drafts, block generation, images, TTS, quizzes, summaries, AI Tutor and Update content.
- Credits are shared across the organization and expire at the end of the term.
- Minimum purchase: 50,000 credits for $250.
- Failed generations aren't charged.
- Rise shows an estimated cost before translating or generating an avatar.

Sources: https://www.articulatesupport.com/article/Rise-360-Get-Started-with-AI-Assistant · https://www.articulatesupport.com/article/Rise-360-Create-Content-with-AI-Assistant · https://www.articulatesupport.com/article/AI-Assistant-in-Rise-360-AI-Course-Drafts · https://www.articulatesupport.com/article/Generating-Lessons-with-AI · https://www.articulatesupport.com/article/Rise-360-Update-Content-with-AI · https://www.articulatesupport.com/article/AI-Assistant-in-Rise-360-AI-Generated-Text-to-Speech · https://www.articulatesupport.com/article/Creating-AI-Avatars · https://www.articulatesupport.com/article/credits · https://www.articulatesupport.com/article/Nova-and-Other-AI-Powered-Features

---

## 6. Media

### Where to add media
- Image blocks, or the **camera** / **Add Images** / **Upload media** icon inside other blocks.
- Sources: upload, **AI image**, source materials, or **Content Library 360** (14M+ photos and illustrations).
- Audio: **Course media** window → **AI audio** / **Record** / **Upload**.
  - **Record** starts immediately with no countdown. You can pause and resume. Clicking **Record** again discards the take.

### File limits
| Media | Limit | Notes |
|---|---|---|
| Images | 5 GB per image (best-practices page). The image-block page says "5MB" | Conflict in the docs: **unverified**, assume a small limit is safer |
| Audio | 5 GB per clip | All major formats. Stereo is kept; mono becomes two mono tracks |
| Video | 5 GB | Re-encoded to H.264/AAC MP4 unless it is already compliant or **Preserve file quality** is on. AI captions accept MP4, MOV and AVI |
| Attachment | 5 GB | Any file type |
| Code ZIP | 5 GB | Needs `index.html` at the root |
| Custom fonts | WOFF only | WOFF2 not supported |
| Captions | `.vtt` | See section 9 |
| Avatar upload | JPG, PNG, WEBP | 10 MB |

- SVG is supported. Animated SVG works only if the animation is CSS-based, not JavaScript.
- `_NOPROCESS_` in a video file name skips compression. This is the older method; **Preserve file quality** replaces it.

### Preserve file quality
- A toggle in the upload window for images and video. It skips Rise's compression. Size limits still apply.
- Since Dec 2026 you can switch an uploaded, uncropped image between the optimized and original versions afterwards.

### Crop, alt text, links
- Crop: image **Edit** → **Crop Image** → **Constrain to square**. The original is kept.
- Alt text: image **Edit** → **Edit alt tag** → **OK**. An **ALT** label then appears on the image in the editor.
- Links: image toolbar → **Edit link**.

### Web content
- **media folder** icon → **Embed from web** → paste a URL or embed code.

Sources: https://www.articulatesupport.com/article/Rise-360-Manage-Course-Media · https://www.articulatesupport.com/article/Best-Practices-for-Images-Videos-and-Audio-in-Rise-Courses · https://www.articulatesupport.com/article/Rise-360-How-to-Use-Image-Blocks · https://www.articulatesupport.com/article/Rise-Media-Supported-by-Lesson-and-Block-Type

---

## 7. Review 360, Collaborate, Translate, Snapshots, Preview

### Review 360
- First time: **Review** → **Create a new item** → **Publish** → **View in Review 360**.
- New version: **Review** → **Publish new version** → **Publish a new version of an existing item**.
- Share from Review 360: **Share**. Options: **Allow users without Articulate IDs to comment** and **Set a password**. Links aren't indexed by search engines.
- Comments inside Rise: comments icon (top right). Comments include a screenshot. You can **Post** replies, resolve with the checkmark, use **Show resolved** to reopen, and insert an image attached to a comment straight into the lesson.

### Collaborate (Teams plans, same regional data center)
- **Collaborate** → enter an email → **Invite**.
- Roles:
  - **Owner**: everything.
  - **Manager**: edit, share, publish and settings. Can't edit labels, transfer ownership or delete.
  - **Editor** (default): content only.
- Collaborators can edit different lessons at the same time. A lesson someone else is editing is locked; you can take control.
- **Transfer** ownership: hover your name in Collaborate → **Transfer**.
- Folders: team folders give their collaborator settings to everything in them.
- Copies: **Send a copy** (separate copy for another user) and **Duplicate** are on the content card menu.

### Translate
- **Articulate Localization**: **Translate** button, or the card menu **…** > **Translate**.
  1. Choose the source and target languages (80+, including right-to-left).
  2. Optional: set formality and a glossary.
  3. Click **Translate**.
  - All languages are kept as one course **stack**. Afterwards, **Update Translation** translates only what changed.
  - Uses a paid plan or credits.
- **Manual XLIFF** (free, one language):
  1. Duplicate the course.
  2. `Settings > Translations > Traditional XLIFF Translation` → **Export XLIFF File** (optionally untick **Include HTML formatting**). Rise uses XLIFF 1.2.
  3. Translate the file → **Import Translated Text**.
  4. Translate the labels (`Settings > Labels`).
  - Question banks aren't included. Left-to-right languages only.
- **Labels**: `Settings > Labels`.
  - **Create New** label set. Edit labels in the **Custom Text** column; this also covers the **Screen Reader Announcements** tab.
  - Export or import as XLIFF.
  - Editing a built-in set changes every course that uses it, so create a new set. Standard license only.

### Snapshots (standard license only)
- **Snapshots** menu (next to the title) → **Save snapshot** → name it.
- Rise also saves one automatically on Review 360, Reach 360, LMS export and Quick Share publishing.
- **Preview** a snapshot → **Restore this snapshot**. The **…** menu has rename, restore and delete.

### Preview
- **Preview** (top right) opens at the current lesson.
- Device icons: desktop, tablet, phone.
- **Edit** returns to the same place in the editor.
- Storyline blocks don't play in phone preview.

Sources: https://www.articulatesupport.com/article/Rise-360-Publish-Content-to-Review-360 · https://www.articulatesupport.com/article/Rise-360-Work-on-Content-with-Other-Team-Members · https://www.articulatesupport.com/article/Articulate-Localization-Create-Multi-Language-Rise-360-Courses · https://www.articulatesupport.com/article/Rise-360-Manually-Translate-Your-Content · https://www.articulatesupport.com/article/Rise-360-Edit-Text-Labels · https://www.articulatesupport.com/article/Rise-360-Restore-Content-with-Snapshots · https://www.articulatesupport.com/article/Rise-360-Preview-Content

---

## 8. Publishing and export (`Publish` menu)

### Quick Share
- A link with optional password (at least 8 characters) and a guestbook (on by default).
- **Enable live updates**: changes go live as you save, but learner progress isn't saved.
- **Expected audience**, analytics, **Copy link**.
- Links never expire. The only way to remove one is to delete the content.
- **Not meant to be embedded in web pages.**

### LMS (standard license only)
1. Choose a standard: **xAPI**, **SCORM 2004** (2nd, 3rd or 4th edition), **SCORM 1.2**, **AICC**, or **cmi5**.
2. Choose a package:
   - **Connected package** (SCORM only): upload to the LMS once, then send later updates from Rise with **Update now**. Hosted by Articulate. Not suitable for audit or compliance version control.
   - **Standard package**: a fixed zip you upload yourself each time.
3. Options:
   - **Reset learner progress**
   - **Tracking**: completion % / quiz result / Storyline block
   - **Reporting**: Passed/Incomplete, Passed/Failed, Completed/Incomplete, Completed/Failed
   - **Exit Course Link**
   - **Hide Cover Page**
   - **Hide LMS Interface** (SCORM 2004 standard packages)
   - **Allow usage data collection**
4. Click **Publish**. Small courses download straight away; for larger ones you get an email link → **Download Content**.
5. LMS launch file: **`indexapi.html`**.
- Recommended pairing: xAPI or cmi5 (or SCORM 2004 4th edition) with **Passed/Incomplete** or **Passed/Failed**. Test in SCORM Cloud.
- Always export updates from the *same* course. A duplicate counts as a different course in the LMS.

### Web (standard license only)
- **Publish** → **Web** → optional **Hide Cover Page** → **Publish**.
- Unzip the package and upload everything to a web server. Send learners the link to **`index.html`**.
- Hosting: any static web server. Articulate suggests Amazon S3 or Google Cloud.
- Exports opened from a local disk won't show closed captions or code blocks. Host them to test.
- **Embed in another website**: host the export, then add `<iframe src="https://yourserver/course/index.html" width="100%" height="500"></iframe>` and adjust the height. The width adapts to the page.
- The full list of files in the export folder (besides `index.html`) is not documented (**unverified**).

### PDF
- **Publish** → **PDF** (course, microlearning, guide).
- Media becomes static placeholders. Interactions become one screenshot per item. Quizzes show questions without answers. Code blocks show an error message. Links still work.

### Reach 360 and Thinkific
- Publish directly to Reach 360 (Articulate's learning platform) or to Thinkific.

Sources: https://www.articulatesupport.com/article/Rise-360-Export-to-LMS-PDF-and-the-Web · https://www.articulatesupport.com/article/Rise-360-Deploying-Content-with-Connected-Packages · https://www.articulatesupport.com/article/Articulate-360-AI-Deploying-Content-with-Quick-Share · https://www.articulatesupport.com/article/Rise-How-to-Report-Completion-and-Success-Statuses-to-an-LMS · https://www.articulatesupport.com/article/Rise-360-How-to-Embed-Published-Content-in-a-Web-Page

---

## 9. Accessibility (WCAG)

### What Rise supports
- Standards: WCAG 2.1 AA, EN 301 549 and Revised Section 508 (see the Rise VPAT).
- Assistive technology: NVDA, JAWS, Narrator (Edge), VoiceOver (macOS and iOS), TalkBack, Windows Magnifier, and braille displays used with a supported screen reader.
- Almost every block is listed as accessible. **Video** is "accessible with considerations": it has no built-in audio description, so you need captions plus a text description.
- Charts are read as HTML tables. Matching, sorting, scenario, accordion, tabs and process blocks have documented keyboard and screen-reader behavior.

### Keyboard
| Key | Action |
|---|---|
| Tab / Shift+Tab | Move between items |
| Arrow keys | Move within answer choices, tabs, process steps and media seek bars |
| Enter / Space | Activate |
| Esc | Close markers and zoom, leave full screen |

- The sidebar offers a "skip to lesson" link.
- On a Mac, learners must turn on Tab-key navigation in the browser.

### Author checklist
- **Alt text** for meaningful images. Leave it blank (or `""`) for decorative images; screen readers ignore cover photos. Turn off zoom on decorative images.
- **Captions** on every narrated video: `Content` → video **Edit** → **Manage captions**. Either **Upload CC File** (.vtt, UTF-8, `WEBVTT` header, `00:00:05.001 --> 00:00:08.200` format, one file per language) or **Generate** AI captions (Beta) and correct them in the editor.
- **Transcripts** for audio (section 2), or a text or accordion block with the script.
- **Contrast**: 4.5:1 for body text, 3:1 for large text and graphics. Keep **Auto** contrast. Use overlays when text sits on images.
- **Heading order**: H2 → H3 → H4. Don't skip levels. Process, accordion, timeline and chart blocks set headings in their Format menu.
- **Text labels**: the label set language must match the content language so screen readers pronounce it correctly.
- Avoid autoplay, quiz timers, flashing content, color-only meaning, "click here" links and images of text.
- Entrance animations and marker pulses stop when the learner's device asks for reduced motion.

### Known limits
- Turning off playback speed reduces accessibility.
- Continue and button text size can't be changed.
- Storyline, code and custom block accessibility depends on how you build them. Custom blocks have a focus-order panel and alt text; responsive layout is recommended.
- Labs features are not accessibility-tested.

Sources: https://www.articulatesupport.com/article/System-Requirements-for-Rise · https://www.articulatesupport.com/article/Rise-360-Choosing-Accessible-Components-to-Create-Online-Learning · https://www.articulatesupport.com/article/Rise-360-How-to-Design-an-Accessible-Course · https://www.articulatesupport.com/article/Rise-Keyboard-Accessible-Navigation · https://www.articulatesupport.com/article/Rise-360-How-to-Add-Closed-Captioning-to-a-Video · https://community.articulate.com/kb/user-guides/ai-assistant-in-rise-360-ai-generated-captions/1241597 · https://www.articulatesupport.com/article/Rise-How-to-Add-Alternative-Text-to-Images · https://www.articulatesupport.com/article/Rise-360-Using-Heading-Levels · https://www.articulatesupport.com/article/Articulate-360-FAQs-Accessibility

---

## 10. Known limitations and gotchas

1. **Logo placement**
   - The theme logo has sizes Small, Medium and Large only. Field note: on the tested layouts it sits in the white area under the cover, not on the photo or colored panel.
   - For a logo on the panel, add it to the cover image itself (field note).
   - Cover images can't be cropped in Rise; crop them before uploading.
2. **No real find-and-replace.** **Update content** (AI) is the only bulk text tool. It skips alt text, captions, transcripts, KC feedback, scenario, custom and several other block types. Pending changes disappear if you reload.
3. **No theme-wide body font size.** Font size is set on selected text. Block Defaults (Labs) is the only global control, and it is experimental.
4. **Bulk styling** works only through **Manage blocks → Style** (background color). Padding and other format settings are still set block by block, unless you use Block Defaults (Labs).
5. **Custom fonts must be WOFF** (no WOFF2) with no spaces in file names. Brand fonts and theme custom fonts are separate lists.
6. **Saved block templates can't be edited.** Re-save under a new name instead.
7. **Changing the theme style keeps your colors, fonts and navigation.** Applying a **Brand** overwrites the logo, color and fonts.
8. **Editing a built-in label set** changes every course that uses it. Always **Create New**.
9. **Undo history** is lost when you leave a lesson, reload, or open the custom block editor. Save a **Snapshot** before big changes (standard license only).
10. **Storyline blocks** don't update when the Review 360 item changes (use **Change**), always restart, and don't run in phone preview. Labeled graphics also restart on revisit.
11. **Embedded web video** (YouTube and similar) doesn't auto-pause. Uploaded video does.
12. **Local testing**: exported packages opened from disk don't show captions or code blocks.
13. **Quick Share** links can't be revoked except by deleting the content, and aren't meant for iframes.
14. **Connected packages**: SCORM only, no audit trail, and the content is hosted by Articulate. Deleting the Rise source breaks the course in the LMS.
15. **Duplicated courses** count as a *new* course in an LMS. Always export updates from the original.
16. **Full-width images** (full width, text on image, quote on image, banner) are cropped differently per device. Keep the subject centered.
17. **Labs experiments** are per creator. A collaborator without the experiment can't change its settings. Not recommended for learner-facing courses.
18. **Survey results** never appear in Rise for LMS exports.
19. **Docs conflicts**: image size limit (5 MB vs 5 GB) and font size range (6–144 pt vs 1–800 px). Check in the app.

Sources: all section sources above, plus https://www.articulatesupport.com/article/Rise-Version-History and field notes in `ARTICULATE-PLAYBOOK.md` (this repo).

---

## Speed recipes (for the agent)

- **Logo on the cover:** `Theme > Cover Page` → **Upload** → **Crop logo** / **Constrain to square** → **Logo size: Large**. For a logo *on the colored or photo panel*, put it into the cover image file, then `Cover Page` → photo **Edit** → upload → **Overlay** 0% if needed.
- **Audio + transcript:**
  1. Add a **Multimedia > Audio** block.
  2. **Content** → microphone → **Upload** → turn on **Transcribe audio file** → paste or check the text → **Insert audio**.
  3. Fix the text later with **Content** → **Edit transcript**.
- **Color many blocks at once:** **Manage blocks** → **Select all** (or click several) → **Style** → color.
- **Reuse blocks in another lesson or course:** **Manage blocks** → select → **Copy to lesson** / **Copy to another course** → **Copy** → **View**.
- **Global wording change:** **Update content** → prompt → **Review changes** → **Confirm all**. Then check alt text, captions and transcripts by hand, because the AI skips them.
- **Learner must finish before continuing:** add a **Continue** block → **Completion Type: Complete Block Directly Above**.
- **Before risky bulk edits:** **Snapshots** → **Save snapshot**.
