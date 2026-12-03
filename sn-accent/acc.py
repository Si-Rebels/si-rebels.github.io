import glob,os,warnings;warnings.filterwarnings('ignore')
from speechbrain.inference.classifiers import EncoderClassifier
c=EncoderClassifier.from_hparams(source="Jzuluaga/accent-id-commonaccent_xlsr-en-english",savedir="accmodel",run_opts={"device":"cpu"})
import subprocess
for f in sorted(glob.glob('clips/*.mp3')):
    w=f.replace('.mp3','.wav');subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f,'-ar','16000','-ac','1',w])
    o=c.classify_file(w);print(os.path.basename(f)[:-4],o[3][0],round(float(o[1].exp()),2),flush=True)
