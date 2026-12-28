// High Heavens as a Mac app: a window around the table that web/ draws. It runs
// "Play High Heavens.command --app", which updates the game and hosts it, for as
// long as the app is open. How the two talk is described in scripts/play.js.
//
// The game is not in the app but in its own folder, a git clone, so that an
// update reaches both. mac/build.sh makes the app and tells it where that is.
//
// The app to give to a friend (mac/build.sh --share) is the exception. It has the
// game inside, with the programs it needs, and updates nothing.
import AppKit
import WebKit

/// The game inside the app, if this is the one for friends.
let packed = Bundle.main.resourceURL.map { $0.appendingPathComponent("game") }
  .flatMap { FileManager.default.fileExists(atPath: $0.path) ? $0 : nil }
let programs = Bundle.main.resourceURL!.appendingPathComponent("bin")
let gameFolder = packed ?? URL(
  fileURLWithPath: Bundle.main.object(forInfoDictionaryKey: "HighHeavensGame") as? String ?? "/")
let night = NSColor(srgbRed: 0.027, green: 0.039, blue: 0.086, alpha: 1)

/// Where games are saved: the app itself must not change.
let dataFolder =
  ProcessInfo.processInfo.environment["DATA_DIR"].map { URL(fileURLWithPath: $0) }
  ?? (packed == nil
    ? gameFolder.appendingPathComponent("var")
    : FileManager.default.homeDirectoryForCurrentUser
      .appendingPathComponent("Library/Application Support/High Heavens"))

/// The program that hosts the game.
final class Host {
  var onLine: (String) -> Void = { _ in }
  var onStop: () -> Void = {}
  private let process = Process()
  private let input = Pipe()
  private var rest = Data()

  func start() throws {
    let output = Pipe()
    process.executableURL = URL(fileURLWithPath: "/bin/bash")
    process.arguments = [
      gameFolder.appendingPathComponent("Play High Heavens.command").path, "--app",
    ]
    var environment = ProcessInfo.processInfo.environment
    // Apps do not get the PATH that Terminal has.
    environment["PATH"] =
      "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
    if packed != nil {
      process.executableURL = programs.appendingPathComponent("node")
      process.arguments = [gameFolder.appendingPathComponent("scripts/play.js").path, "--app"]
      environment["DATA_DIR"] = dataFolder.path
      environment["CLOUDFLARED"] =
        environment["CLOUDFLARED"] ?? programs.appendingPathComponent("cloudflared").path
    }
    process.environment = environment
    process.standardInput = input
    process.standardOutput = output
    process.standardError = Host.log()
    output.fileHandleForReading.readabilityHandler = { [weak self] handle in
      let data = handle.availableData
      if data.isEmpty { handle.readabilityHandler = nil }
      DispatchQueue.main.async { self?.read(data) }
    }
    process.terminationHandler = { [weak self] _ in
      DispatchQueue.main.async { self?.onStop() }
    }
    try process.run()
  }

  func send(_ word: String) {
    try? input.fileHandleForWriting.write(contentsOf: Data("\(word)\n".utf8))
  }

  /// Stops it, and gives it a moment to close the saved tables.
  func stop() {
    onStop = {}
    guard process.isRunning else { return }
    process.terminate()
    let patience = Date(timeIntervalSinceNow: 3)
    while process.isRunning && Date() < patience { usleep(20_000) }
  }

  private func read(_ data: Data) {
    rest.append(data)
    while let end = rest.firstIndex(of: 10) {
      let line = String(decoding: rest[rest.startIndex..<end], as: UTF8.self)
      rest = Data(rest[rest.index(after: end)...])
      if !line.isEmpty { onLine(line) }
    }
  }

  /// Beside the saved games, which are elsewhere during a check.
  static let logFile = dataFolder.appendingPathComponent("app.log")

  private static func log() -> FileHandle {
    try? FileManager.default.createDirectory(
      at: logFile.deletingLastPathComponent(), withIntermediateDirectories: true)
    FileManager.default.createFile(atPath: logFile.path, contents: nil)
    return FileHandle(forWritingAtPath: logFile.path) ?? .nullDevice
  }
}

/// Keys that mean nothing here stay silent instead of beeping.
final class Window: NSWindow {
  override func noResponder(for _: Selector) {}
  override var canBecomeKey: Bool { true }
}

