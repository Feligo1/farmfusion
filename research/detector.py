"""Train a full-photo muzzle detector from manually annotated boxes (CSV).
The Zenodo cropped dataset does not supply full-frame detection labels.
"""
import argparse,csv
from pathlib import Path
from PIL import Image,ImageOps
import torch
from torch.utils.data import Dataset,DataLoader
from torchvision.transforms.functional import to_tensor
from torchvision.models.detection import fasterrcnn_mobilenet_v3_large_320_fpn
from .dataset import ROOT

def make():return fasterrcnn_mobilenet_v3_large_320_fpn(weights=None,weights_backbone=None,num_classes=2,min_size=320,max_size=640)
class Boxes(Dataset):
    def __init__(self,rows,root):self.rows=rows;self.root=root
    def __len__(self):return len(self.rows)
    def __getitem__(self,i):
        r=self.rows[i]
        with Image.open(self.root/r['image']) as img: im=ImageOps.exif_transpose(img).convert('RGB')
        box=[float(r[k]) for k in ('xmin','ymin','xmax','ymax')]
        if not (0<=box[0]<box[2]<=im.width and 0<=box[1]<box[3]<=im.height):raise ValueError('Invalid box: '+r['image'])
        return to_tensor(im),{'boxes':torch.tensor([box],dtype=torch.float32),'labels':torch.ones(1,dtype=torch.int64)}
def collate(batch):return tuple(zip(*batch))
def iou(a,b):
    dx=max(0,min(a[2],b[2])-max(a[0],b[0]));dy=max(0,min(a[3],b[3])-max(a[1],b[1]));i=dx*dy
    return i/max(1e-8,(a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-i)
def train(path,epochs):
    with path.open(newline='',encoding='utf-8') as f: rows=list(csv.DictReader(f))
    train=[r for r in rows if r['split']=='train'];val=[r for r in rows if r['split']=='test']
    if not train or not val or {r['animal'] for r in train}&{r['animal'] for r in val}:raise ValueError('Training and test boxes must have disjoint animal identities.')
    device='cuda' if torch.cuda.is_available() else 'cpu';model=make().to(device);opt=torch.optim.SGD(model.parameters(),lr=.005,momentum=.9)
    for ep in range(epochs):
        model.train();total=0
        for ims,targets in DataLoader(Boxes(train,path.parent),batch_size=2,shuffle=True,collate_fn=collate):
            loss=sum(model([x.to(device) for x in ims],[{k:v.to(device) for k,v in d.items()} for d in targets]).values())
            opt.zero_grad();loss.backward();opt.step();total+=loss.item()
        print(ep+1,total)
    model.eval();correct=0
    with torch.no_grad():
        for im,t in Boxes(val,path.parent):
            out=model([im.to(device)])[0]
            if len(out['scores']) and out['scores'][0]>=.5:correct+=iou(t['boxes'][0].tolist(),out['boxes'][0].tolist())>=.5
    (ROOT/'models').mkdir(exist_ok=True);torch.save(model.state_dict(),ROOT/'models'/'detector.pt')
    print({'heldout_images':len(val),'top_detection_iou50_recall':correct/len(val),'score_threshold':.5})
def crop(image):
    path=ROOT/'models'/'detector.pt'
    if not path.exists():raise ValueError('Full-photo detector not trained. Select cropped muzzle mode or train with annotated boxes.')
    device='cuda' if torch.cuda.is_available() else 'cpu';model=make().to(device);model.load_state_dict(torch.load(path,map_location=device,weights_only=True));model.eval()
    with torch.no_grad():out=model([to_tensor(image.convert('RGB')).to(device)])[0]
    if not len(out['scores']) or float(out['scores'][0])<.5:raise ValueError('No reliable muzzle detected; retake the photo.')
    if len(out['scores'])>1 and float(out['scores'][1])>=.5:raise ValueError('Multiple candidate muzzles; photograph one animal.')
    return image.crop(tuple(out['boxes'][0].cpu().tolist()))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('annotations',type=Path);p.add_argument('--epochs',type=int,default=20);a=p.parse_args();train(a.annotations,a.epochs)
