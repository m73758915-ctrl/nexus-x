/**
 * Builds the document that runs inside a sandboxed iframe.
 *
 * The iframe is created with sandbox="allow-scripts" only — no
 * allow-same-origin — so user code cannot reach this app's DOM, storage or
 * cookies. The frame prints its own console, so nothing depends on a message
 * channel that could fail silently.
 */
function consoleStyle(theme: "dark" | "light"): string {
  const bg = theme === "dark" ? "#0b0f22" : "#ffffff";
  const fg = theme === "dark" ? "#eef1fb" : "#0c1030";
  const done = theme === "dark" ? "#6d779c" : "#757e9e";
  return `
  html,body{margin:0;background:${bg};color:${fg};
    font:12px/1.65 ui-monospace,"Cascadia Code",Menlo,Consolas,monospace}
  body{padding:10px 12px;min-height:100%}
  .line{white-space:pre-wrap;word-break:break-word;margin:0;unicode-bidi:plaintext;text-align:start}
  .log{color:${fg}}.warn{color:#b45309}.error{color:#be123c}.done{color:${done}}
`;
}

export function buildRunnerHtml(code: string, theme: "dark" | "light" = "dark", nonce = "", lang: "ar" | "en" = "ar"): string {
  const safeCode = code.replace(/<\/script/giu, "<\\/script");
  const safeNonce = /^[a-zA-Z0-9+/_=-]+$/.test(nonce) ? nonce : "";
  const done = lang === "ar" ? "انتهى التنفيذ." : "Finished.";

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${safeNonce}'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'"><style>${consoleStyle(theme)}</style></head>
<body>
<script nonce="${safeNonce}">
  (function () {
    var body = document.body;
    var print = function (level, args) {
      var text = Array.prototype.map.call(args, function (value) {
        if (typeof value === "string") return value;
        try { return JSON.stringify(value); } catch (error) { return String(value); }
      }).join(" ");
      var line = document.createElement("p");
      line.className = "line " + level;
      line.textContent = text;
      body.appendChild(line);
    };
    ["log", "info", "warn", "error"].forEach(function (level) {
      var original = console[level] ? console[level].bind(console) : function () {};
      console[level] = function () {
        print(level === "info" ? "log" : level, arguments);
        original.apply(console, arguments);
      };
    });
    window.addEventListener("error", function (event) {
      print("error", [event.message + (event.lineno ? "  (سطر " + event.lineno + ")" : "")]);
    });
    window.addEventListener("unhandledrejection", function (event) {
      var reason = event.reason;
      print("error", ["Unhandled promise: " + (reason && reason.message ? reason.message : String(reason))]);
    });
    try {
      ${safeCode}
      print("done", [${JSON.stringify(done)}]);
    } catch (error) {
      print("error", [error && error.name ? error.name + ": " + error.message : String(error)]);
    }
  })();
</script>
</body></html>`;
}

export function buildPreviewHtml(html: string, theme: "dark" | "light" = "dark"): string {
  const bg = theme === "dark" ? "#0b0f22" : "#ffffff";
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><style>html,body{margin:0;background:${bg}}</style></head><body>${html}</body></html>`;
}
