"""Pure NumPy evaluation helpers. Scores are cosine similarities, not probabilities."""
import numpy as np
from pathlib import Path
from collections import defaultdict
from PIL import Image,ImageOps

def quality(image):
    im=ImageOps.exif_transpose(image).convert('L')
    a=np.asarray(im.resize((128,128)),dtype=np.float32)/255
    lap=4*a[1:-1,1:-1]-a[:-2,1:-1]-a[2:,1:-1]-a[1:-1,:-2]-a[1:-1,2:]
    metrics={'width':im.width,'height':im.height,'contrast':float(a.std()),'sharpness':float(lap.var()),'clipped_fraction':float(((a<.02)|(a>.98)).mean())}
    reasons=[]
    if min(im.size)<96:reasons.append('Insufficient image resolution')
    if metrics['contrast']<.035:reasons.append('Low contrast')
    if metrics['sharpness']<.001:reasons.append('Insufficient detail or blur')
    if metrics['clipped_fraction']>.65:reasons.append('Excessive dark or bright pixels')
    return {'accepted':not reasons,'reasons':reasons,'metrics':metrics,'note':'Initial heuristic thresholds; require phone-specific validation.'}

def collect(root):
    ids=defaultdict(list)
    for p in sorted(Path(root).rglob('*')):
        if p.suffix.lower() in ('.jpg','.jpeg','.png','.bmp') and not p.name.startswith('.'):
            ids[str(p.parent.relative_to(root))].append(p)
    return {k:v for k,v in ids.items() if len(v)>=5}

def split_ids(ids,seed=42):
    ids=sorted(ids);rng=np.random.default_rng(seed);rng.shuffle(ids)
    if len(ids)<20:raise ValueError('Need at least 20 identities with >=5 images each.')
    n=max(4,len(ids)//5)
    return ids[2*n:],ids[:n],ids[n:2*n]

def gallery_protocol(groups,ids,shots=3,seed=42):
    """Partition held-out identities into enrolled subjects and independent unknown subjects."""
    rng=np.random.default_rng(seed);ids=list(ids);rng.shuffle(ids)
    unknown=set(ids[:max(1,len(ids)//4)])
    gallery={};queries=[]
    for k in ids:
        paths=list(groups[k]);rng.shuffle(paths)
        if k in unknown: queries.extend((None,p,k) for p in paths)
        else:
            if len(paths)<=shots:continue
            gallery[k]=paths[:shots];queries.extend((k,p,k) for p in paths[shots:])
    return gallery,queries

def unit(v):
    a=np.asarray(v,dtype=np.float32);return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-8)

def predict(gallery,query):
    ids=list(gallery)
    if not ids:raise ValueError('No gallery enrolled.')
    x=unit(np.stack([unit(np.asarray(gallery[k])).mean(axis=0) for k in ids]))
    scores=x@unit(query);order=np.argsort(-scores)
    return [(ids[i],float(scores[i])) for i in order]

def calibrate(rows):
    """rows=(true identity or None, top candidate, similarity). Select threshold on validation only."""
    if not any(t is None for t,_,_ in rows) or not any(t is not None for t,_,_ in rows):raise ValueError('Calibration needs known and unknown queries.')
    thresholds=sorted(set([-1.01,1.01]+[float(s) for _,_,s in rows]+[float(np.nextafter(s,np.inf)) for _,_,s in rows]))
    def cost(t):
        unknown=[r for r in rows if r[0] is None];known=[r for r in rows if r[0] is not None]
        far=sum(s>=t for _,_,s in unknown)/len(unknown)
        fnir=sum(s<t or a!=b for a,b,s in known)/len(known)
        return 2*far+fnir
    return min(thresholds,key=lambda t:(cost(t),-t))

def metrics(rows,threshold):
    k=[r for r in rows if r[0] is not None];u=[r for r in rows if r[0] is None]
    pct=lambda n,d:round(100*n/d,3) if d else None
    return {'known_queries':len(k),'unknown_queries':len(u),'rank1_pct':pct(sum(a==b for a,b,s in k),len(k)),'correct_accept_pct':pct(sum(a==b and s>=threshold for a,b,s in k),len(k)),'false_reject_pct':pct(sum(s<threshold for a,b,s in k),len(k)),'wrong_identity_accept_pct':pct(sum(a!=b and s>=threshold for a,b,s in k),len(k)),'unknown_false_accept_pct':pct(sum(s>=threshold for a,b,s in u),len(u))}
