import unittest
from server import Farm
class SimulationTests(unittest.TestCase):
 def test_normal(self):
  f=Farm();self.assertEqual(f.alerts(),[]);self.assertEqual(len(f.values),10)
 def test_scenarios(self):
  for scenario,module in [('dry','irrigation'),('crop','crop'),('livestock','livestock'),('soil','soil'),('storage','storage')]:
   f=Farm();f.reset(scenario);self.assertIn(module,[a['module'] for a in f.alerts()])
 def test_auto_irrigation(self):
  f=Farm();f.reset('dry');f.auto=True
  for _ in range(20):
   f.last=0;f.tick()
  self.assertGreater(f.values['moisture'],35)
  self.assertFalse(f.pump)
 def test_paused(self):
  f=Farm();f.running=False;f.last=0;f.tick();self.assertEqual(f.step,0)
if __name__=='__main__':unittest.main()
