import glob,os,numpy as np,torch,soundfile as sf,random,time,pickle,warnings;warnings.filterwarnings('ignore')
from speechbrain.inference.speaker import EncoderClassifier
torch.set_num_threads(1)
c=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",savedir="ecapa",run_opts={"device":"cpu"})
def emb(x): return c.encode_batch(torch.tensor(x,dtype=torch.float32)[None])[0,0].numpy()
try: R=pickle.load(open('ecapa_ref.pkl','rb'))
except Exception: R={}
random.seed(3);t0=time.time()
for f in sorted(glob.glob('slr/ref/*/*.wav')):
    if f in R: continue
    if time.time()-t0>85: break
    try:x,sr=sf.read(f)
    except Exception:continue
    x=x if x.ndim==1 else x[:,0]
    if sr!=16000: import torchaudio;x=torchaudio.functional.resample(torch.tensor(x,dtype=torch.float32),sr,16000).numpy()
    ws=[]
    for _ in range(2):
        L=int(random.uniform(.5,1.5)*16000)
        if len(x)<L+16000: continue
        s=random.randint(0,len(x)-L);ws.append(emb(x[s:s+L].astype(np.float32)))
    R[f]=(f.split('/')[2].split('_')[0],os.path.basename(f).split('_')[1],ws)
pickle.dump(R,open('ecapa_ref.pkl','wb'));print(len(R))
