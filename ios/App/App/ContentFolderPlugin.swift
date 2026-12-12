import Foundation
import Capacitor
import UIKit
import UniformTypeIdentifiers

/// C5 (docs/content-folder.md): lets the iPhone read the live content folder in iCloud Drive
/// (iCloud Drive > Learning Studio > content), so a new book or lesson shows up with no rebuild.
/// Barb picks the folder once in the Files picker; a bookmark to it is kept in UserDefaults and the
/// folder is read fresh each time the app opens or comes back to the front.
/// Read only: nothing here writes, moves or deletes a file in the folder.
@objc(ContentFolderPlugin)
public class ContentFolderPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "ContentFolderPlugin"
    public let jsName = "ContentFolder"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
    ]

    private let bookmarkKey = "contentFolderBookmark"
    private let maxFile = 4_000_000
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

    /// The paths a topics folder may hold, as in core/content-files.ts isContentPath.
    private func wanted(_ path: String) -> Bool {
        let parts = path.split(separator: "/").map(String.init)
        if parts.count == 2 { return parts[1] == "topic.json" || parts[1] == "ideas.json" }
        if parts.count == 3 {
            if parts[1] == "lessons" { return parts[2].hasSuffix(".json") }
            if parts[1] == "notes" { return parts[2].hasSuffix(".md") }
        }
        return false
    }

    private func readFolder() -> [String: Any] {
        let notFound: [String: Any] = ["found": false, "files": [Any]()]
        guard let data = UserDefaults.standard.data(forKey: bookmarkKey) else { return notFound }
        var stale = false
        guard let picked = try? URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale) else {
            return notFound
        }
        let granted = picked.startAccessingSecurityScopedResource()
        defer { if granted { picked.stopAccessingSecurityScopedResource() } }
        if stale, let fresh = try? picked.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(fresh, forKey: bookmarkKey)
        }
        let fm = FileManager.default
        // She may pick "content" or the "topics" folder inside it.
        var root = picked
        var isDir: ObjCBool = false
        if fm.fileExists(atPath: picked.appendingPathComponent("topics").path, isDirectory: &isDir), isDir.boolValue {
            root = picked.appendingPathComponent("topics")
        }

        // 1. List up to three levels (topic / lessons|notes / file). A file iCloud hasn't brought
        //    down yet is a placeholder named ".Name.icloud".
        var candidates: [(path: String, url: URL)] = []
        var listed = false
        var coordinatorError: NSError?
        NSFileCoordinator().coordinate(readingItemAt: root, options: [], error: &coordinatorError) { dir in
            func walk(_ at: URL, _ rel: String, _ depth: Int) {
                guard let items = try? fm.contentsOfDirectory(at: at, includingPropertiesForKeys: [.isDirectoryKey], options: []) else { return }
                if depth == 0 { listed = true }
                for item in items {
                    var name = item.lastPathComponent
                    if name.hasPrefix(".") && name.hasSuffix(".icloud") {
                        name = String(name.dropFirst().dropLast(".icloud".count))
                    } else if name.hasPrefix(".") { continue }
                    let path = rel.isEmpty ? name : "\(rel)/\(name)"
                    let isFolder = (try? item.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory ?? false
                    if isFolder {
                        if depth < 2 { walk(item, path, depth + 1) }
                    } else if self.wanted(path) {
                        candidates.append((path, at.appendingPathComponent(name)))
                    }
                }
            }
            walk(dir, "", 0)
        }
        if !listed {
            NSLog("ContentFolder: could not list the folder (%@)", coordinatorError?.localizedDescription ?? "no error")
            return notFound
        }

        // 2. Ask iCloud for every file not on the phone yet, then give it a little time.
        func downloaded(_ file: URL) -> Bool {
            var f = file
            f.removeAllCachedResourceValues()
            guard let status = (try? f.resourceValues(forKeys: [.ubiquitousItemDownloadingStatusKey]))?.ubiquitousItemDownloadingStatus else {
                return fm.fileExists(atPath: f.path)
            }
            return status == .current || status == .downloaded
        }
        var missing = candidates.filter { !downloaded($0.url) }
        for c in missing { try? fm.startDownloadingUbiquitousItem(at: c.url) }
        let deadline = Date().addingTimeInterval(20)
        while !missing.isEmpty && Date() < deadline {
            Thread.sleep(forTimeInterval: 0.5)
            missing = missing.filter { !downloaded($0.url) }
        }
        let waiting = Set(missing.map { $0.path })

        // 3. Read each file that is here, through the file coordinator.
        var files: [[String: Any]] = []
        var skipped: [String] = []
        for c in candidates where !waiting.contains(c.path) {
            var readError: NSError?
            var why: String?
            NSFileCoordinator().coordinate(readingItemAt: c.url, options: [], error: &readError) { at in
                if let size = (try? at.resourceValues(forKeys: [.fileSizeKey]))?.fileSize, size > self.maxFile { why = "too large"; return }
                do {
                    files.append(["path": c.path, "text": try String(contentsOf: at, encoding: .utf8)])
                } catch {
                    why = error.localizedDescription
                }
            }
            if let e = readError { why = e.localizedDescription }
            if let why = why { skipped.append("\(c.path): \(why)") }
        }
        NSLog("ContentFolder: %d listed, %d read, %d downloading, %d skipped", candidates.count, files.count, waiting.count, skipped.count)
        return ["found": true, "name": picked.lastPathComponent, "files": files, "waiting": waiting.count, "skipped": skipped]
    }
}
