import Foundation
import Capacitor
import UIKit
import UniformTypeIdentifiers

/// V7 (docs/library.md): lets the Library read Barb's Obsidian vault's Books folder on the iPhone.
/// She picks the folder once in the Files picker; a bookmark to it is kept in UserDefaults, and the
/// folder's markdown files are read fresh each time the Library opens.
/// Read only (V2): nothing here writes, moves or deletes a file in the folder.
@objc(BooksFolderPlugin)
public class BooksFolderPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "BooksFolderPlugin"
    public let jsName = "BooksFolder"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
    ]

    private let bookmarkKey = "booksFolderBookmark"
    private let maxFile = 2_000_000
    private var pendingPick: CAPPluginCall?

    // MARK: pick

    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [UTType.folder], asCopy: false)
            picker.delegate = self
            picker.allowsMultipleSelection = false
            self.pendingPick?.resolve(["picked": false])
            self.pendingPick = call
            self.bridge?.viewController?.present(picker, animated: true)
        }
    }

    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = pendingPick else { return }
        pendingPick = nil
        guard let url = urls.first else {
            call.resolve(["picked": false])
            return
        }
        let granted = url.startAccessingSecurityScopedResource()
        defer { if granted { url.stopAccessingSecurityScopedResource() } }
        do {
            let data = try url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
            UserDefaults.standard.set(data, forKey: bookmarkKey)
            call.resolve(["picked": true, "name": url.lastPathComponent])
        } catch {
            call.reject("The phone could not remember that folder: \(error.localizedDescription)")
        }
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pendingPick?.resolve(["picked": false])
        pendingPick = nil
    }

    // MARK: read

    @objc func read(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .userInitiated).async {
            call.resolve(self.readFolder())
        }
    }

    private func readFolder() -> [String: Any] {
        let notFound: [String: Any] = ["found": false, "files": [Any]()]
        guard let data = UserDefaults.standard.data(forKey: bookmarkKey) else { return notFound }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale) else {
            return notFound
        }
        let granted = url.startAccessingSecurityScopedResource()
        defer { if granted { url.stopAccessingSecurityScopedResource() } }
        if stale, let fresh = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(fresh, forKey: bookmarkKey)
        }

        let fm = FileManager.default
        let keys: [URLResourceKey] = [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey, .ubiquitousItemDownloadingStatusKey]
        let day = DateFormatter()
        day.calendar = Calendar(identifier: .gregorian)
        day.locale = Locale(identifier: "en_US_POSIX")
        day.dateFormat = "yyyy-MM-dd"

        var files: [[String: Any]] = []
        var waiting = 0
        var listed = false
        var coordinatorError: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinatorError) { dir in
            guard let items = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys, options: []) else { return }
            listed = true
            for item in items {
                let name = item.lastPathComponent
                // A file iCloud hasn't brought to the phone yet shows as ".Name.md.icloud": ask for it,
                // and it appears on a later visit.
                if name.hasPrefix(".") && name.hasSuffix(".icloud") {
                    try? fm.startDownloadingUbiquitousItem(at: item)
                    waiting += 1
                    continue
                }
                guard name.lowercased().hasSuffix(".md"), !name.hasPrefix(".") else { continue }
                let values = try? item.resourceValues(forKeys: Set(keys))
                if values?.isRegularFile == false { continue }
                if let size = values?.fileSize, size > maxFile { continue }
                if let status = values?.ubiquitousItemDownloadingStatus, status != .current {
                    try? fm.startDownloadingUbiquitousItem(at: item)
                    if status == .notDownloaded {
                        waiting += 1
                        continue
                    }
                }
                guard let text = try? String(contentsOf: item, encoding: .utf8) else { continue }
                var file: [String: Any] = ["name": name, "text": text]
                if let modified = values?.contentModificationDate { file["modified"] = day.string(from: modified) }
                files.append(file)
            }
        }
        if !listed { return notFound }
        return ["found": true, "name": url.lastPathComponent, "files": files, "waiting": waiting]
    }
}
