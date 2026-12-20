import unittest
import numpy as np
from PIL import Image
from .protocol import quality,split_ids,gallery_protocol,predict,calibrate,metrics
class TestProtocol(unittest.TestCase):
    def test_identity_disjoint(self):
        train,val,test=split_ids([str(i) for i in range(100)])
        self.assertEqual(len(set(train+val+test)),100)
        self.assertFalse(set(train)&set(test))
        self.assertFalse(set(val)&set(test))
    def test_shots(self):
        ids=[str(i) for i in range(20)];groups={i:list(range(10)) for i in ids}
        gallery,queries=gallery_protocol(groups,ids,3)
        self.assertTrue(all(len(v)==3 for v in gallery.values()))
        for truth,p,actual in queries:
            if truth is None:self.assertNotIn(actual,gallery)
            else:self.assertNotIn(p,gallery[truth])
    def test_open_set(self):
        g={'a':[[1,0,0],[1,0,0],[1,0,0]],'b':[[0,1,0],[0,1,0],[0,1,0]]}
        self.assertEqual(predict(g,[1,0,0])[0][0],'a')
        rows=[('a','a',.95),('b','b',.92),(None,'b',.5)]
        t=calibrate(rows);m=metrics(rows,t)
        self.assertEqual(m['correct_accept_pct'],100);self.assertEqual(m['unknown_false_accept_pct'],0)
    def test_quality(self):
        self.assertFalse(quality(Image.new('RGB',(128,128),'gray'))['accepted'])
        a=np.random.default_rng(42).integers(20,235,(128,128),dtype=np.uint8)
        self.assertTrue(quality(Image.fromarray(a))['accepted'])
if __name__=='__main__':unittest.main()
