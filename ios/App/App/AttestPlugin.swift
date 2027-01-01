import Capacitor
import CryptoKit
import DeviceCheck

// Apple's App Attest: a key that only the real app on a real iPhone can have. What it is used for is in src/platform/attest.js.
@objc(AttestPlugin)
class AttestPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "AttestPlugin"
    let jsName = "Attest"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "supported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "make", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "attest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sign", returnType: CAPPluginReturnPromise)
    ]

    private let service = DCAppAttestService.shared

    @objc func supported(_ call: CAPPluginCall) {
        call.resolve(["yes": service.isSupported])
    }

    @objc func make(_ call: CAPPluginCall) {
        service.generateKey { id, error in
            guard let id = id, error == nil else { return self.fail(call, error) }
            call.resolve(["id": id])
        }
    }

    @objc func attest(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let challenge = call.getString("challenge") else { return fail(call, nil) }
        service.attestKey(id, clientDataHash: hash(challenge)) { attestation, error in
            guard let attestation = attestation, error == nil else { return self.fail(call, error) }
            call.resolve(["attestation": attestation.base64EncodedString()])
        }
    }

    @objc func sign(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let text = call.getString("text") else { return fail(call, nil) }
        service.generateAssertion(id, clientDataHash: hash(text)) { assertion, error in
            guard let assertion = assertion, error == nil else { return self.fail(call, error) }
            call.resolve(["assertion": assertion.base64EncodedString()])
        }
    }

    private func hash(_ text: String) -> Data {
        Data(SHA256.hash(data: Data(text.utf8)))
    }

    private func fail(_ call: CAPPluginCall, _ error: Error?) {
        var code = "failed"
        if let known = error as? DCError {
            if known.code == .serverUnavailable { code = "busy" }
            if known.code == .invalidKey { code = "gone" }
        }
        call.reject(error?.localizedDescription ?? "nothing to work with", code)
    }
}
