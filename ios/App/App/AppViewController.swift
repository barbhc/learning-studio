import Capacitor

/// The app's bridge, with the plugins that live in this app rather than in npm packages.
class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(BooksFolderPlugin())
        bridge?.registerPluginInstance(ContentFolderPlugin())
    }
}
