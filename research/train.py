"""Train a learned metric embedding, calibrate open-set threshold, evaluate unseen identities."""
import argparse,json,random
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps
import torch
from torch import nn
from torch.nn import functional as F
from torch.utils.data import Dataset,DataLoader
from torchvision import transforms
from .protocol import collect,split_ids,gallery_protocol,predict,calibrate,metrics,quality
from .dataset import ROOT

# Small CNN avoids downloading pretrained weights, with normalized 128-dimensional embeddings.
class MuzzleNet(nn.Module):
    def __init__(self,classes):
        super().__init__()
        blocks=[];old=3
        for n in [32,64,128,192]:
            blocks.extend([nn.Conv2d(old,n,3,padding=1,bias=False),nn.BatchNorm2d(n),nn.ReLU(),nn.MaxPool2d(2)]);old=n
        self.backbone=nn.Sequential(*blocks,nn.AdaptiveAvgPool2d((4,4)),nn.Flatten(),nn.Linear(192*16,128))
        self.head=nn.Linear(128,classes,bias=False)
    def embed(self,x):return F.normalize(self.backbone(x),dim=1)
    def forward(self,x):
        e=self.embed(x);return e,20*e@F.normalize(self.head.weight,dim=1).T

def transform(augment=False):
    ops=[transforms.Resize((128,128))]
    if augment:ops.extend([transforms.RandomHorizontalFlip(),transforms.RandomAffine(8,translate=(.05,.05),scale=(.9,1.1)),transforms.ColorJitter(.15,.15)])
    return transforms.Compose(ops+[transforms.ToTensor(),transforms.Normalize([.5]*3,[.5]*3)])
class Photos(Dataset):
    def __init__(self,groups,ids):
        self.rows=[(p,i) for i,k in enumerate(ids) for p in groups[k]];self.t=transform(True)
    def __len__(self):return len(self.rows)
    def __getitem__(self,i):
        p,y=self.rows[i]
        with Image.open(p) as im:return self.t(ImageOps.exif_transpose(im).convert('RGB')),y

def embedding(model,image,device):
    with torch.no_grad():return model.embed(transform()(ImageOps.exif_transpose(image).convert('RGB')).unsqueeze(0).to(device))[0].cpu().numpy()

def load_model(path=ROOT/'models'/'muzzle.pt'):
    device=torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    ck=torch.load(path,map_location=device,weights_only=True)
    model=MuzzleNet(ck['classes']).to(device);model.load_state_dict(ck['weights']);model.eval()
    return model,device,float(ck['threshold'])

def evaluate(model,device,groups,ids,shots,seed):
    gallery,queries=gallery_protocol(groups,ids,shots,seed)
    def emb(p):
        with Image.open(p) as im:return embedding(model,im,device)
    gallery={k:[emb(p) for p in paths] for k,paths in gallery.items()}
    rows=[]
    for truth,p,actual in queries:
        candidate,score=predict(gallery,emb(p))[0];rows.append((truth,candidate,score))
    return rows

def run(args):
    random.seed(args.seed);np.random.seed(args.seed);torch.manual_seed(args.seed)
    groups=collect(args.data);train,val,test=split_ids(groups,args.seed)
    device=torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    model=MuzzleNet(len(train)).to(device);opt=torch.optim.AdamW(model.parameters(),lr=.001)
    loader=DataLoader(Photos(groups,train),batch_size=args.batch,shuffle=True,num_workers=0)
    for epoch in range(args.epochs):
        model.train();loss_total=0;n=0
        for images,labels in loader:
            images,labels=images.to(device),labels.to(device)
            opt.zero_grad();emb,logits=model(images)
            # Cosine classifier learns discriminative identity embeddings.
            loss=F.cross_entropy(logits,labels);loss.backward();opt.step()
            n+=len(labels);loss_total+=loss.item()*len(labels)
        print(f'Epoch {epoch+1}/{args.epochs} loss={loss_total/n:.4f}',flush=True)
    model.eval()
    validation=evaluate(model,device,groups,val,args.shots,args.seed+1)
    threshold=calibrate(validation)
    heldout=evaluate(model,device,groups,test,args.shots,args.seed+2)
    report={'method':'learned cosine embedding CNN','gallery_shots':args.shots,'train_identities':len(train),'calibration_identities':len(val),'test_identities':len(test),'split':{'train':train,'calibration':val,'test':test},'threshold':threshold,'validation':metrics(validation,threshold),'test':metrics(heldout,threshold),'limitations':'Random photos within held-out identities, not camera/session-separated. Cropped public images; quality-gated phone deployment requires independent field tests.'}
    (ROOT/'models').mkdir(exist_ok=True)
    torch.save({'classes':len(train),'weights':model.state_dict(),'threshold':threshold},ROOT/'models'/'muzzle.pt')
    (ROOT/'evaluation.json').write_text(json.dumps(report,indent=2))
    print(json.dumps({k:v for k,v in report.items() if k!='split'},indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--data',type=Path,default=ROOT/'data'/'muzzles');p.add_argument('--epochs',type=int,default=20);p.add_argument('--batch',type=int,default=32);p.add_argument('--shots',type=int,choices=[3,4,5],default=3);p.add_argument('--seed',type=int,default=42);a=p.parse_args()
    if a.epochs<1 or a.batch<2:p.error('Positive epochs and batch >=2 required.')
    run(a)
