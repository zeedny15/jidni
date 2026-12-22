"""Satukan Z-Anatomy (dan batang otak BodyParts3D) ke ruang HRA pria.

Tahap: afin (ICP per organ) -> lengkungan halus (spline biharmonik) yang ditarik oleh
paru, trakea, dan laring HRA, sumsum tulang belakang HRA (garis kanal vertebra), serta
titik patokan wajah pada kulit HRA. Bentuk tiap organ tidak dibuat ulang, hanya digeser halus.

Pakai: python -I satukan_ruang.py <aset-mentah>
Butuh: hra/*.glb, zanatomy.glb, bp3d/*.stl. Keluaran: z_di_hra.glb
"""
import sys,time,numpy as np,trimesh
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist
A0=sys.argv[1]; H=A0+'/hra/'; rng=np.random.default_rng(0); t0=time.time(); h=lambda P:np.c_[P,np.ones(len(P))]
def muat(f):
    sc=trimesh.load(f,process=False); o={}
    for n in sc.graph.nodes_geometry: T,g=sc.graph[n]; m=sc.geometry[g].copy(); m.apply_transform(T); o[n]=m
    return o
paru,laring,trakea,Z=muat(H+'lung.glb'),muat(H+'larynx.glb'),muat(H+'trachea.glb'),muat(A0+'/zanatomy.glb')
# Batang otak BodyParts3D: milimeter, z ke atas, y ke belakang -> sama dengan ruang Z-Anatomy (meter, y ke atas)
for kode,nama in (('FMA62004','medula'),('FMA67943','pons'),('FMA67944','serebelum')):
    m=trimesh.load(f'{A0}/bp3d/{kode}.stl'); v=m.vertices/1000; m.vertices=np.c_[v[:,0],v[:,2],-v[:,1]]; Z['otak__'+nama]=m
