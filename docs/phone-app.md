# The iPhone app (Barb's iPhone Duo first)

Barb chose this on 6 December 2026: an iPhone app for her iPhone Duo that works offline, so she
can learn on the go. This is the shell: the app itself, laid out for the Duo. Book lessons
(Outlive) are built separately.

## How it works

- **Same app, no server.** `npm run build:phone` builds the page into `dist-phone/` with the
  Mac server's own routes (`server/app.ts`) and every topic's content inside it. `app/phone/boot.ts`
  runs the routes in the page, so nothing needs a network or the Mac. Content is checked when the
  app is built, exactly as the Mac server checks it. Once Barb picks the live content folder in
  Settings, the phone reads new books and lessons from iCloud Drive with no rebuild
  (`docs/content-folder.md`).
- **Her record on the phone.** `app/phone/store.ts` keeps the same plain files as the Mac
  (`record.json`, `record.prev.json`, `backups/`), written the same safe way, in the app's
  Documents folder. The Files app shows them under On My iPhone > Learning Studio.
  Her Mac record is not read, moved or changed.
- **The Duo.** `app/duo/pose.ts` reads the pose from the window and the camera inset and puts it
  on `<html data-duo>`. Only the installed app on a Duo gets one. `app/duo/duo.css` holds every
  Duo rule, each behind `html[data-duo`. Sizes come from the Duo playbook in `~/Projects/Skills`.
- **The Library.** It reads the vault's Books folder she picks once in the Files picker, through the
  app's own plugin `ios/App/App/BooksFolderPlugin.swift` (docs/library.md, V7).
- **Capacitor 8**, like her other iPhone apps, bundle id `com.bc.learningstudio`, team as Homehub.

## Requirements

| Id | Requirement |
|---|---|
| P1 | The app runs on the iPhone with no network: routes and checked content inside the page. |
| P2 | Her record is plain files on the phone, written safely, with the Mac's load order and daily backups. A failed save is said out loud. |
| P3 | Duo layouts reach only the installed app on a Duo; every other device is unchanged. |
| P4 | Nothing sits under the camera column, the inner camera or the status bar, in any pose. |
| P5 | On the open Duo a lesson is two pages: the lesson and its picture on the left, the step and its questions on the right, each scrolling by itself. |

## Try it on the Mac

```
npm install
npm run ios          # builds the phone page, copies it into ios/, opens Xcode
```

In Xcode pick a clone of the "iPhone Duo" simulator (never the original) and press Run.
In a browser, `npm run build:phone` then `npx vite preview --mode phone --outDir ../dist-phone`
and add `?duo=open` (or closed, split-left, upright) to force a pose; the installed app ignores that.

## Not in this shell

- The live record in iCloud Drive, shared with the Mac. Needs an iCloud container on her Apple
  developer team and a decision on moving the Mac record. Nothing moves until she says so.
- The Ask box (it needs Claude on her Mac) and authoring (adding sources, writing lessons).
- A native fold reader: flat and half-open look the same to the page for now.
- Two-page layouts for Today, Review and the topic pages: they sit on the right page for now.
- Checks only the real phone can make: VoiceOver, tap feel, late insets at launch.
