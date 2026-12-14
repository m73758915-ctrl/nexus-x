/**
 * Builds the document that runs inside a sandboxed iframe.
 *
 * The iframe is created with sandbox="allow-scripts" only — no
 * allow-same-origin — so user code cannot reach this app's DOM, storage or
 * cookies. The frame prints its own console, so nothing depends on a message
 * channel that could fail silently.
 */
const CONSOLE_STYLE = `
  html,body{margin:0;background:transparent;color:#eef1fb;
    font:12px/1.65 ui-monospace,"Cascadia Code",Menlo,Consolas,monospace}
  body{padding:10px 12px;min-height:100%}
  .line{white-space:pre-wrap;word-break:break-word;margin:0}
  .log{color:#eef1fb}.warn{color:#fbbf24}.error{color:#fb7185}.done{color:#6d779c}
`;

export function buildRunnerHtml(code: string): string {
  const safeCode = code.replace(/<\/script>/giu, "<\\/script>");

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>${CONSOLE_STYLE}</style></head>
<body>
<script>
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
      print("done", ["— انتهى التنفيذ —"]);
    } catch (error) {
      print("error", [error && error.name ? error.name + ": " + error.message : String(error)]);
    }
  })();
</script>
</body></html>`;
}

export function buildPreviewHtml(html: string): string {
  return html;
}
