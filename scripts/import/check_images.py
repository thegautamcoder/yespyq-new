import json,sys,random
from multiprocessing import Pool
from PIL import Image,ImageDraw
import numpy as np
S=sys.argv[1]; R=sys.argv[2]
sys.path.insert(0,S); from faint_marks import f
def g(p):
    _,pale,white=f(p); im=Image.open(p).convert('RGB'); im.thumbnail((400,400)); a=np.asarray(im).astype(int); sat=a.max(2)-a.min(2)
    return p,pale,white,float((sat>45).mean())
if __name__=='__main__':
    m=json.load(open(R+'content/image-map.json')); need=json.load(open(S+'pw/img-need.json')); live=set(open(S+'live-img.txt').read().split('\n'))
    ps=[R+'public'+m[u] for u in need if u in m]; new=[p for p in dict.fromkeys(ps) if p not in live]
    with Pool(4) as P: r=P.map(g,new,chunksize=64)
    ok=[x[0] for x in r if 0<=x[1]<=.002 and x[2]>.3 and x[3]<.004]; bad=set(new)-set(ok)
    old=set(json.load(open(R+'content/image-blocked.json'))); json.dump(sorted(old|{'/qimg/'+p.split('/')[-1] for p in bad}),open(R+'content/image-blocked.json','w'))
    print('new',len(new),'ok',len(ok),'rejected',len(bad),'| faint',sum(x[1]>.002 for x in r),'colour',sum(x[3]>=.004 for x in r),'dark',sum(x[2]<=.3 for x in r))
    json.dump(ok,open(S+'okimg.json','w')); random.seed(9)
    def enh(im): a=np.asarray(im).astype(float); return Image.fromarray((np.clip((a-190)/63,0,1)*255).astype('uint8'))
    for k in range(3):
        l=random.sample(ok,234); c=Image.new('RGB',(2400,1600),'#446')
        for i,p in enumerate(l): im=enh(Image.open(p).convert('RGB')); im.thumbnail((130,120)); c.paste(im,((i%18)*133,(i//18)*123))
        c.save(S+f'shots/new{k}.png')
