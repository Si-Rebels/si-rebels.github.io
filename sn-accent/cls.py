import pickle,numpy as np,glob,os,soundfile as sf,torch
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold
rows=pickle.load(open('refemb.pkl','rb'))
X=np.array([r[3] for r in rows]);y=np.array([r[0] for r in rows]);g=np.array([r[1] for r in rows])
print('crops',len(y),{a:(y==a).sum() for a in set(y)},'speakers',len(set(g)))
acc=[];cm={}
for tr,te in GroupKFold(5).split(X,y,g):
    sc=StandardScaler().fit(X[tr]);c=LogisticRegression(C=0.05,max_iter=2000).fit(sc.transform(X[tr]),y[tr])
    p=c.predict(sc.transform(X[te]));acc.append((p==y[te]).mean())
    for a,b in zip(y[te],p):cm[(a,b)]=cm.get((a,b),0)+1
print('speaker-disjoint 5-fold acc per fold',np.round(acc,2),'mean',round(np.mean(acc),2),'chance 0.33')
print({k:v for k,v in sorted(cm.items())})
import importlib.util
spec=importlib.util.spec_from_file_location('e','emb.py')
from transformers import AutoFeatureExtractor,Wav2Vec2Model
fe=AutoFeatureExtractor.from_pretrained("facebook/wav2vec2-base");m=Wav2Vec2Model.from_pretrained("facebook/wav2vec2-base").eval()
def emb(x):
    with torch.no_grad():
        i=fe(x,sampling_rate=16000,return_tensors='pt');h=m(**i,output_hidden_states=True).hidden_states
        return np.concatenate([h[k][0].mean(0).numpy() for k in (4,6,8)])
sc=StandardScaler().fit(X);c=LogisticRegression(C=0.05,max_iter=2000).fit(sc.transform(X),y)
print(c.classes_)
for f in sorted(glob.glob('clips/*.wav')):
    x,sr=sf.read(f);x=x.astype(np.float32);p=c.predict_proba(sc.transform([emb(x)]))[0]
    k=os.path.basename(f)[:-4];print(f"{k:28s}",' '.join(f"{a[:4]}={v:.2f}" for a,v in zip(c.classes_,p)),'->',c.classes_[p.argmax()])
