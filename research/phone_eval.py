"""Evaluate a frozen embedding model on independently collected camera/session photos.
CSV: animal,image,camera,session,role (enrol/query/unknown).
All query/unknown subjects must be absent from training/calibration/test of the public dataset.
"""
import csv,argparse,json
from pathlib import Path
from collections import defaultdict
from PIL import Image
from .train import load_model,embedding
from .protocol import quality,predict,metrics
from .dataset import ROOT
def run(path):
    with path.open(newline='',encoding='utf-8') as f:rows=list(csv.DictReader(f))
    model,device,threshold=load_model()
    report=json.loads((ROOT/'evaluation.json').read_text())
    prior=set().union(*map(set,report['split'].values()))
    if prior & {r['animal'] for r in rows}:raise ValueError('Use distinct identifiers and genuinely independent cattle.')
    gallery=defaultdict(list);sessions=defaultdict(set);results=defaultdict(list);rejected=defaultdict(int);total=defaultdict(int)
    def get(r):
        with Image.open(path.parent/r['image']) as im:
            if not quality(im)['accepted']:return None
            return embedding(model,im,device)
    for r in rows:
        if r['role']=='enrol':
            v=get(r)
            if v is not None:gallery[r['animal']].append(v);sessions[r['animal']].add(r['session'])
    if not gallery or any(not 3<=len(v)<=5 for v in gallery.values()):raise ValueError('Each enrolled identity needs 3–5 accepted enrolment photos.')
    for r in rows:
        if r['role'] not in ('query','unknown'):continue
        k,c=r['animal'],r['camera']
        if r['role']=='query' and (k not in gallery or r['session'] in sessions[k]):raise ValueError('Query must use an enrolled subject from a separate capture session.')
        if r['role']=='unknown' and k in gallery:raise ValueError('Unknown subject enrolled in gallery.')
        total[c]+=1
        v=get(r)
        if v is None:rejected[c]+=1;continue
        candidate,score=predict(gallery,v)[0];results[c].append((k if r['role']=='query' else None,candidate,score))
    out={c:{**metrics(results[c],threshold),'quality_rejected':rejected[c],'total_queries':total[c]} for c in total}
    scores=[v['correct_accept_pct'] for v in out.values() if v['correct_accept_pct'] is not None]
    print(json.dumps({'per_camera':out,'accepted_query_accuracy_gap_pp':max(scores)-min(scores) if len(scores)>=2 else None,'note':'Report quality rejection separately; cross-camera goal requires comparable animal sets and capture conditions.'},indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('manifest',type=Path);run(p.parse_args().manifest)
