"""Repeatable, shot-specific label visibility check. Not OCR or an AI quality metric.
Optional: python -m pip install opencv-python numpy
Run python measure.py in the project root, alongside assets/."""
from pathlib import Path
import cv2
import numpy as np
import json
def profile(name):
    v=cv2.VideoCapture(str(Path(__file__).resolve().parent/'assets'/(name+'.mp4')))
    stats=[]
    while True:
        ret,frame=v.read()
        if not ret:break
        # Restrict to wordmark band, away from top icon and floor. Dark ink against a light label.
        roi=cv2.cvtColor(frame[176:275,320:640],cv2.COLOR_BGR2GRAY)
        dark=(roi<100)
        cols=np.flatnonzero(dark.sum(axis=0)>=6)
        if len(cols)==0:raise ValueError('No ink detected')
        x0,x1=int(cols[0])+320,int(cols[-1])+320
        stats.append({'frame':len(stats),'span_px':x1-x0+1,'center_offset_px':(x0+x1)/2-479.5})
    v.release()
    assert len(stats)==120
    return {'frames_checked':len(stats),'start':stats[0],'mid':stats[60],'end':stats[-1],'min_span_px':min(v['span_px'] for v in stats),'max_center_error_px':max(abs(v['center_offset_px']) for v in stats)}
if __name__=='__main__':
    print(json.dumps({name:profile(name) for name in ('push','orbit')},indent=2))
