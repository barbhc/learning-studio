/**
 * C5: on the iPhone, Settings lets her pick the live content folder in iCloud Drive
 * (docs/content-folder.md). The phone boot fills this in; on the Mac it stays empty, because the
 * Mac server finds the folder itself.
 */
export type ContentFolderControl = {
  /** Opens the Files picker. True when she chose a folder. */
  pick: () => Promise<boolean>;
  /** Reads the chosen folder again. */
  refresh: () => Promise<void>;
};

let control: ContentFolderControl | null = null;

export function setContentFolderControl(c: ContentFolderControl | null) {
  control = c;
}

export function contentFolderControl(): ContentFolderControl | null {
  return control;
}
