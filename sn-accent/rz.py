import io,zipfile,urllib.request,sys,os,random
class R(io.RawIOBase):
    def __init__(s,u):
        s.u=u;s.p=0;r=urllib.request.urlopen(urllib.request.Request(u,method='HEAD'));s.n=int(r.headers['Content-Length'])
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):
        s.p={0:o,1:s.p+o,2:s.n+o}[w];return s.p
    def read(s,k=-1):
        if k<0:k=s.n-s.p
        k=min(k,s.n-s.p)
        if k<=0:return b''
        rq=urllib.request.Request(s.u,headers={'Range':f'bytes={s.p}-{s.p+k-1}'});d=urllib.request.urlopen(rq).read();s.p+=len(d);return d
    def readinto(s,b):
        d=s.read(len(b));b[:len(d)]=d;return len(d)
name,N=sys.argv[1],int(sys.argv[2])
z=zipfile.ZipFile(io.BufferedReader(R(f'https://openslr.trmal.net/resources/83/{name}.zip'),buffer_size=1<<16))
fs=[i for i in z.infolist() if i.filename.endswith('.wav')]
random.seed(1);random.shuffle(fs)
os.makedirs(f'ref/{name}',exist_ok=True)
for i in fs[:N]:
    open(f'ref/{name}/'+os.path.basename(i.filename),'wb').write(z.read(i))
print(name,len(fs),'files; got',N)
