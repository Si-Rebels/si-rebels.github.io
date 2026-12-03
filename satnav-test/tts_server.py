import http.server,urllib.parse,io,wave,threading
from piper import PiperVoice
V=PiperVoice.load('voice/en_GB-alan-medium.onnx');L=threading.Lock();C={}
def synth(t):
    if t in C:return C[t]
    b=io.BytesIO()
    try:
        with wave.open(b,'wb') as w: V.synthesize_wav(t.strip() or '.',w)
        d=b.getvalue()
    except Exception:
        b=io.BytesIO()
        with wave.open(b,'wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes(b'\0\0'*2205)
        d=b.getvalue()
    C[t]=d;return d
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        t=urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get('t',[''])[0]
        with L:d=synth(t)
        self.send_response(200);self.send_header('Content-Type','audio/wav');self.send_header('Content-Length',str(len(d)));self.end_headers();self.wfile.write(d)
http.server.ThreadingHTTPServer(('127.0.0.1',8765),H).serve_forever()
