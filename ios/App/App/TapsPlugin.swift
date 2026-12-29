import Capacitor
import UIKit

// The small taps in the hand. Each kind is made once and kept ready: to make one anew at every landing held up the picture.
@objc(TapsPlugin)
class TapsPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "TapsPlugin"
    let jsName = "Taps"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ready", returnType: CAPPluginReturnNone),
        CAPPluginMethod(name: "tap", returnType: CAPPluginReturnNone)
    ]

    private lazy var light = UIImpactFeedbackGenerator(style: .light)
    private lazy var medium = UIImpactFeedbackGenerator(style: .medium)
    private lazy var heavy = UIImpactFeedbackGenerator(style: .heavy)
    private lazy var success = UINotificationFeedbackGenerator()

    // The phone falls asleep again a second or two after this.
    @objc func ready(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.light.prepare()
            self.medium.prepare()
        }
    }

    @objc func tap(_ call: CAPPluginCall) {
        let kind = call.getString("kind")
        DispatchQueue.main.async {
            switch kind {
            case "medium": self.medium.impactOccurred()
            case "heavy": self.heavy.impactOccurred()
            case "success": self.success.notificationOccurred(.success)
            default: self.light.impactOccurred()
            }
        }
    }
}
