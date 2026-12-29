Bedside H&E

A bedside history companion for medical students. One web page, works offline, keeps every patient on the student's own phone.

src/content   the medicine. complaints.txt holds the questions, say.txt the words the student says out loud,
              followups.json what to ask after a yes, patients.json the example patients, sources.json where changes came from.
src/js        the app. engine.js ranks the diagnoses, note.js writes the note, store.js saves, backs up and restores.
tools         npm run build            checks the content and builds the preview into next/
              node tools/build.mjs --live   builds the live app into this folder
tests         npm test                 runs everything at once, in under a minute

Setting up: npm install
