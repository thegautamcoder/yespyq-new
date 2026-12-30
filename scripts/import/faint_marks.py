import glob,os,sys,json
from multiprocessing import Pool
from PIL import Image
import numpy as np
def f(p):
    try:
        im=Image.open(p).convert('RGB')
        if im.width>500: im=im.resize((500,max(1,im.height*500//im.width)))
        a=np.asarray(im).astype(int); mx=a.max(2); mn=a.min(2)
        pale=((mx-mn)<=30)&(mn>=200)&(mn<=250); r=5
        if min(pale.shape)<=r: return p,0.,float((mn>=251).mean())
        c=np.pad(pale.astype(float),((1,0),(1,0))).cumsum(0).cumsum(1); s=(c[r:,r:]-c[:-r,r:]-c[r:,:-r]+c[:-r,:-r])/25
        return p,float((s>.8).mean()),float((mn>=251).mean())
    except Exception: return p,-1.,0.
if __name__=='__main__':
    fs=[x for x in map(str.strip,open(sys.argv[1])) if x]
    with Pool(4) as P: json.dump(P.map(f,fs,chunksize=64),open(sys.argv[2],'w'))
