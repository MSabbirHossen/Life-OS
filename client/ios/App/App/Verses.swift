import Capacitor
import UserNotifications

/// "Mark as read" on a verse or hadith notification does not open the app, and iOS
/// may start the app just for it, before the page exists. So it is kept here until
/// the page takes it; everything else goes on to Capacitor.
class VerseReads: NSObject, UNUserNotificationCenterDelegate {
    static let shared = VerseReads()

    private static let key = "verseReads"
    private weak var capacitor: UNUserNotificationCenterDelegate?
    private var early: [UNNotificationResponse] = []
    var onRead: (() -> Void)?

    /// Before the app has finished launching, so iOS delivers what started it.
    func start() {
        UNUserNotificationCenter.current().delegate = self
    }

    /// Capacitor made itself the delegate when its page loaded: stay in front of it.
    func passOnToCapacitor() {
        let center = UNUserNotificationCenter.current()
        guard let delegate = center.delegate, delegate !== self else { return }
        capacitor = delegate
        center.delegate = self
        let waiting = early
        early = []
        for response in waiting {
            delegate.userNotificationCenter?(center, didReceive: response, withCompletionHandler: {})
        }
    }

    func take() -> [[String: Any]] {
        let reads = UserDefaults.standard.array(forKey: Self.key) as? [[String: Any]] ?? []
        UserDefaults.standard.removeObject(forKey: Self.key)
        return reads
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        guard let show = capacitor?.userNotificationCenter(_:willPresent:withCompletionHandler:) else {
            completionHandler([.banner, .list, .sound])
            return
        }
        show(center, notification, completionHandler)
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        // The button's id is in src/utils/verses.js, the item in the notification's `extra`.
        let extra = response.notification.request.content.userInfo["cap_extra"] as? [AnyHashable: Any]
        if response.actionIdentifier == "read", let item = extra?["item"] as? String {
            var reads = UserDefaults.standard.array(forKey: Self.key) as? [[String: Any]] ?? []
            reads.append(["item": item, "at": (Date().timeIntervalSince1970 * 1000).rounded()])
            UserDefaults.standard.set(reads, forKey: Self.key)
            onRead?()
            completionHandler()
        } else if let open = capacitor?.userNotificationCenter(_:didReceive:withCompletionHandler:) {
            open(center, response, completionHandler)
        } else {
            early.append(response)
            completionHandler()
        }
    }
}

/// Hands them to the page (src/utils/nativeVerses.js).
@objc(VersesPlugin)
class VersesPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "VersesPlugin"
    let jsName = "LifeVerses"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "takeReads", returnType: CAPPluginReturnPromise)
    ]

    override func load() {
        VerseReads.shared.onRead = { [weak self] in self?.notifyListeners("read", data: [:]) }
    }

    @objc func takeReads(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["reads": VerseReads.shared.take()])
        }
    }
}
