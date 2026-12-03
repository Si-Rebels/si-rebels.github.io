# Deterministic reference embedding build. Per-file seeding (crc32 of the relative path), no time budget, no resume state.
import glob,os,sys,pickle,zlib,random,numpy as np,torch,soundfile as sf
from transformers import AutoFeatureExtractor,Wav2Vec2Model
torch.set_num_threads(2)
fe=AutoFeatureExtractor.from_pretrained("facebook/wav2vec2-base");m=Wav2Vec2Model.from_pretrained("facebook/wav2vec2-base").eval()
def emb(x):
    with torch.no_grad():
        i=fe(x,sampling_rate=16000,return_tensors='pt');h=m(**i,output_hidden_states=True).hidden_states
        return np.concatenate([h[k][0].mean(0).numpy() for k in (4,6,8)])
out=sys.argv[1] if len(sys.argv)>1 else 'refemb.pkl'
rows=[]
for f in sorted(glob.glob('slr/ref/*/*.wav')):
    acc=f.split('/')[2].split('_')[0];spk=os.path.basename(f).split('_')[1]
    try:x,sr=sf.read(f)
    except Exception:continue
    x=x if x.ndim==1 else x[:,0]
    if sr!=16000:
        import torchaudio;x=torchaudio.functional.resample(torch.tensor(x,dtype=torch.float32),sr,16000).numpy()
    x=x.astype(np.float32);rng=random.Random(zlib.crc32(f.encode()))
    for _ in range(3):
        L=int(rng.uniform(.5,1.5)*16000)
        if len(x)<L+16000:continue
        best=None
        for _ in range(8):
            s=rng.randint(0,len(x)-L);w=x[s:s+L];e=np.abs(w).mean()
            if best is None or e>best[0]:best=(e,w)
        rows.append((acc,spk,f,emb(best[1])))
pickle.dump(rows,open(out,'wb'));print('rows',len(rows))
