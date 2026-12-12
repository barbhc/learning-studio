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

        // 1. List the folder. A summary iCloud hasn't brought to the phone yet is either a
        //    placeholder named ".Name.md.icloud" or a real name whose contents aren't here yet.
        var candidates: [URL] = []
        var listed = false
        var coordinatorError: NSError?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinatorError) { dir in
            guard let items = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys, options: []) else { return }
            listed = true
            for item in items {
                var name = item.lastPathComponent
                if name.hasPrefix(".") && name.hasSuffix(".icloud") {
                    name = String(name.dropFirst().dropLast(".icloud".count))
                }
                guard name.lowercased().hasSuffix(".md"), !name.hasPrefix(".") else { continue }
                candidates.append(dir.appendingPathComponent(name))
            }
        }
        if !listed {
            NSLog("BooksFolder: could not list the folder (%@), access %@", coordinatorError?.localizedDescription ?? "no error", granted ? "granted" : "not granted")
            return notFound
        }

        // 2. Ask iCloud for every summary not on the phone yet, then give it a little time.
        func downloaded(_ file: URL) -> Bool {
            var f = file
            f.removeAllCachedResourceValues()
            guard let status = (try? f.resourceValues(forKeys: [.ubiquitousItemDownloadingStatusKey]))?.ubiquitousItemDownloadingStatus else {
                return fm.fileExists(atPath: f.path) // not an iCloud file: it's here if it exists
            }
            return status == .current || status == .downloaded
        }
        var missing = candidates.filter { !downloaded($0) }
        for file in missing { try? fm.startDownloadingUbiquitousItem(at: file) }
        let deadline = Date().addingTimeInterval(20)
        while !missing.isEmpty && Date() < deadline {
            Thread.sleep(forTimeInterval: 0.5)
            missing = missing.filter { !downloaded($0) }
        }
        let waitingSet = Set(missing.map { $0.lastPathComponent })

        // 3. Read each summary that is here, through the file coordinator, as iCloud expects.
        var files: [[String: Any]] = []
        var skipped: [String] = []
        for file in candidates where !waitingSet.contains(file.lastPathComponent) {
            var readError: NSError?
            var why: String?
            NSFileCoordinator().coordinate(readingItemAt: file, options: [], error: &readError) { at in
                let values = try? at.resourceValues(forKeys: Set(keys))
                if values?.isRegularFile == false { why = "not a file"; return }
                if let size = values?.fileSize, size > maxFile { why = "too large"; return }
                do {
                    let text = try String(contentsOf: at, encoding: .utf8)
                    var entry: [String: Any] = ["name": file.lastPathComponent, "text": text]
                    if let modified = values?.contentModificationDate { entry["modified"] = day.string(from: modified) }
                    files.append(entry)
                } catch {
                    why = error.localizedDescription
                }
            }
            if let e = readError { why = e.localizedDescription }
            if let why = why {
                skipped.append("\(file.lastPathComponent): \(why)")
                NSLog("BooksFolder: skipped %@: %@", file.lastPathComponent, why)
            }
        }
        NSLog("BooksFolder: %d listed, %d read, %d downloading, %d skipped, access %@", candidates.count, files.count, waitingSet.count, skipped.count, granted ? "granted" : "not granted")
        let waiting = waitingSet.count
        return ["found": true, "name": url.lastPathComponent, "files": files, "waiting": waiting, "listed": candidates.count, "skipped": skipped]
    }
}
