/**
 * V7: on the iPhone the Library reads the vault's Books folder that Barb picked once in the Files
 * picker (docs/library.md). The phone boot fills this in; on the Mac it stays empty, because the
 * Mac server already knows where the vault is.
 */
export type BooksFolderControl = {
  /** Opens the Files picker. True when she chose a folder. */
  pick: () => Promise<boolean>;
  /** Reads the chosen folder again, so a summary added since shows up. */
  refresh: () => Promise<void>;
};

let control: BooksFolderControl | null = null;

export function setBooksFolderControl(c: BooksFolderControl | null) {
  control = c;
}

export function booksFolderControl(): BooksFolderControl | null {
  return control;
}
