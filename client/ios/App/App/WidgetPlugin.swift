import Capacitor
import WidgetKit

/// Receives what the home screen widget shows (src/utils/widget.js) and leaves
/// it where the widget can read it.
@objc(WidgetPlugin)
class WidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WidgetPlugin"
    let jsName = "LifeWidget"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    // Also in LifeWidget.swift and both .entitlements files.
    private static let appGroup = "group.com.msabbirhossen.lifeos"

    @objc func update(_ call: CAPPluginCall) {
        guard let data = call.getString("data") else {
            call.reject("data is missing")
            return
        }
        guard let defaults = UserDefaults(suiteName: Self.appGroup) else {
            call.reject("The app group is not set up")
            return
        }
        // iOS limits widget refreshes, so only ask when something changed.
        if defaults.string(forKey: "widget") != data {
            defaults.set(data, forKey: "widget")
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }
}
