import AppKit

MainActor.assumeIsolated {
    let application = NSApplication.shared
    application.setActivationPolicy(.accessory)
    if CommandLine.arguments.contains("--self-test") {
        exit(SelfTest.run())
    }
    let mikica = App()
    application.delegate = mikica // a weak reference, so she is kept alive here
    withExtendedLifetime(mikica) { application.run() }
}
