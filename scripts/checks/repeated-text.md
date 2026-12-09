# Checking for repeated failure text

A failed source lookup once printed "Source availability could not be
checked. Please try again later." against every entry it was asked about.
On the glossary that was 102 identical lines down a public page. Tests,
typecheck and the build all passed; the page rendered. Only reading the
text found it.

## The two checks

**Structural.** A fallback that attaches a message to every item in a list
turns one failure into N visible failures. Look for them with:

    grep -rnE "catch *\{? *return (Object\.fromEntries|[a-zA-Z]+\.map)" \
      --include=*.ts --include=*.tsx lib app components

A whole-page error state is the right pattern instead: one message for one
failure, as /work and /learn already do.

**Empirical.** In the browser, on any page that lists many items:

    const t = document.querySelector('main').innerText;
    const s = t.split(/\n+/).map(x => x.trim()).filter(x => x.length > 22);
    const m = {}; s.forEach(x => m[x] = (m[x] || 0) + 1);
    Object.entries(m).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);

Repeated link labels and repeated data are normal. A repeated *sentence*
about something failing is not.

## Swept 2026-12-08

/topics, /glossary, /areas, /one-dsd/workplace, /learn/leadership,
/audio-library, /calendar, /practice/disability, /understanding-into-action,
/work, /topics/allyship, /user-guide, /start, /site-map.

Clean apart from the glossary, now fixed. /work and /learn show whole-page
unavailable states because no DATABASE_URL is set locally; that is the
correct behaviour and does not reach a deployed environment.
