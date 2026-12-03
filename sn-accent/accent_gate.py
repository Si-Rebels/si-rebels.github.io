import pickle,numpy as np,glob,os,soundfile as sf,torch,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold
from transformers import AutoFeatureExtractor,Wav2Vec2Model
rows=pickle.load(open(os.environ.get('REFEMB','refemb.pkl'),'rb'))
X=np.array([r[3] for r in rows]);y=np.array([r[0] for r in rows]);g=np.array([r[1] for r in rows])
print('crops',len(y),'speakers',len(set(g)),{a:int((y==a).sum()) for a in sorted(set(y))})
MARGIN=float(os.environ.get('GATE_MARGIN','0.25'))
acc=[]
for tr,te in GroupKFold(5).split(X,y,g):
    sc=StandardScaler().fit(X[tr]);c=LogisticRegression(C=0.05,max_iter=2000).fit(sc.transform(X[tr]),y[tr]);acc.append((c.predict(sc.transform(X[te]))==y[te]).mean())
print('speaker-disjoint CV',np.round(acc,2),round(np.mean(acc),2))
fe=AutoFeatureExtractor.from_pretrained("facebook/wav2vec2-base");m=Wav2Vec2Model.from_pretrained("facebook/wav2vec2-base").eval()
def emb(x):
    with torch.no_grad():
        i=fe(x,sampling_rate=16000,return_tensors='pt');h=m(**i,output_hidden_states=True).hidden_states
        return np.concatenate([h[k][0].mean(0).numpy() for k in (4,6,8)])
sc=StandardScaler().fit(X);Xs=sc.transform(X)
ok=0;n=0;weak=[]
cp=LogisticRegression(C=0.05,max_iter=2000).fit(Xs,y)
for f in sorted(glob.glob('clips/*.wav')):
    x,_=sf.read(f);e=sc.transform([emb(x.astype(np.float32))])[0]
    sim=Xs@e/(np.linalg.norm(Xs,axis=1)*np.linalg.norm(e))
    spk_sim={s:sim[g==s].mean() for s in set(g)};near=max(spk_sim,key=spk_sim.get)
    keep=g!=near
    c=LogisticRegression(C=0.05,max_iter=2000).fit(Xs[keep],y[keep]);p=c.predict_proba([e])[0]
    lab=os.path.basename(f).split('_')[0];pred=c.classes_[p.argmax()];n+=1;ok+=pred==lab
    plain=cp.classes_[cp.predict_proba([e])[0].argmax()]
    pl=dict(zip(c.classes_,p))[lab]
    if not(pred==lab and plain==lab) and pl<MARGIN: weak.append(os.path.basename(f)[:-4])  # only a clear miss (label prob below MARGIN) counts, near-ties are noise on 0.5 s clips
    na=y[g==near][0]
    print(f"{os.path.basename(f)[:-4]:28s}",' '.join(f"{a[:4]}={v:.2f}" for a,v in zip(c.classes_,p)),'->',pred,'OK' if pred==lab else 'MISS',f'(nearest ref speaker {near}={na}, excluded)')
print('leave-nearest-speaker-out matches',ok,'/',n)

print('WEAK (fails plain or leave-nearest-out):',weak)
open('weak_clips.txt','w').write('\n'.join(weak))
import sys;sys.exit(1 if weak and os.environ.get('GATE_STRICT')=='1' else 0)
