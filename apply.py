import sys,zlib,struct,hashlib
old=open(sys.argv[1],'rb').read(); p=zlib.decompress(open(sys.argv[2],'rb').read()); i=0; out=bytearray()
while i<len(p):
    k,a,n=struct.unpack_from('<BQQ',p,i); i+=17
    if k: out+=old[a:a+n]
    else: out+=p[i:i+a]; i+=a
h=hashlib.sha256(out).hexdigest(); assert h==sys.argv[4],h
open(sys.argv[3],'wb').write(out); print('ok',h[:16],len(out))
