# Spell check dictionary

`en-US-10-2.bdic` is the American English dictionary the browser engine inside Electron uses for spell check on
Linux. It is the file of that name from `hunspell_dictionaries.zip` in the Electron 45.8.2 release
(SHA-256 `b0d80e6b6c5491879365e176ecbd98074602a663429bcfcfb0a5a8375c051f13`), unchanged.

It is kept here so the application never fetches a dictionary: the main process copies it into the application's
own data folder before the engine starts (`desktop/main/main.ts`). On Windows the system's own spell checker is used
and this file is not read.

The engine asks for the dictionary by this exact name. When the Electron version changes, check the name it asks for
(the end-to-end test "nothing leaves the computer" fails if a dictionary is asked for from outside) and replace the
file with the one from that release.
