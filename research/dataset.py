"""Fetch and validate the public, cropped cattle muzzle archive."""
import hashlib, urllib.request, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
ARCHIVE=ROOT/'data'/'muzzles.zip'
URL='https://zenodo.org/records/6324361/files/BeefCattle_Muzzle_database.zip?download=1'
MD5='f2b19d9bab2fc668460a796259944204'
def prepare():
    ARCHIVE.parent.mkdir(exist_ok=True)
    if not ARCHIVE.exists():
        part=ARCHIVE.with_suffix('.part')
        urllib.request.urlretrieve(URL,part)
        part.rename(ARCHIVE)
    with ARCHIVE.open('rb') as f: digest=hashlib.file_digest(f,'md5').hexdigest()
    if digest!=MD5: raise RuntimeError('Archive checksum mismatch; obtain the original Zenodo ZIP.')
    target=ROOT/'data'/'muzzles';target.mkdir(exist_ok=True)
    with zipfile.ZipFile(ARCHIVE) as z:
        for m in z.infolist():
            if not (target/m.filename).resolve().is_relative_to(target.resolve()):
                raise RuntimeError('Unsafe archive path.')
        z.extractall(target)
    print(target)
if __name__=='__main__':prepare()
