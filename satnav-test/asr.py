import glob,subprocess,re,os,json,sys
from faster_whisper import WhisperModel
m=WhisperModel(sys.argv[1] if len(sys.argv)>1 else "small",device="cpu",compute_type="int8")
for f in sorted(glob.glob('clips/*.mp3')):
    k=os.path.basename(f)[:-4]
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
    out=subprocess.run(['ffmpeg','-i',f,'-af','silencedetect=n=-40dB:d=0.02','-f','null','-'],capture_output=True,text=True).stderr
    vol=subprocess.run(['ffmpeg','-i',f,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr
    mx=re.search(r'max_volume: (\S+)',vol).group(1)
    sil=re.findall(r'silence_(start|end): (\S+)',out)
    segs,_=m.transcribe(f,language='en',beam_size=5,initial_prompt="Sat nav voice instruction.")
    t=' '.join(s.text.strip() for s in segs)
    print(f"{k:34s} {d:5.2f}s max{mx}dB sil{[(a[0][:2]+a[1][:4]) for a in sil][:4]} | {t}")
