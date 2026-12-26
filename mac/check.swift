// Only in the app that `mac/build.sh --check` makes: opens a table as a person
// would, prints what it found, saves pictures of the page, and quits. It keeps
// nothing it stores, and needs its own PORT and DATA_DIR (see build.sh).
#if CHECK
  import AppKit
  import WebKit

  // Without a graphics card one picture of the table takes seconds, and the page
  // gets to nothing else. So it draws only when asked, just before a picture.
  let calmly = """
    globalThis.trouble = [];
    globalThis.speakers = [];
    globalThis.AudioContext = class extends AudioContext {
      constructor(...all) { super(...all); speakers.push(this); }
    };
    addEventListener("error", (e) => trouble.push(e.message ?? `cannot load ${e.target.src ?? e.target.href}`), true);
    addEventListener("unhandledrejection", (e) => trouble.push(String(e.reason)));
    const waiting = setInterval(() => {
      if (!globalThis.table) return;
      clearInterval(waiting);
      table.scene.stop();
      table.scene.start = () => {};
    }, 20);
    """

  private let steps = """
    const until = async (find, what, seconds = 90) => {
      for (let i = 0; i < seconds * 10; i++) {
        const found = find();
        if (found) return found;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error("never saw " + what);
    };
    const see = (selector) => until(() => document.querySelector(selector), selector);
    if (step === "table") {
      const link = (await see(".link")).value;
      return { link, sound: speakers.map((x) => x.state).join() || "none", clipboard: !!navigator.clipboard, secure: isSecureContext,
        seats: Object.keys(JSON.parse(localStorage["high-heavens-seats"])).length };
    }
    // Plays some choices against the friend, and lets the gods come to rest.
    if (step === "game" || step === "joined") {
      await until(() => globalThis.table?.ui.state?.view, "the game");
      let choices = 0;
      const many = step === "game" ? 60 : 20;
      await until(() => {
        const { state, table: game } = table.ui;
        const now = state.view.decision;
        if (state.busy || !now?.choices?.length || now.kind === "wait") return false;
        const best = now.choices.filter((c) => ["invoke", "acquire"].includes(c.type));
        const from = best.length ? best : now.choices;
        game.choose(from[Math.floor(Math.random() * from.length)].id);
        return ++choices >= many || state.status === "over";
      }, "the end of my choices");
      let clock = performance.now();
      for (let i = 0; i < 400; i++) {
        table.scene.step((clock += 50));
        await new Promise((r) => setTimeout(r, 5));
      }
      const gl = document.querySelector("canvas").getContext("webgl2");
      const about = gl?.getExtension("WEBGL_debug_renderer_info");
      const start = performance.now();
      table.scene.draw(start);
      gl?.finish();
      return { choices, at: location.origin, online: table.ui.state.online,
        players: table.ui.state.players.map((p) => p.name).join(" and "),
        gods: table.stage.gods.size, sharp: devicePixelRatio, lost: gl?.isContextLost(),
        graphics: about ? gl.getParameter(about.UNMASKED_RENDERER_WEBGL) : "unknown",
        millisecondsForOnePicture: Math.round(performance.now() - start),
        broken: [...document.images].filter((x) => x.complete && !x.naturalWidth).length,
        width: innerWidth, height: innerHeight };
    }
    """

  func startCheck(_ app: App) {
    setvbuf(stdout, nil, _IONBF, 0)
    // The host stops by itself when the app is gone.
    DispatchQueue.global().asyncAfter(deadline: .now() + 300) {
      print("FAILED: it took more than 5 minutes. This is what it was doing:")
      let sample = Process()
      sample.executableURL = URL(fileURLWithPath: "/usr/bin/sample")
      sample.arguments = ["\(ProcessInfo.processInfo.processIdentifier)", "1", "-mayDie"]
      try? sample.run()
      sample.waitUntilExit()
      exit(1)
    }
    let folder = URL(fileURLWithPath: ProcessInfo.processInfo.environment["SHOTS"] ?? "/tmp")
    var friends: [Process] = []
    func end(_ words: String, _ code: Int32) -> Never {
      print(words)
      friends.forEach { $0.terminate() }
      app.applicationWillTerminate(Notification(name: NSApplication.willTerminateNotification))
      exit(code)
    }
    @MainActor func shot(_ name: String) async throws {
      _ = try await app.web.callAsyncJavaScript(
        """
        for (let i = 0; i < 300 && !(globalThis.table && document.body.classList.contains("seen")); i++)
          await new Promise((r) => setTimeout(r, 100));
        if (!globalThis.table) {
          const canvas = document.createElement("canvas");
          throw new Error(`no table. WebGL 2: ${!!canvas.getContext("webgl2")}. ${trouble.join("; ")}`);
        }
        await new Promise(requestAnimationFrame);
        table.scene.draw(performance.now());
        """,
        contentWorld: .page)
      try await Task.sleep(nanoseconds: 500_000_000)
      let image = try await app.web.takeSnapshot(configuration: nil)
      let bits = NSBitmapImageRep(data: image.tiffRepresentation!)!
      try bits.representation(using: .png, properties: [:])!
        .write(to: folder.appendingPathComponent("\(name).png"))
    }
    /// Asks for the page the way a friend's browser would, over the internet.
    func reach(_ link: String) async throws {
      guard let url = URL(string: link), url.scheme == "https" else {
        end("FAILED: the link is not a public one: \(link)", 1)
      }
      for wait in [1, 3, 6, 10, 15] {
        let answer = try? await URLSession.shared.data(from: url)
        if (answer?.1 as? HTTPURLResponse)?.statusCode == 200,
          String(decoding: answer!.0, as: UTF8.self).contains("<title>High Heavens</title>")
        {
          return print("a friend can open the link")
        }
        try await Task.sleep(nanoseconds: UInt64(wait) * 1_000_000_000)
      }
      end("FAILED: a friend cannot open the link", 1)
    }
    /// Another player, in a program of its own: mac/friend.js. Answers with its first line.
    func friend(_ how: String, _ what: String) throws -> String {
      let process = Process()
      let output = Pipe()
      process.executableURL = URL(fileURLWithPath: "/usr/bin/env")
      process.arguments = ["node", "mac/friend.js", how, what]
      process.standardOutput = output
      try process.run()
      friends.append(process)
      let line = String(decoding: output.fileHandleForReading.availableData, as: UTF8.self)
      return line.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    @MainActor func fill(_ name: String) async throws {
      _ = try await app.web.callAsyncJavaScript(
        """
        for (let i = 0; i < 100 && !document.querySelector("[name=name]"); i++)
          await new Promise((r) => setTimeout(r, 100));
        document.querySelector("[name=name]").value = name;
        """, arguments: ["name": name], contentWorld: .page)
    }
    /// Clicks with the mouse, because a page may do some things only then.
    @MainActor func click(_ selector: String) async throws {
      let find = """
        for (let i = 0; i < 100 && !document.querySelector(selector); i++)
          await new Promise((r) => setTimeout(r, 100));
        const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
        return [x + width / 2, y + height / 2];
        """
      let at = try await app.web.callAsyncJavaScript(
        find, arguments: ["selector": selector], contentWorld: .page) as! [Double]
      let spot = app.web.convert(
        NSPoint(x: at[0], y: app.web.isFlipped ? at[1] : app.web.bounds.height - at[1]), to: nil)
      for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
        app.window.sendEvent(
          NSEvent.mouseEvent(
            with: type, location: spot, modifierFlags: [],
            timestamp: ProcessInfo.processInfo.systemUptime,
            windowNumber: app.window.windowNumber, context: nil, eventNumber: 0, clickCount: 1,
            pressure: 1)!)
      }
      try await Task.sleep(nanoseconds: 700_000_000)
    }
    print("starting")
    Task { @MainActor in
      print("running")
      do {
        let start = Date()
        while app.web == nil || app.web.isHidden {
          if Date().timeIntervalSince(start) > 90 { end("FAILED: the page never opened", 1) }
          try await Task.sleep(nanoseconds: 100_000_000)
        }
        for (text, good) in [
          ("https://a.example/web/#0123abcd.abcdefghijklmno-", true),
          ("http://10.0.0.5:4747/web/#0123abcd.abcdefghijklmno-", true),
          ("https://a.example/web/", false), ("https://a.example/web/#0123abcd.abc", false),
          ("file:///web/#0123abcd.abcdefghijklmno-", false), ("hello", false),
        ] where (app.tableLink(text) != nil) != good {
          end("FAILED: the app takes the wrong links, such as \(text)", 1)
        }
        print("open after \(Date().timeIntervalSince(start)) s")
        // Without a title bar, a tiling window manager leaves its size alone.
        app.window.styleMask = .borderless
        app.window.setFrame(NSRect(x: 100, y: 80, width: 1440, height: 900), display: true)
        try await Task.sleep(nanoseconds: 1_000_000_000)
        print("visible: \(app.window.occlusionState.contains(.visible)), screen: \(NSScreen.main?.frame ?? .zero)")
        try await shot("start")
        print("first picture taken")
        try await click("[data-go=online]")
        try await fill("Ann")
        try await click("button.main")
        for step in ["table", "game"] {
          let found = try await app.web.callAsyncJavaScript(
            steps, arguments: ["step": step], contentWorld: .page)
          print("\(step): \(found ?? "nothing")")
          if step == "table", let link = (found as? [String: Any])?["link"] as? String {
            NSPasteboard.general.clearContents()
            try await click("[data-go=copy]")
            if NSPasteboard.general.string(forType: .string) != link {
              end("FAILED: Copy the link did not copy it", 1)
            }
            print("the link can be copied")
            try await reach(link)
            _ = try friend("join", link) // over the internet, like a real one
          }
          // Panels fade in.
          try await Task.sleep(nanoseconds: 800_000_000)
          try await shot(step)
        }
        // The other way round: somebody else hosts, and the app joins by link.
        app.visit(URL(string: try friend("host", "\(5900)"))!)
        try await Task.sleep(nanoseconds: 3_000_000_000)
        try await fill("Ann")
        try await click("button.main")
        let found = try await app.web.callAsyncJavaScript(
          steps, arguments: ["step": "joined"], contentWorld: .page)
        print("joined: \(found ?? "nothing")")
        try await shot("joined")
        friends.forEach { $0.terminate() }
        end("PASSED", 0)
      } catch {
        let image = try? await app.web.takeSnapshot(configuration: nil)
        if let data = image?.tiffRepresentation {
          try? NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:])?
            .write(to: folder.appendingPathComponent("failed.png"))
        }
        end("FAILED: \(error)", 1)
      }
    }
  }
#endif
