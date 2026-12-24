import SwiftUI
import Capacitor

/// The web app's screen, with the iOS swipe from the left edge to go back.
class LifeOSViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetPlugin())
        bridge?.registerPluginInstance(VersesPlugin())
        VerseReads.shared.passOnToCapacitor()
        webView?.allowsBackForwardNavigationGestures = true
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        LifeOSViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
