"""FarmFusion zero-dependency local IoT simulator."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, random, threading, time, os, webbrowser

ROOT=Path(__file__).resolve().parent
LOCK=threading.Lock()
rng=random.Random(2027)
SENSORS={
    "moisture": (34, 0, 100, 1.4), "air": (27.5, 10, 45, .35),
    "humidity": (64, 0, 100, 1.1), "ph": (6.5, 3, 9, .025),
    "nitrogen": (48, 0, 150, 1), "animalTemp": (38.5, 35, 43, .06),
    "activity": (72, 0, 100, 1.8), "grainMoisture": (12.8, 5, 30, .12),
    "grainTemp": (24.5, 5, 50, .25), "cropRisk": (12, 0, 100, 1.3)
}
SCENARIOS={
 "normal":{}, "dry": {"moisture":14,"air":36,"humidity":30},
 "crop": {"cropRisk":82,"humidity":89}, "livestock":{"animalTemp":40.5,"activity":22},
 "soil":{"ph":4.7,"nitrogen":19}, "storage":{"grainMoisture":19.5,"grainTemp":34}
}
class Farm:
 def __init__(self):
  self.reset("normal")
 def reset(self,scenario):
  self.scenario=scenario; self.pump=False; self.auto=False; self.running=True
  self.values={k:v[0] for k,v in SENSORS.items()}
  self.values.update(SCENARIOS[scenario]); self.target=self.values.copy()
  self.history=[]; self.events=[]; self.step=0; self.last=time.time()
  self.add_history()
 def add_history(self):
  self.history.append({"step":self.step,**{k:round(v,2) for k,v in self.values.items()}})
  self.history=self.history[-40:]
 def tick(self):
  if not self.running or time.time()-self.last<1.5:return
  self.last=time.time(); self.step+=1
  if self.auto:
   if self.values["moisture"]<25:self.pump=True
   elif self.values["moisture"]>=40:self.pump=False
  for key,(base,lo,hi,jitter) in SENSORS.items():
   v=self.values[key]
   if key=="moisture":
    v+=2.2 if self.pump else (-.45 if self.scenario=="dry" else -.18)
    v+=rng.uniform(-.3,.3)
   else:v+=(self.target[key]-v)*.08+rng.uniform(-jitter,jitter)
   self.values[key]=max(lo,min(hi,v))
  self.add_history()
 def alerts(self):
  v=self.values; a=[]
  def check(test,module,title,desc):
   if test:a.append({"module":module,"title":title,"description":desc})
  check(v["moisture"]<25,"irrigation","Low simulated soil moisture","Inspect irrigation; test the virtual pump.")
  check(v["cropRisk"]>=65,"crop","Elevated simulated crop risk","Inspect affected leaves and seek a qualified agronomist.")
  check(v["animalTemp"]>=40 or v["activity"]<35,"livestock","Abnormal simulated livestock readings","Inspect the animal and consult a veterinarian if concerned.")
  check(v["ph"]<5.5 or v["ph"]>7.5 or v["nitrogen"]<25,"soil","Simulated soil readings outside demo range","Arrange a proper soil test before applying fertilizer.")
  check(v["grainMoisture"]>=16 or v["grainTemp"]>=32,"storage","Elevated simulated storage risk","Inspect stored grain and ventilation; confirm with real measurements.")
  return a
 def state(self):
  self.tick()
  return {"scenario":self.scenario,"values":{k:round(v,2) for k,v in self.values.items()},"history":self.history,"alerts":self.alerts(),"pump":self.pump,"auto":self.auto,"running":self.running,"step":self.step}
farm=Farm()
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/"public"),**kwargs)
 def reply(self,data,status=200):
  raw=json.dumps(data).encode(); self.send_response(status); self.send_header("Content-Type","application/json"); self.send_header("Cache-Control","no-store"); self.send_header("Content-Length",str(len(raw))); self.end_headers(); self.wfile.write(raw)
 def do_GET(self):
  if self.path=="/api/state":
   with LOCK:self.reply(farm.state())
  else:super().do_GET()
 def do_POST(self):
  if self.path!="/api/control":return self.reply({"error":"Not found"},404)
  try:
   data=json.loads(self.rfile.read(int(self.headers.get("Content-Length","0"))))
   if not isinstance(data,dict):raise ValueError()
   with LOCK:
    action=data.get("action")
    if action=="scenario" and data.get("value") in SCENARIOS:farm.reset(data["value"])
    elif action=="reset":farm.reset("normal")
    elif action in ("pump","auto","running") and isinstance(data.get("value"),bool):
     setattr(farm,action,data["value"])
     if action=="pump":farm.auto=False
    else:return self.reply({"error":"Invalid control"},400)
    self.reply(farm.state())
  except (ValueError,TypeError,KeyError):self.reply({"error":"Invalid request"},400)
if __name__=="__main__":
 port=int(os.environ.get("PORT","8000"))
 server=ThreadingHTTPServer(("127.0.0.1",port),Handler)
 print(f"FarmFusion running at http://127.0.0.1:{port} (Ctrl+C to stop)",flush=True)
 if "--open" in os.sys.argv: threading.Timer(.6,lambda:webbrowser.open(f"http://127.0.0.1:{port}")).start()
 try:server.serve_forever()
 except KeyboardInterrupt:pass
 finally:server.server_close()