def titik(ms,n):
    per=max(1,n//len(ms)); P=[];N=[];K=[]
    for i,m in enumerate(ms): p,f=trimesh.sample.sample_surface(m,per,seed=1); P.append(p);N.append(m.face_normals[f]);K.append(np.full(len(p),i))
    return np.vstack(P),np.vstack(N),np.concatenate(K)
def luar(ms,n,jarak=.003):
    P,N,K=titik(ms,n); d,i=cKDTree(P).query(P,k=12); b=((K[i]!=K[:,None])&(d<jarak)).any(1); return P[~b],N[~b]
seg=lambda s:[m for k,m in paru.items() if f'_{s}_' in k and ('segment' in k or k.endswith('posterior_basal'))]
L=lambda *k:[Z['acuan__'+x] for x in k]
A={'R':luar(seg('right'),24000),'L':luar(seg('left'),24000),'T':titik([m for k,m in trakea.items() if 'trachea' in k],3000)[:2],
   'Y':titik([m for k,m in laring.items() if 'thyroid' in k],2000)[:2],'C':titik([m for k,m in laring.items() if 'cricoid' in k],2000)[:2]}
B={'R':luar(L('Superior_lobe_of_right_lung','Middle_lobe_of_right_lung','Inferior_lobe_of_right_lung'),24000),
   'L':luar(L('Superior_lobe_of_left_lung','Inferior_lobe_of_left_lung'),24000),'T':titik(L('Trachea'),3000)[:2],
   'Y':titik(L('Thyroid_cartilage'),2000)[:2],'C':titik(L('Cricoid_cartilage'),2000)[:2]}
X=[];Y=[]
for k in A:
    a,b=A[k][0],B[k][0]
    for t in ((0,0,0),(1,1,1),(0,1,0),(1,0,1),(.5,.5,.5)): t=np.array(t); X.append(b.min(0)+t*np.ptp(b,0));Y.append(a.min(0)+t*np.ptp(a,0))
M=np.linalg.lstsq(h(np.array(X)),np.array(Y),rcond=None)[0]; trA={k:cKDTree(np.c_[A[k][0],A[k][1]*.02]) for k in A}
def pasang(q,nq,k,maks):
    _,i=trA[k].query(np.c_[q,nq*.02]); r=np.linalg.norm(A[k][0][i]-q,axis=1); return i,r<maks
def nrm(n): q=n@np.linalg.inv(M[:3]).T; return q/np.linalg.norm(q,axis=1)[:,None]
for it in range(40):
    P=[];Q=[];W=[]
    for k in B:
        b,nb=B[k]; i,ok=pasang(h(b)@M,nrm(nb),k,max(.05*.9**it,.012)); P.append(b[ok]);Q.append(A[k][0][i[ok]]);W.append(np.full(ok.sum(),1/max(ok.sum(),1)**.5*(1 if k in'RL' else .5)))
    P,Q,W=np.vstack(P),np.vstack(Q),np.concatenate(W)[:,None]; M=np.linalg.lstsq(h(P)*W,Q*W,rcond=None)[0]
f=[lambda p:h(p)@M]
def terap(p):
    for g in f: p=g(p)
    return p
class Lengkung:
    def __init__(s,P,D,lam):
        s.P=P; n=len(P); K=cdist(P,P)-lam*np.eye(n); E=h(P); G=np.block([[K,E],[E.T,np.zeros((4,4))]]); s.w=np.linalg.solve(G,np.vstack([D,np.zeros((4,3))]))
    def __call__(s,p):
        o=np.empty_like(p)
        for i in range(0,len(p),20000): q=p[i:i+20000]; o[i:i+20000]=q+cdist(q,s.P)@s.w[:-4]+h(q)@s.w[-4:]
        return o
# --- patokan kepala dan leher ---
kanal=lambda n:(lambda m:(lambda z,i:np.array([0,np.median(m[:,1]),(z[i]+z[i+1])/2]))(np.sort(m[:,2]),np.argmax(np.diff(np.sort(m[:,2])))))(Z[n].vertices[abs(Z[n].vertices[:,0])<.004])
leher={'Atlas_C1_':(.745,-.0075),'Axis_C2_':(.735,-.0075),'Vertebra_C3':(.722,-.008),'Vertebra_C4':(.707,-.010),'Vertebra_C5':(.691,-.0105),'Vertebra_C6':(.675,-.012),'Vertebra_C7':(.660,-.016)} # (y,z) sumsum HRA
Lz=[];Lh=[]
for n,(y,z) in leher.items(): Lz.append(kanal('vertebra__'+n)); Lh.append([-.003,y,z])
wajah=[((0,1.5582,.1158),(0,.766,.131)),((0,1.5172,.0837),(0,.713,.099)),((0,1.4965,.075),(0,.699,.090)),((-.0067,1.623,-.1034),(0,.803,-.085))]
az,ah=map(np.array,zip(*(wajah+list(zip(Lz[:2],Lh[:2])))))
# kemiripan (skala per sumbu x=y=z, putar, geser) untuk tengkorak
def mirip(a,b):
    ca,cb=a.mean(0),b.mean(0); U,sv,Vt=np.linalg.svd((a-ca).T@(b-cb)); R=(U@np.diag([1,1,np.sign(np.linalg.det(U@Vt))])@Vt); s=np.trace(((a-ca)@R).T@(b-cb))/((a-ca)**2).sum(); return lambda p:(p-ca)@R*s+cb,s
kep,sk=mirip(az,ah); print('skala tengkorak',round(sk,3),'sisa patokan mm',(np.linalg.norm(kep(az)-ah,axis=1)*1000).round(1))
tk=np.vstack([trimesh.sample.sample_surface(Z[n],k,seed=2)[0] for n,k in (('kepala__Occipital_bone',40),('kepala__Maxilla_l',12),('kepala__Maxilla_r',12),('kepala__Mandible',40),('kepala__Sphenoid_bone',14),('kepala__Nasal_septal_cartilage',6),('otak__pons',6),('otak__medula',6))])
Kz=np.vstack([tk,np.array(Lz[2:])]); Kh=np.vstack([kep(tk),np.array(Lh[2:])])
for it,(lam,maks) in enumerate(((3e-3,.03),(1e-3,.025),(3e-4,.02),(1e-4,.015),(1e-4,.012))):
    P=[];Q=[]
    for k in B:
        b,nb=B[k]; s=rng.choice(len(b),min(len(b),350 if k in'RL' else 70),False); q=terap(b[s]); i,ok=pasang(q,nrm(nb[s]),k,maks); P.append(q[ok]);Q.append(A[k][0][i[ok]])
    P.append(terap(Kz));Q.append(Kh); P,Q=np.vstack(P),np.vstack(Q); f.append(Lengkung(P,Q-P,lam*20))
for k in B: d,_=cKDTree(A[k][0]).query(terap(B[k][0][::4])); print(k,'sisa mm [50,90]',(np.percentile(d,[50,90])*1000).round(1))
nm=[n for n in Z if not n.startswith('acuan__')]; V=terap(np.vstack([Z[n].vertices for n in nm])); c=0; hasil={}
for n in nm: m=Z[n].copy(); m.vertices=V[c:c+len(m.vertices)]; c+=len(m.vertices); hasil[n]=m
# Diafragma dan dinding dada tidak boleh menembus paru: dorong keluar secukupnya, lalu ratakan
PA=np.vstack([A['R'][0],A['L'][0]]);NA=np.vstack([A['R'][1],A['L'][1]]); tr=cKDTree(PA)
def tanda(v): d,i=tr.query(v,k=6); return ((v[:,None]-PA[i])*NA[i]).sum(2).mean(1),NA[i].mean(1),d[:,0]
for n,m in hasil.items():
    g=n.split('__')[0]
    if g not in('diafragma','iga','interkostal','sternum','tulang_rawan_iga','vertebra','diskus'): continue
    e=m.edges_unique; deg=np.bincount(e.ravel(),minlength=len(m.vertices))[:,None].clip(1); jarak=.0015 if g=='diafragma' else .001
    for u in range(12):
        s,nn,d=tanda(m.vertices); w=(d<.02)&(s<jarak)
        if not w.any(): break
        D=np.zeros_like(m.vertices); D[w]=nn[w]/np.linalg.norm(nn[w],axis=1)[:,None]*(jarak-s[w])[:,None]
        for _ in range(6): S=np.zeros_like(D); np.add.at(S,e[:,0],D[e[:,1]]); np.add.at(S,e[:,1],D[e[:,0]]); S/=deg; D=np.where(np.linalg.norm(S,axis=1)[:,None]>np.linalg.norm(D,axis=1)[:,None],S,D)
        m.vertices=m.vertices+D*.9
for g in ('iga__','sternum','vertebra','tulang_rawan','interkostal','diafragma','klavikula'):
    v=np.vstack([m.vertices for n,m in hasil.items() if n.startswith(g)]); s,_,d=tanda(v); w=d<.02; print(f'{g:13s} menembus paru >1 mm: {(s[w]<-.001).sum()/len(v)*100:.2f}%  terdalam {max(0,-s[w].min()*1000) if w.any() else 0:.1f} mm')
trimesh.Scene(hasil).export(A0+'/z_di_hra.glb'); print('selesai',round(time.time()-t0,1),'dtk')