/// Two fingers on a trackpad come closer, as in Chrome. The table knows only wheels.
let pinch = """
  let before = 1;
  addEventListener("gesturestart", (event) => {
    event.preventDefault();
    before = 1;
  }, { passive: false });
  addEventListener("gesturechange", (event) => {
    event.preventDefault();
    const deltaY = -100 * Math.log(event.scale / before);
    before = event.scale;
    const { clientX, clientY } = event;
    document.elementFromPoint(clientX, clientY)?.dispatchEvent(new WheelEvent("wheel",
      { deltaY, clientX, clientY, ctrlKey: true, bubbles: true, cancelable: true }));
  }, { passive: false });
  """

final class App: NSObject, NSApplicationDelegate {
  var window: NSWindow!
  var web: WKWebView!
  private var host: Host?
  private(set) var home: URL?
  private var visiting: URL?
  private var guests = false
  /// The start page of the game on Cloudflare, while it is up there.
  private(set) var cloud: URL?
  /// What was asked of Cloudflare and has not ended yet: up, down or delete.
  private var asked: String?
  private var quitAfter = false
  private var lastWords = ""
  private var note = ""
  private var mayLeave = false
  private var titleWatch: NSKeyValueObservation?
  private var staysAwake: NSObjectProtocol?

  private let status = NSTextField(wrappingLabelWithString: "")
  private let cancel = NSButton(title: "Cancel", target: nil, action: #selector(stopCloud))
  private let retry = NSButton(title: "Try Again", target: nil, action: #selector(startHost))
  private var waiting: NSView!

  // MARK: Starting and stopping

  func applicationDidFinishLaunching(_: Notification) {
    NSWindow.allowsAutomaticWindowTabbing = false
    NSApp.mainMenu = menus()
    makeWindow()
    startHost()
    // Behind other windows macOS slows an app down, and "your turn" comes late.
    staysAwake = ProcessInfo.processInfo.beginActivity(
      options: .userInitiatedAllowingIdleSystemSleep, reason: "A game is being hosted")
    NSApp.activate(ignoringOtherApps: true)
  }

  @objc func startHost() {
    web.isHidden = true
    waiting.isHidden = false
    retry.isHidden = true
    cancel.isHidden = true
    status.stringValue = "Waking the gods..."
    guard FileManager.default.fileExists(atPath: gameFolder.path) else {
      return failed("The game's own folder is missing. It was at \(gameFolder.path). If you moved it, run mac/build.sh there again.")
    }
    lastWords = ""
    let host = Host()
    host.onLine = { [weak self] in self?.heard($0) }
    host.onStop = { [weak self] in
      guard let self else { return }
      self.failed(self.lastWords)
      self.host = nil
      self.home = nil
      self.guests = false
      self.cloud = nil
      self.asked = nil
      self.note = ""
      self.window.subtitle = ""
    }
    do {
      try host.start()
      self.host = host
    } catch {
      failed(error.localizedDescription)
    }
  }

  private func failed(_ why: String) {
    web.isHidden = true
    waiting.isHidden = false
    let title = home == nil ? "High Heavens could not start." : "The game stopped."
    status.stringValue =
      why.isEmpty ? "\(title)\nThe reason is in \(Host.logFile.path)." : "\(title)\n\(why)"
    retry.isHidden = false
    cancel.isHidden = true
  }

  private func heard(_ line: String) {
    let parts = line.split(separator: " ", maxSplits: 1).map(String.init)
    let rest = parts.count > 1 ? parts[1] : ""
    switch parts.first {
    case "@ready":
      home = URL(string: rest)
      lastWords = ""
      goHome()
      updateApp()
    case "@guests":
      guests = rest == "yes"
    case "@note":
      note = rest
      if visiting == nil { window.subtitle = note }
    case "@cloud":
      let news = rest.split(separator: " ", maxSplits: 1).map(String.init)
      heardOfCloud(news.first ?? "", news.count > 1 ? news[1] : "")
    default:
      lastWords = line
      status.stringValue = line
    }
  }

  /// Makes a new app in the background when an update changed the app itself.
  /// It is there the next time the app opens.
  private func updateApp() {
    if packed != nil { return }
    let build = Process()
    build.executableURL = URL(fileURLWithPath: "/bin/bash")
    build.arguments = [
      gameFolder.appendingPathComponent("mac/build.sh").path, "--update",
      Bundle.main.bundlePath,
    ]
    build.standardOutput = FileHandle.nullDevice
    build.standardError = FileHandle.nullDevice
    try? build.run()
  }

  func applicationShouldTerminateAfterLastWindowClosed(_: NSApplication) -> Bool { true }

  func windowShouldClose(_: NSWindow) -> Bool { mayQuit() }

  func applicationShouldTerminate(_: NSApplication) -> NSApplication.TerminateReply {
    mayQuit() ? .terminateNow : .terminateCancel
  }

  private func mayQuit() -> Bool {
    // Closing the window asks, and then the app quits, which asks too.
    if mayLeave { return true }
    if cloud != nil { return mayLeaveCloud() }
    guard guests else { return true }
    let alert = NSAlert()
    alert.messageText = "Your friend is at the table"
    alert.informativeText =
      "The game runs on this Mac, so quitting stops it for them too. It is saved. Next time, send them the new link."
    alert.addButton(withTitle: "Keep Playing")
    alert.addButton(withTitle: "Quit")
    mayLeave = alert.runModal() == .alertSecondButtonReturn
    return mayLeave
  }

  func applicationWillTerminate(_: Notification) { host?.stop() }

  // MARK: Hosting on Cloudflare

  /// The work is done by scripts/cloud.js, which scripts/play.js runs for us.
  private func heardOfCloud(_ news: String, _ words: String) {
    switch news {
    case "say":
      if asked != nil { status.stringValue = words }
    case "failed":
      let wasUp = asked == "up"
      endOfWork()
      quitAfter = false
      if !words.isEmpty {
        tell(wasUp ? "The game is not on Cloudflare yet" : "It could not be taken down", words)
      }
    case "up":
      cloud = URL(string: words)
      if asked == "up" {
        endOfWork()
        openCloud()
      }
    default:
      cloud = nil
      guard asked == "down" || asked == "delete" else { return }
      endOfWork()
      if quitAfter {
        mayLeave = true
        return NSApp.terminate(nil)
      }
      goHome()
    }
  }
  private func work(_ what: String, _ words: String) {
    guard asked == nil, let host else { return }
    asked = what
    status.stringValue = words
    web.isHidden = true
    waiting.isHidden = false
    retry.isHidden = true
    cancel.isHidden = what != "up"
    host.send("cloud \(what)")
  }
  private func endOfWork() {
    asked = nil
    cancel.isHidden = true
    waiting.isHidden = true
    web.isHidden = false
  }
  @objc func stopCloud() { host?.send("cloud stop") }

  @objc func hostOnCloudflare() {
    if cloud != nil { return openCloud() }
    guard asked == nil else { return }
    let alert = NSAlert()
    alert.messageText = "Host on Cloudflare?"
    alert.informativeText =
      "The game then runs in your own Cloudflare account, so your friends can play while this Mac is off. The free plan is enough and needs no card.\n\nThe first time, your browser asks you to sign in, and it takes a few minutes. Only people with a link from you can get in. You can take it down at any time."
    alert.addButton(withTitle: "Host on Cloudflare")
    alert.addButton(withTitle: "Cancel")
    if alert.runModal() == .alertFirstButtonReturn { work("up", "Asking Cloudflare...") }
  }

  /// Its page for opening a table. The link holds the password.
  private func openCloud() {
    guard let cloud, let link = URL(string: cloud.absoluteString + "#online") else { return }
    visit(link)
    window.subtitle = "On Cloudflare"
  }

  @objc func takeDown() {
    guard cloud != nil, asked == nil else { return }
    let alert = NSAlert()
    alert.messageText = "Take the game down from Cloudflare?"
    alert.informativeText =
      "Nobody can play there then. Its saved games stay, and your links work again when you next put it up."
    alert.addButton(withTitle: "Take It Down")
    alert.addButton(withTitle: "Cancel")
    alert.addButton(withTitle: "Delete It with Its Games")
    switch alert.runModal() {
    case .alertFirstButtonReturn: work("down", "Taking the game down...")
    case .alertThirdButtonReturn: work("delete", "Deleting the game from Cloudflare...")
    default: break
    }
  }

  private func mayLeaveCloud() -> Bool {
    guard asked == nil else { return false }
    let alert = NSAlert()
    alert.messageText = "The game is still up on Cloudflare"
    alert.informativeText =
      "Your friends can go on playing there without this Mac, until you take it down."
      + (guests ? " A friend is also at a table on this Mac, and quitting stops that game." : "")
    alert.addButton(withTitle: "Leave It Up and Quit")
    alert.addButton(withTitle: "Take It Down and Quit")
    alert.addButton(withTitle: "Cancel")
    switch alert.runModal() {
    case .alertFirstButtonReturn: mayLeave = true
    case .alertSecondButtonReturn:
      quitAfter = true
      work("down", "Taking the game down...")
    default: break
    }
    return mayLeave
  }

  // MARK: Where the window is

  @objc func goHome() {
    visiting = nil
    window.subtitle = note
    guard let home else { return }
    web.load(URLRequest(url: home))
  }

  @objc func join() {
    let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 380, height: 24))
    field.placeholderString = "https://"
    field.usesSingleLineMode = true
    field.cell?.isScrollable = true
    let copied = NSPasteboard.general.string(forType: .string) ?? ""
    if tableLink(copied) != nil { field.stringValue = copied }
    let alert = NSAlert()
    alert.messageText = "Join a friend's game"
    alert.informativeText = "Paste the link they sent you."
    alert.accessoryView = field
    alert.addButton(withTitle: "Join")
    alert.addButton(withTitle: "Cancel")
    alert.window.initialFirstResponder = field
    guard alert.runModal() == .alertFirstButtonReturn else { return }
    guard let link = tableLink(field.stringValue) else {
      return tell(
        "That link does not work here", "Ask for it again, and copy all of it. It starts with https://.")
    }
    visit(link)
  }

