# Agency header reference

The owner identified the existing One DSD `/home` header as the visual reference on November 16, 2026. The reference is the entire navy banner, not a white branding row above a navy navigation bar.

Preserve the full navy background (#003865), the original DHS logo in its white inset at the upper left, white program name and supporting text, a vertical divider beside the logo on desktop, and the gold bottom rule (#b88a35). The program navigation and utility controls belong inside the same navy header. Keep the One DHS identity and agency navigation destinations.

The original logo asset is reused without redrawing or recoloring. At narrow widths, retain the logo and navy background and stack the program name as needed. The owner clarified that navigation must stay visible beneath the banner, rather than collapse behind a Menu button. Wrap the links across rows as needed. Maintain visible keyboard focus and avoid horizontal overflow.

The landing hero image follows the navigation immediately, with the introduction beneath it, so visitors see the imagery and available sections as soon as they arrive.

The shared One DHS banner and seven visible navigation links also apply to regular pages in the connected program, including Practice, Support, My work, communities and leadership resources. Division names remain part of the content where they describe the responsible program.

Learning pathways retain their return context through related-page visits in the same browser tab. Only the validated pathway ID and optional job-family ID are stored in session storage, using the shared key `one-dhs-learning-trail-v1`; practice notes are not stored by this feature. Explicit pathway URLs take precedence. Opening the main Learn page starts a fresh selection and clears the remembered trail. A return link remains available in both application zones. Keep the two `use-learning-trail.ts` implementations and pathway registries aligned.

## One main menu (December 2026)

Every page of both applications shows the same nine places in the same order under the banner: Home, Learn, Practice, Your work, Across DHS, Leadership, Workplace, Communities and Topics A–Z. They stay in view at every width and wrap into even rows on narrow screens. The Menu button adds Library, Begin with equity, Culture Navigator, Audio library and Support. `lib/menu.ts` is the only list; the compact pages, the shared header and the community stories read it. The Equity Analysis Toolkit course keeps its own course header.
