import { Capacitor, registerPlugin } from "@capacitor/core";
import packed from "virtual:phone-content";
import { createApp } from "../../server/app.ts";
import { setTransport } from "../api.ts";
import { setBooksFolderControl } from "../books-folder.ts";
import { setContentFolderControl } from "../content-folder.ts";
import { phoneShelf, type BooksFolderPlugin } from "./books.ts";
import { unpackContent } from "./content.ts";
import { phoneContent, type ContentFolderPlugin } from "./live-content.ts";
import { phoneFiles } from "./files.ts";
import { memoryFiles, openPhoneStore } from "./store.ts";

/**
 * The phone app has no server to call. It runs the Mac server's own routes (server/app.ts)
 * inside the page, over the live content folder she picked in iCloud Drive (or, until then, the
 * content bundled when the app was built) and the record kept in the phone's files.
 *
 * The Library reads the Books folder she picked on the phone (app/phone/books.ts).
 *
 * Not on the phone yet: the Ask box (it needs Claude on her Mac), adding a topic's sources
 * (authoring runs on the Mac), and the iCloud Drive record.
 */
export async function bootPhone() {
  const bundled = unpackContent(packed);
  // C5: the live content folder in iCloud Drive, picked once in Settings; the built-in copy until then.
  const live = Capacitor.isNativePlatform() ? phoneContent(registerPlugin<ContentFolderPlugin>("ContentFolder"), bundled) : null;
  if (live) {
    setContentFolderControl({ pick: live.pick, refresh: live.refresh });
    void live.refresh(); // the built-in copy serves until the folder is read; the next page uses the folder
    // Coming back to the app reads the folder again, so a lesson added since shows up.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void live.refresh();
    });
  }
  const files = Capacitor.isNativePlatform() ? phoneFiles : memoryFiles();
  const store = await openPhoneStore(files, { onSaveError: (e) => saveProblem(e) });
  // V7: her vault's Books folder, picked once in the Files picker. Only the installed app has it.
  const books = Capacitor.isNativePlatform() ? phoneShelf(registerPlugin<BooksFolderPlugin>("BooksFolder")) : null;
  if (books) {
    setBooksFolderControl({ pick: books.pick, refresh: books.refresh });
    void books.refresh();
  }
  const app = createApp({ store, content: live ? live.get : () => bundled, contentWhere: live ? live.where : () => ({ where: "the copy built into this app", live: false, held: 0 }), port: 0, inPage: true, ...(books ? { library: books.get } : {}) });
  setTransport(async (path, init) => app.fetch(new Request(new URL(path, "http://in-page.local"), init)));
  document.documentElement.dataset.native = Capacitor.isNativePlatform() ? "ios" : "";
}

/** A failed save is said out loud, at the top of the page, until a later save works. */
function saveProblem(e: Error) {
  console.error("Saving the record failed:", e);
  let el = document.getElementById("save-problem");
  if (!el) {
    el = document.createElement("p");
    el.id = "save-problem";
    el.className = "save-problem";
    el.setAttribute("role", "alert");
    document.body.prepend(el);
  }
  el.textContent = "Your last change could not be saved to the phone. It is kept in the app and will be saved with your next change.";
}
