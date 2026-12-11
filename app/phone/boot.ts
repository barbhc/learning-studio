import { Capacitor, registerPlugin } from "@capacitor/core";
import packed from "virtual:phone-content";
import { createApp } from "../../server/app.ts";
import { setTransport } from "../api.ts";
import { setBooksFolderControl } from "../books-folder.ts";
import { phoneShelf, type BooksFolderPlugin } from "./books.ts";
import { unpackContent } from "./content.ts";
import { phoneFiles } from "./files.ts";
import { memoryFiles, openPhoneStore } from "./store.ts";

/**
 * The phone app has no server to call. It runs the Mac server's own routes (server/app.ts)
 * inside the page, over the content bundled when the app was built and the record kept in the
 * phone's files. Everything works with no network.
 *
 * The Library reads the Books folder she picked on the phone (app/phone/books.ts).
 *
 * Not on the phone yet: the Ask box (it needs Claude on her Mac), adding a topic's sources
 * (authoring runs on the Mac), and the iCloud Drive record.
 */
export async function bootPhone() {
  const content = unpackContent(packed);
  const files = Capacitor.isNativePlatform() ? phoneFiles : memoryFiles();
  const store = await openPhoneStore(files, { onSaveError: (e) => saveProblem(e) });
  // V7: her vault's Books folder, picked once in the Files picker. Only the installed app has it.
  const books = Capacitor.isNativePlatform() ? phoneShelf(registerPlugin<BooksFolderPlugin>("BooksFolder")) : null;
  if (books) {
    setBooksFolderControl({ pick: books.pick, refresh: books.refresh });
    void books.refresh();
  }
  const app = createApp({ store, content: () => content, port: 0, inPage: true, ...(books ? { library: books.get } : {}) });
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
