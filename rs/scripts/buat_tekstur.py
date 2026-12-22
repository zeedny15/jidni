"""Tekstur detail jaringan yang bisa diubin (dibuat dengan kode). R,G = normal xy, B = ketinggian/variasi warna.
Pakai: python -I buat_tekstur.py <keluaran>"""
import sys,numpy as np
from PIL import Image
from scipy.spatial import cKDTree
O=sys.argv[1]; N=1024; rng=np.random.default_rng(7); y,x=np.mgrid[:N,:N]/N
def derau(b0,b1,ax=1,ay=1,s=0):
    r=np.random.default_rng(s); F=np.fft.fft2(r.standard_normal((N,N))); k=np.fft.fftfreq(N)*N; KX,KY=np.meshgrid(k*ax,k*ay); K=np.hypot(KX,KY); F*=np.exp(-((np.log(K+1e-6)-np.log((b0*b1)**.5))/(np.log(b1/b0)/1.7))**2); a=np.fft.ifft2(F).real; return a/a.std()
def voronoi(n,s,k=2):
    p=np.random.default_rng(s).random((n,2)); q=np.vstack([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); d,i=cKDTree(q).query(np.c_[x.ravel(),y.ravel()],k=k); return [d[:,j].reshape(N,N)*n**.5 for j in range(k)],(i[:,0]%n).reshape(N,N)
def simpan(n,t,kuat,warna=None):
    gx=(np.roll(t,-1,1)-np.roll(t,1,1))*kuat; gy=(np.roll(t,-1,0)-np.roll(t,1,0))*kuat; l=np.sqrt(gx**2+gy**2+1); w=t if warna is None else warna; w=(w-w.min())/np.ptp(w)
    Image.fromarray((np.stack([-gx/l*.5+.5,gy/l*.5+.5,w],-1)*255).clip(0,255).astype(np.uint8)).save(f'{O}/{n}.png')
n1=derau(20,60,s=1); n2=derau(80,300,s=2)
# paru: lobulus poligonal dengan sekat, pori halus, bercak
(d1,d2),i=voronoi(70,3); sekat=np.clip((d2-d1)*3.2,0,1)**.5; (p1,p2),_=voronoi(5200,4); pori=np.clip(p1*1.5,0,1)
bercak=np.random.default_rng(5).random(70)[i]; simpan('d_paru',sekat*1.0+pori*.20+n1*.05+n2*.02,9,sekat*.55+bercak*.25+pori*.12+n1*.04)
# mukosa: lipatan lembut memanjang + pori kelenjar
lip=derau(5,16,.35,1,s=6); lip=np.tanh(lip*1.1); (g1,_),_=voronoi(900,7); kel=np.clip(g1*2.6,0,1); simpan('d_mukosa',lip*.55+kel*.22+n1*.10+n2*.05,8,lip*.3+n1*.12+derau(4,20,s=8)*.25)
# otot: berkas serat memanjang (sumbu x)
srt=derau(30,90,.06,1,s=9); hal=derau(120,400,.05,1,s=10); simpan('d_otot',srt*.42+hal*.16+derau(3,9,.5,1,s=11)*.15,7,srt*.3+hal*.12+derau(3,12,s=12)*.2)
# tulang/rawan: butiran halus, alur dangkal
simpan('d_tulang',derau(40,200,.6,1,s=13)*.12+derau(6,24,s=14)*.25+np.minimum(0,derau(60,160,s=15)+.9)*.12,7,derau(3,18,s=16)*.5+n2*.1)
