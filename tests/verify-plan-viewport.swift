import AppKit
import WebKit
final class Check:NSObject,WKNavigationDelegate {
 let web:WKWebView;let window:NSWindow;let url:URL;var polls=0;var lastResize=0
 init(_ filename:String){
  let config=WKWebViewConfiguration();config.websiteDataStore = .nonPersistent()
  let size=NSRect(x:0,y:0,width:Double(CommandLine.arguments[2])!,height:Double(CommandLine.arguments[3])!)
  web=WKWebView(frame:size,configuration:config);window=NSWindow(contentRect:size,styleMask:[.borderless],backing:.buffered,defer:false);url=URL(fileURLWithPath:filename)
  super.init();window.contentView=web;web.navigationDelegate=self;window.orderFrontRegardless()
 }
 func start(){
  WKContentRuleListStore.default().compileContentRuleList(forIdentifier:"NoNetwork",encodedContentRuleList:"[{\"trigger\":{\"url-filter\":\"^https?://\"},\"action\":{\"type\":\"block\"}}]"){list,error in
   if let list=list{self.web.configuration.userContentController.add(list)}
   self.web.loadFileURL(self.url,allowingReadAccessTo:self.url.deletingLastPathComponent())
  }
 }
 func webView(_ view:WKWebView,didFinish navigation:WKNavigation!){
  web.evaluateJavaScript("(async()=>await window.checkPromise)().then(v=>window.checkResult={ok:true,value:v},e=>window.checkResult={ok:false,value:e.message});undefined"){_,error in
   if let error=error{print(error);exit(1)};self.poll()
  }
 }
 func poll(){polls+=1;web.evaluateJavaScript("({result:window.checkResult??null,resize:window.fixtureResize??null})"){value,error in
  let packet=value as? [String:Any] ?? [:]
  if let resize=packet["resize"] as? [String:Any],let id=resize["id"] as? Int,id != self.lastResize,let w=resize["width"] as? Double,let h=resize["height"] as? Double{self.lastResize=id;let size=NSSize(width:w,height:h);self.window.setContentSize(size);self.web.setFrameSize(size)}
  if let result=packet["result"] as? [String:Any]{print(result["value"] ?? "");self.web.takeSnapshot(with:nil){img,error in
   if let img=img,let data=img.tiffRepresentation,let rep=NSBitmapImageRep(data:data),let png=rep.representation(using:.png,properties:[:]){try? png.write(to:URL(fileURLWithPath:CommandLine.arguments[4]))};exit(result["ok"] as? Bool == true ? 0:1)};return}
  if self.polls>100{print("Timed out");exit(1)}
  DispatchQueue.main.asyncAfter(deadline:.now()+0.1){self.poll()}
 }}
}
let application=NSApplication.shared;application.setActivationPolicy(.prohibited)
let check=Check(CommandLine.arguments[1]);check.start();application.run()
