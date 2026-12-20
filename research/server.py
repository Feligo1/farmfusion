"""Local-only biometric API and FarmFusion site. No public cloud service or auth."""
import base64,json,threading
from pathlib import Path
from io import BytesIO
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image,ImageOps
from .dataset import ROOT
from .protocol import quality,predict
GALLERY=ROOT/'enrolments.json';MODEL=ROOT/'models'/'muzzle.pt';DETECTOR=ROOT/'models'/'detector.pt';DOCS=ROOT.parent/'docs';lock=threading.Lock()
def gallery():
    return json.loads(GALLERY.read_text()) if GALLERY.exists() else {}
def image(s):
    raw=base64.b64decode(s,validate=True)
    if len(raw)>8_000_000:raise ValueError('Each photo must be under 8 MB.')
    with Image.open(BytesIO(raw)) as im:
        if im.width*im.height>24_000_000:raise ValueError('Image exceeds 24 megapixels.')
        return ImageOps.exif_transpose(im).convert('RGB')
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(DOCS),**kw)
    def reply(self,code,data):
        b=json.dumps(data,allow_nan=False).encode();self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b)
    def do_GET(self):
        if self.path=='/api/biometric/status':
            with lock:self.reply(200,{'model_ready':MODEL.exists(),'detector_ready':DETECTOR.exists(),'enrolled_ids':sorted(gallery()),'local_only':True})
        else:super().do_GET()
    def do_POST(self):
        if self.path not in ('/api/biometric/enrol','/api/biometric/match','/api/biometric/quality'):self.reply(404,{'error':'Unknown API'});return
        try:
            n=int(self.headers.get('Content-Length',0))
            if not 0<n<=60_000_000:raise ValueError('Invalid request size.')
            p=json.loads(self.rfile.read(n))
            if self.path.endswith('/quality'):self.reply(200,quality(image(p['photo'])));return
            if not MODEL.exists():raise ValueError('Train the recognition model first.')
            from .train import load_model,embedding
            from .detector import crop
            model,device,threshold=load_model()
            def embed(s):
                im=image(s)
                if p.get('mode')=='full':im=crop(im)
                elif p.get('mode')!='cropped':raise ValueError('Choose full or cropped mode.')
                q=quality(im)
                if not q['accepted']:raise ValueError('; '.join(q['reasons']))
                return embedding(model,im,device).tolist()
            if self.path.endswith('/enrol'):
                k=str(p['animal']).strip()
                if not k or len(k)>80 or not 3<=len(p['photos'])<=5:raise ValueError('Animal ID and 3–5 photos required.')
                import hashlib
                if len({hashlib.sha256(base64.b64decode(s)).digest() for s in p['photos']})!=len(p['photos']):raise ValueError('Use distinct photos.')
                vectors=[embed(s) for s in p['photos']]
                import hashlib
                fingerprint=hashlib.sha256(MODEL.read_bytes()).hexdigest()
                with lock:
                    g=gallery()
                    if k in g:raise ValueError('Animal already enrolled. Do not overwrite identity.')
                    if any(r['model']!=fingerprint for r in g.values()):raise ValueError('Existing gallery belongs to another model. Use a separate validated gallery.')
                    if g:
                        import numpy as np
                        ranked=predict({k:r['vectors'] for k,r in g.items()},np.mean(vectors,axis=0))
                        if ranked[0][1]>=threshold:raise ValueError('Possible duplicate identity: '+ranked[0][0]+'. Review before enrolling.')
                    g[k]={'vectors':vectors,'model':fingerprint};tmp=GALLERY.with_suffix('.tmp');tmp.write_text(json.dumps(g));tmp.replace(GALLERY)
                self.reply(200,{'animal':k,'photos':len(vectors),'status':'enrolled'});return
            vector=embed(p['photo'])
            with lock:g=gallery()
            import hashlib
            fingerprint=hashlib.sha256(MODEL.read_bytes()).hexdigest()
            if any(r['model']!=fingerprint for r in g.values()):raise ValueError('Gallery/model mismatch. Do not use these results.')
            ranked=predict({k:r['vectors'] for k,r in g.items()},vector);k,s=ranked[0]
            self.reply(200,{'status':'candidate' if s>=threshold else 'unknown','animal':k if s>=threshold else None,'similarity':s,'threshold':threshold,'note':'Experimental match; confirm independently.'})
        except (ValueError,KeyError,TypeError,OSError,ImportError,RuntimeError) as e:self.reply(400,{'error':str(e)})
if __name__=='__main__':print('Local FarmFusion: http://127.0.0.1:8765/traceability.html');ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
