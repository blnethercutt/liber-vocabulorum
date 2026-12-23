# Liber Vocabulorum (offline iPad app)

A Latin vocabulary log for Lingua Latina per se Illustrata that runs in Safari, installs to the Home Screen and works without internet. Your words are stored on the device in IndexedDB; use Backup in the app to save a copy to Files or iCloud Drive.

Word lookup and full tables come from the data files of William Whitaker's Words (dictionary and endings), via the MIT-licensed `whitakers-words` package; see `data/LICENSE-whitakers-words.txt`. The parser in `words.js` is written for this app.

## Hosting

Any static HTTPS host works (the offline cache needs HTTPS). GitHub Pages: put these files at the root of a public repository, then Settings > Pages > Deploy from a branch > main / root.

## Updating

After changing any file, bump `VERSION` in `sw.js` so installed copies pick up the change on their next launch with internet.
