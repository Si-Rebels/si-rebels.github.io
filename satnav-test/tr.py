import sys
from faster_whisper import WhisperModel
m=WhisperModel("small",device="cpu",compute_type="int8")
s,_=m.transcribe(sys.argv[1],language='en',word_timestamps=True)
for x in s:
    print(f"{x.start:5.1f}-{x.end:5.1f} {x.text}")
