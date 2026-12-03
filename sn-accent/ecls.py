import pickle,numpy as np,glob,os,soundfile as sf,torch,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold
from speechbrain.inference.speaker import EncoderClassifier
R=pickle.load(open('ecapa_ref.pkl','rb'))
X=[];y=[];g=[]
for f,(a,s,ws) in R.items():
    for w in ws:X.append(w);y.append(a);g.append(s)
X=np.array(X);y=np.array(y);g=np.array(g)
acc=[]
for tr,te in GroupKFold(5).split(X,y,g):
    sc=StandardScaler().fit(X[tr]);c=LogisticRegression(C=0.05,max_iter=3000).fit(sc.transform(X[tr]),y[tr]);acc.append((c.predict(sc.transform(X[te]))==y[te]).mean())
print('ECAPA crops',len(y),'speaker-disjoint CV',np.round(acc,2),round(np.mean(acc),2))
enc=EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",savedir="ecapa",run_opts={"device":"cpu"})
sc=StandardScaler().fit(X);Xs=sc.transform(X);ok=0;n=0
for f in sorted(glob.glob('clips/*.wav')):
    x,_=sf.read(f);e=sc.transform([enc.encode_batch(torch.tensor(x,dtype=torch.float32)[None])[0,0].numpy()])[0]
    sim=Xs@e/(np.linalg.norm(Xs,axis=1)*np.linalg.norm(e));ss={s:sim[g==s].mean() for s in set(g)};near=max(ss,key=ss.get)
    k=g!=near;c=LogisticRegression(C=0.05,max_iter=3000).fit(Xs[k],y[k]);p=c.predict_proba([e])[0]
    lab=os.path.basename(f).split('_')[0];pred=c.classes_[p.argmax()];n+=1;ok+=pred==lab
    print(f"{os.path.basename(f)[:-4]:28s}",' '.join(f"{a[:4]}={v:.2f}" for a,v in zip(c.classes_,p)),'OK' if pred==lab else 'MISS')
print('matches',ok,'/',n)
