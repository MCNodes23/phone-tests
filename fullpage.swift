// Draws a whole web page as a PDF with Apple's own engine, as the iPhone's "Full Page" screenshot does.
import AppKit
import WebKit
final class Printer: NSObject, WKNavigationDelegate {
  let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 393, height: 852))
  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 9) {
      view.evaluateJavaScript("document.documentElement.scrollHeight") { height, _ in
        let options = WKPDFConfiguration()
        options.rect = CGRect(x: 0, y: 0, width: 393, height: (height as? Double) ?? 852)
        view.createPDF(configuration: options) { result in
          guard case .success(let data) = result else { print("no PDF: \(result)"); exit(1) }
          try! data.write(to: URL(fileURLWithPath: CommandLine.arguments[2])); exit(0)
        }
      }
    }
  }
}
let app = NSApplication.shared
let printer = Printer()
let window = NSWindow(contentRect: printer.view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
window.contentView = printer.view
window.orderFront(nil)
printer.view.navigationDelegate = printer
printer.view.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1"
printer.view.load(URLRequest(url: URL(string: CommandLine.arguments[1])!))
app.run()
