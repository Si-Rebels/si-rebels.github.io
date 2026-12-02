import http.server,subprocess,urllib.parse,sys
import threading
L=threading.Lock();C={}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        t=urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get('t',[''])[0]
        import tempfile,os
        with L:
         if t in C: d=C[t]
         else:
          O=tempfile.mktemp(suffix='.wav');subprocess.run([sys.executable,'-m','piper','-m','voice/en_GB-alan-medium.onnx','-f',O],input=(t.strip() or '.').encode(),capture_output=True);d=open(O,'rb').read();os.remove(O);C[t]=d
        #OUT=tempfile.mktemp(suffix='.wav');w=subprocess.run([sys.executable,'-m','piper','-m','voice/en_GB-alan-medium.onnx','-f',OUT],input=t.encode(),capture_output=True)
        self.send_response(200);self.send_header('Content-Type','audio/wav');self.send_header('Access-Control-Allow-Origin','*');self.send_header('Content-Length',str(len(d)));self.end_headers();self.wfile.write(d)
http.server.ThreadingHTTPServer(('127.0.0.1',8765),H).serve_forever()