  func visit(_ link: URL) {
    visiting = link
    window.subtitle = "At \(link.host ?? "a friend's table")"
    web.isHidden = false
    waiting.isHidden = true
    // A link that differs only after the # would not load the page again.
    if web.url?.host == link.host { web.load(URLRequest(url: URL(string: "about:blank")!)) }
    web.load(URLRequest(url: link))
  }

  func tableLink(_ text: String) -> URL? {
    guard let url = URL(string: text.trimmingCharacters(in: .whitespacesAndNewlines)),
      ["https", "http"].contains(url.scheme), url.host != nil,
      url.fragment?.range(of: "^[0-9a-f]{8}\\.[A-Za-z0-9_-]{16}$", options: .regularExpression)
        != nil
    else { return nil }
    return url
  }

  @objc func reload() { web.reload() }
  @objc func zoomIn() { web.pageZoom = min(web.pageZoom * 1.1, 2) }
  @objc func zoomOut() { web.pageZoom = max(web.pageZoom / 1.1, 0.5) }
  @objc func actualSize() { web.pageZoom = 1 }

  func tell(_ title: String, _ text: String) {
    let alert = NSAlert()
    alert.messageText = title
    alert.informativeText = text
    alert.runModal()
  }

  // MARK: The window and its menus

  private func makeWindow() {
    let settings = WKWebViewConfiguration()
    settings.mediaTypesRequiringUserActionForPlayback = []
    settings.userContentController.addUserScript(
      WKUserScript(source: pinch, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    #if CHECK
      settings.websiteDataStore = .nonPersistent()
      settings.userContentController.addUserScript(
        WKUserScript(source: calmly, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    #endif
    settings.userContentController.add(Asked(self), name: "cloudflare")
    web = WKWebView(frame: .zero, configuration: settings)
    web.navigationDelegate = self
    web.uiDelegate = self
    web.underPageBackgroundColor = night

    // Straight from the app: asking macOS for it can hold everything up.
    let icon = NSImageView(image: Bundle.main.image(forResource: "icon") ?? NSImage())
    icon.widthAnchor.constraint(equalToConstant: 160).isActive = true
    icon.heightAnchor.constraint(equalToConstant: 160).isActive = true
    icon.imageScaling = .scaleProportionallyUpOrDown
    status.alignment = .center
    status.textColor = .white
    status.font = .systemFont(ofSize: 15)
    status.widthAnchor.constraint(lessThanOrEqualToConstant: 460).isActive = true
    retry.target = self
    cancel.target = self
    cancel.isHidden = true
    let stack = NSStackView(views: [icon, status, retry, cancel])
    stack.orientation = .vertical
    stack.spacing = 18
    waiting = stack

    window = Window(
      contentRect: NSRect(x: 0, y: 0, width: 1440, height: 900),
      styleMask: [.titled, .closable, .miniaturizable, .resizable],
      backing: .buffered, defer: false)
    window.title = "High Heavens"
    // Smaller, the page changes to its layout for phones.
    window.minSize = NSSize(width: 1000, height: 700)
    window.appearance = NSAppearance(named: .darkAqua)
    window.titlebarAppearsTransparent = true
    window.backgroundColor = night
    window.collectionBehavior = .fullScreenPrimary
    window.isReleasedWhenClosed = false
    window.delegate = self
    let content = window.contentView!
    for view in [web!, stack] as [NSView] {
      view.translatesAutoresizingMaskIntoConstraints = false
      content.addSubview(view)
    }
    NSLayoutConstraint.activate([
      web.topAnchor.constraint(equalTo: content.topAnchor),
      web.bottomAnchor.constraint(equalTo: content.bottomAnchor),
      web.leadingAnchor.constraint(equalTo: content.leadingAnchor),
      web.trailingAnchor.constraint(equalTo: content.trailingAnchor),
      stack.centerXAnchor.constraint(equalTo: content.centerXAnchor),
      stack.centerYAnchor.constraint(equalTo: content.centerYAnchor),
    ])
    // A window larger than the screen would stick out after full screen.
    if let room = NSScreen.main?.visibleFrame.size {
      var frame = window.frame
      frame.size.width = min(frame.width, room.width)
      frame.size.height = min(frame.height, room.height)
      window.setFrame(frame, display: false)
    }
    window.center()
    #if !CHECK
      window.setFrameAutosaveName("game")
    #endif
    window.makeKeyAndOrderFront(nil)

    // The page changes its title when it is your turn and you look elsewhere.
    titleWatch = web.observe(\.title) { [weak self] web, _ in
      guard let self, !NSApp.isActive, let title = web.title, !title.isEmpty,
        title != self.window.title, NSApp.dockTile.badgeLabel == nil
      else { return }
      NSApp.dockTile.badgeLabel = "!"
      NSApp.requestUserAttention(.informationalRequest)
    }
  }

  func applicationDidBecomeActive(_: Notification) { NSApp.dockTile.badgeLabel = nil }

  private func menus() -> NSMenu {
    let bar = NSMenu()
    func add(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
      let menu = NSMenu(title: title)
      menu.items = items
      let holder = NSMenuItem()
      holder.submenu = menu
      bar.addItem(holder)
      return menu
    }
    func item(
      _ title: String, _ action: Selector, _ key: String = "",
      _ flags: NSEvent.ModifierFlags = .command
    ) -> NSMenuItem {
      let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
      item.keyEquivalentModifierMask = flags
      return item
    }
    _ = add(
      "High Heavens",
      [
        item("About High Heavens", #selector(NSApplication.orderFrontStandardAboutPanel(_:))),
        .separator(),
        item("Hide High Heavens", #selector(NSApplication.hide(_:)), "h"),
        item(
          "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h",
          [.command, .option]),
        .separator(),
        item("Quit High Heavens", #selector(NSApplication.terminate(_:)), "q"),
      ])
    _ = add(
      "Game",
      [
        item("Your Own Games", #selector(goHome), "h", [.command, .shift]),
        item("Join a Friend with a Link...", #selector(join), "j"),
        .separator(),
        item("Host on Cloudflare...", #selector(hostOnCloudflare)),
        item("Take Down from Cloudflare...", #selector(takeDown)),
        .separator(),
        item("Close Window", #selector(NSWindow.performClose(_:)), "w"),
      ])
    _ = add(
      "Edit",
      [
        item("Undo", Selector(("undo:")), "z"),
        item("Redo", Selector(("redo:")), "z", [.command, .shift]),
        .separator(),
        item("Cut", #selector(NSText.cut(_:)), "x"),
        item("Copy", #selector(NSText.copy(_:)), "c"),
        item("Paste", #selector(NSText.paste(_:)), "v"),
        item("Select All", #selector(NSText.selectAll(_:)), "a"),
      ])
    _ = add(
      "View",
      [
        item("Reload", #selector(reload), "r"),
        .separator(),
        item("Actual Size", #selector(actualSize), "0"),
        item("Zoom In", #selector(zoomIn), "+"),
        item("Zoom Out", #selector(zoomOut), "-"),
        .separator(),
        item(
          "Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
      ])
    NSApp.windowsMenu = add(
      "Window",
      [
        item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
        item("Zoom", #selector(NSWindow.performZoom(_:))),
      ])
    return bar
  }
}

extension App: NSWindowDelegate, NSMenuItemValidation {
  func validateMenuItem(_ item: NSMenuItem) -> Bool {
    switch item.action {
    case #selector(goHome): return home != nil && asked == nil
    case #selector(join): return asked == nil
    case #selector(hostOnCloudflare):
      item.title = cloud == nil ? "Host on Cloudflare..." : "Your Game on Cloudflare"
      return home != nil && asked == nil
    case #selector(takeDown): return cloud != nil && asked == nil
    case #selector(reload), #selector(zoomIn), #selector(zoomOut), #selector(actualSize):
      return !web.isHidden
    default: return true
    }
  }
}

// MARK: What the page may do

/// The game's own page asks to host on Cloudflare. Pages of other hosts may not.
final class Asked: NSObject, WKScriptMessageHandler {
  private weak var app: App?
  init(_ app: App) { self.app = app }
  func userContentController(_: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let app, message.frameInfo.isMainFrame, let home = app.home,
      message.frameInfo.securityOrigin.host == home.host,
      message.frameInfo.securityOrigin.port == home.port
    else { return }
    // This lets the page's own work end before the question holds it up.
    DispatchQueue.main.async { app.hostOnCloudflare() }
  }
}

extension App: WKNavigationDelegate, WKUIDelegate {
  func webView(
    _: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler decide: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    guard let url = action.request.url else { return decide(.cancel) }
    let ours = [home, visiting].contains { $0?.host == url.host && $0?.port == url.port }
    if ours || url.scheme == "about" { return decide(.allow) }
    // Other websites belong in the browser.
    decide(.cancel)
    openOutside(url)
  }

  func webView(
    _: WKWebView, createWebViewWith _: WKWebViewConfiguration, for action: WKNavigationAction,
    windowFeatures _: WKWindowFeatures
  ) -> WKWebView? {
    if let url = action.request.url { openOutside(url) }
    return nil
  }

  private func openOutside(_ url: URL) {
    if ["https", "http"].contains(url.scheme) { NSWorkspace.shared.open(url) }
  }

  func webView(_ web: WKWebView, didFinish _: WKNavigation!) {
    guard web.url?.scheme != "about" else { return }
    if asked != nil { return }
    web.isHidden = false
    waiting.isHidden = true
    window.makeFirstResponder(web)
  }

  func webView(
    _: WKWebView, didFailProvisionalNavigation _: WKNavigation!, withError error: Error
  ) {
    // Another page took its place.
    let error = error as NSError
    if error.code == NSURLErrorCancelled { return }
    // We refused the answer ourselves, below.
    if error.domain == "WebKitErrorDomain" && error.code == 102 { return }
    if visiting != nil {
      unreachable()
    } else {
      failed(error.localizedDescription)
    }
  }

  /// Cloudflare answers with a page of its own when the friend's game is gone.
  func webView(
    _: WKWebView, decidePolicyFor answer: WKNavigationResponse,
    decisionHandler decide: @escaping (WKNavigationResponsePolicy) -> Void
  ) {
    let status = (answer.response as? HTTPURLResponse)?.statusCode ?? 200
    guard visiting != nil, answer.isForMainFrame, status >= 400 else { return decide(.allow) }
    decide(.cancel)
    unreachable()
  }

  private func unreachable() {
    guard let place = visiting else { return }
    let mine = place.host == cloud?.host
    goHome()
    // This lets the page's own work end before the question holds it up.
    DispatchQueue.main.async { [self] in
      if mine {
        return tell(
          "Your game on Cloudflare could not be reached",
          "Is this Mac online? A new address can also take some minutes. Try again soon, with Your Game on Cloudflare in the Game menu.")
      }
      tell(
        "Your friend's game could not be reached",
        "It may be closed, or its address has changed. Ask them for a new link.")
    }
  }

  func webViewWebContentProcessDidTerminate(_ web: WKWebView) { web.reload() }

}

let app = App()
NSApplication.shared.setActivationPolicy(.regular)
NSApp.delegate = app
#if CHECK
  startCheck(app)
#endif
NSApp.run()
