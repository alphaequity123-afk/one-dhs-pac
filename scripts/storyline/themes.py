"""
The program's two course themes (program owner's decision, 2026-12-24).

Sunshine frames every course: the community briefs, the trainings, the leadership courses, the race and racism courses
(the African American and Black Minnesotans course included) and any new course. Smooth Lovin' stays with the DHS
Equity Analysis Toolkit alone, which keeps the music it has; no other music is used (program owner's final decision,
2026-12-24). A course names its theme once (plan "music": "sunshine") and never switches inside a course, so each kind
of cue keeps one meaning for the learner.

Credits name the artist only, never a song title (program owner, 2026-12-24); the licence asks for the creator, the
licence and a link, which CREDIT and each theme's link give.

Times are in the original recordings, in seconds, measured from the audio: phrase starts are strong downbeats (a new
section of the song), and each cue list is used in turn so a learner rarely hears the same bar twice in a course.
"""

CREDIT = ("Music by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0, "
          "creativecommons.org/licenses/by/4.0.")

THEMES = {
    "sunshine": dict(
        files={"main": "sunshine.mp3", "slow": "sunshine-version-2.mp3"},  # incompetech: "Sunshine A.mp3", "Sunshine ver 2.mp3"
        links=["https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100517",
               "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100628"],
        opening="main",
        lesson=dict(file="main", tempo=1.0, bar=240 / 88, starts=[101.66, 56.66, 66.2, 96.2, 107.11, 126.2, 134.37, 161.66]),
        action=dict(file="main", tempo=1.0, bar=240 / 88, starts=[82.57, 111.2, 139.83, 174.61]),
        story=dict(file="slow", tempo=1.0, bar=240 / 79, starts=[90.44, 53.99, 108.67, 163.35]),
        think=dict(file="slow", tempo=1.0, start=103.1, lowpass=2500),  # the composer's slower version, played softly
        final=dict(file="main", hit=196.23, ring=3.2),                   # the song's own closing chord
    ),
    "smooth": dict(
        files={"main": "smooth.mp3"},  # incompetech: "Smooth Lovin.mp3"
        links=["https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700077"],
        opening="main",
        lesson=dict(file="main", tempo=1.08, bar=3.2, starts=[25.80, 35.38, 57.78, 160.18, 16.18, 195.38]),
        action=dict(file="main", tempo=1.05, bar=3.2, starts=[140.99, 44.98, 176.17, 115.38]),
        story=dict(file="main", tempo=1.0, bar=3.2, starts=[64.20, 60.98, 32.18]),
        think=dict(file="main", tempo=0.92, start=108.96, lowpass=1400),  # its darkest bar, slower and softened
        final=dict(file="main", hit=246.56, ring=7.2),
    ),
}
DEFAULT = "sunshine"
