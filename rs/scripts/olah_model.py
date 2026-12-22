"""Rakit model situs dari aset mentah yang sudah satu ruang (HRA). Satuan keluaran: desimeter, pusat di y=0,5 m.

Pakai: python -I olah_model.py <aset-mentah> <keluaran>
Tidak ada bentuk organ yang dibuat ulang. Rongga pleura = permukaan paru asli yang digeser 2,5 mm keluar.
"""
import sys,json,pickle,time,numpy as np,trimesh
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra,connected_components
A,O=sys.argv[1:3]; t0=time.time(); h=lambda p:np.c_[p,np.ones(len(p))]
def muat(f,saring=lambda n:True):
    sc=trimesh.load(f,process=False); o={}
    for n in sc.graph.nodes_geometry:
        if not saring(n): continue
        T,g=sc.graph[n]; m=sc.geometry[g]; o[n]=trimesh.Trimesh(trimesh.transform_points(m.vertices,T),m.faces,process=False)
    return o
H=lambda n,s=lambda n:True:muat(f'{A}/hra/{n}.glb',s)
Z=muat(A+'/z_di_hra.glb'); paru=H('lung'); laring=H('larynx'); trakea=H('trachea'); utama=H('main-bronchus'); jantung=H('heart')
pd=H('blood-vasculature',lambda n:any(k in n for k in('aort','pulmonary','vena_cava','brachiocephalic','left_common_carotid_artery_a','subclavian')))
U=muat(A+'/hra_united.glb',lambda n:n.startswith('VH_M_') and any(k in n for k in('vocalis','cricoarytenoid','cricothyroid','thyroarytenoid','thyroepiglott','VH_M_arytenoid','aryepi','kidney_capsule','renal_pyramid','outer_cortex','renal_column')))
VH=pickle.load(open(A+'/vhm.pkl','rb')); MV=np.vstack([np.eye(3)*.8,[.0058,.5424,.0021]]) # skala 0,8 + geser: cocok tepat (sisa <1 mm) dengan laring HRA
vh=lambda n:(h(VH[n]['v'])@MV,VH[n]['f'],VH[n]['uv'])
def gab(ms):
    m=trimesh.util.concatenate([trimesh.Trimesh(x.vertices,x.faces,process=False) for x in ms]); m.merge_vertices(digits_vertex=6); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices(); return m
def kecil(p): return (np.asarray(p)-[0,.5,0])*10
def simpan(nama,isi):
    sc=trimesh.Scene(); tot=0
    for n,m in isi.items():
        uv=None
        if isinstance(m,tuple): v,f,uv=m; m=trimesh.Trimesh(v,f,process=False)
        m=trimesh.Trimesh(kecil(m.vertices),m.faces,process=False)
        if uv is not None:
            w=trimesh.Trimesh(m.vertices,m.faces,process=False); _,iv=np.unique(np.round(w.vertices,5),axis=0,return_inverse=True); iv=iv.ravel() # normal halus melewati sambungan UV
            fn=np.cross(m.vertices[m.faces[:,1]]-m.vertices[m.faces[:,0]],m.vertices[m.faces[:,2]]-m.vertices[m.faces[:,0]]); N=np.zeros((iv.max()+1,3))
            for k in range(3): np.add.at(N,iv[m.faces[:,k]],fn)
            N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; m=trimesh.Trimesh(m.vertices,m.faces,vertex_normals=N[iv],visual=trimesh.visual.TextureVisuals(uv=uv),process=False)
        else: m.vertex_normals
        sc.add_geometry(m,node_name=n,geom_name=n); tot+=len(m.faces)
    sc.export(f'{O}/{nama}.glb',include_normals=True); print(f'{nama:10s} {len(isi)} bagian {tot} segitiga')
z=lambda *a:[m for n,m in Z.items() if any(n.startswith(x) for x in a)]
ka=lambda *a:[m for n,m in Z.items() if any(n.startswith(x) for x in a) and n.endswith('_r')]; ki=lambda *a:[m for n,m in Z.items() if any(n.startswith(x) for x in a) and n.endswith('_l')]
q=lambda d,*a:[m for n,m in d.items() if any(x in n for x in a)]
rl={'rawan_tiroid':gab(q(laring,'thyroid')),'rawan_krikoid':gab(q(laring,'cricoid')),'rawan_aritenoid':gab(q(laring,'arytenoid','corniculate')),'epiglotis':gab(q(laring,'epiglottic'))}
simpan('dada',{
 'paru_ka_atas':vh('VHM_Upper_Lobe_Lung_R'),'paru_ka_tengah':vh('VHM_Middle_Lobe_Lung_R'),'paru_ka_bawah':vh('VHM_Lower_Lobe_Lung_R'),
 'paru_ki_atas':vh('VHM_Upper_Lobe_Lung_L'),'paru_ki_bawah':vh('VHM_Lower_Lobe_Lung_L'),
 'mukosa_napas':vh('VHM_Tracheal_Mucosa'),'rawan_trakea':gab(q(trakea,'tracheal_cartilage')+q(utama,'cartilage')),'rawan_bronkus':gab(q(paru,'cartilage')),
 **rl,'iga_ka':gab(ka('iga__')),'iga_ki':gab(ki('iga__')),'rawan_iga':gab(z('tulang_rawan_iga')),'sternum':gab(z('sternum')),
 'vertebra':gab([m for n,m in Z.items() if n.startswith('vertebra__') and not any(k in n for k in('Atlas','Axis','L2','L3'))]),'diskus':gab([m for n,m in Z.items() if n.startswith('diskus__') and not any(k in n for k in('L1_L2','L2_L3','C2_C3'))]),
 'gelang_bahu':gab(z('klavikula_skapula')),'diafragma':gab(z('diafragma')),'interkostal_eksterna':gab(z('interkostal__External')),'interkostal_interna':gab(z('interkostal__Internal'))})
simpan('jantung',{
 'ventrikel_kiri':gab(q(jantung,'left_ventricle')),'ventrikel_kanan':gab(q(jantung,'right_ventricle')),'atrium_kiri':gab(q(jantung,'left_cardiac_atrium')),'atrium_kanan':gab(q(jantung,'right_cardiac_atrium')),
 'septum':gab(q(jantung,'septum')),'katup_mitral':gab(q(jantung,'mitral')),'katup_aorta':gab(q(jantung,'aortic_valve')),'katup_trikuspid':gab(q(jantung,'tricuspid')),'katup_pulmonal':gab(q(jantung,'pulmonary_valve')),'papilaris':gab(q(jantung,'papillary')),
 'aorta':gab(q(pd,'aortic_arch','ascending_aorta','descending_aorta_a','brachiocephalic_artery','left_common_carotid_artery_a')),'arteri_pulmonalis':gab(q(pd,'pulmonary_artery','pulmonary_trunk')),
 'vena_pulmonalis':gab(q(pd,'pulmonary_vein')),'vena_kava':gab(q(pd,'superior_vena_cava','inferior_vena_cava_a','brachiocephalic_vein'))})
simpan('tenggorok',{
 'lidah':gab(z('faring__Tongue')),'palatum_mole':gab(z('faring__Soft_palate')),'uvula':gab(z('faring__Uvula')),'mukosa_hidung':gab(z('faring__Mucosa_of_nasal')),'nasofaring':gab(z('faring__Nasopharynx')),'orofaring':gab(z('faring__Oropharynx')),'laringofaring':gab(z('faring__Laryngopharynx')),
 'konstriktor':gab(z('faring__Inferior_ph','faring__Middle_ph','faring__Superior_ph')),'palatofaringeus':gab(z('faring__Palatoph')),
 'tonsil_kiri':gab(list(H('palatine-tonsil-l').values())),'tonsil_kanan':gab(list(H('palatine-tonsil-r').values())),
 'tulang_wajah':gab(z('kepala__Maxilla','kepala__Palatine','kepala__Inferior_nasal','kepala__Nasal_bone','kepala__Vomer','kepala__Ethmoid')),'sekat_hidung':gab(z('kepala__Nasal_septal')),'mandibula':gab(z('kepala__Mandible')),'dasar_tengkorak':gab(z('kepala__Sphenoid','kepala__Occipital')),'hioid':gab(z('kepala__Hyoid')),
 'servikal':gab([m for n,m in Z.items() if any(k in n for k in('Atlas','Axis','Vertebra_C3','Vertebra_C4','Vertebra_C5','disc_C2','disc_C3','disc_C4'))]),
 **rl,'pita_suara':gab(q(U,'vocalis')),'tiroaritenoid':gab(q(U,'thyroarytenoid')),'krikoaritenoid':gab(q(U,'cricoarytenoid')),'krikotiroid':gab(q(U,'cricothyroid')),'aritenoideus':gab([m for n,m in U.items() if n in('VH_M_arytenoid','VH_M_thyroepiglottideus')]),
 'trakea_atas':vh('VHM_Tracheal_Mucosa'),'rawan_trakea':gab(q(trakea,'tracheal_cartilage'))})
sk=list(H('skin').values())[0]; v=sk.vertices; f=sk.faces[(v[sk.faces][:,:,1]>.27).all(1)]; sk=trimesh.Trimesh(v,f,process=False); sk=gab([sk]); simpan('kulit',{'kulit':sk})
simpan('ginjal',{'ginjal':gab(q(U,'kidney_capsule')),'piramid_ginjal':gab(q(U,'renal_pyramid'))})
# BodyParts3D memakai titik asal lain: geser supaya medula tepat menyambung sumsum C1 HRA (0, 0,747, -0,007)
for n,m in Z.items():
    if n.startswith('otak__'): m.apply_translation([0,.073,-.097])
simpan('otak',{'medula':gab(z('otak__medula')),'pons':gab(z('otak__pons')),'serebelum':gab(z('otak__serebelum'))})
# --- rongga pleura: selubung paru asli digeser 2,5 mm ---
from skimage.measure import marching_cubes
LB={'ka':['Upper_Lobe_Lung_R','Middle_Lobe_Lung_R','Lower_Lobe_Lung_R'],'ki':['Upper_Lobe_Lung_L','Lower_Lobe_Lung_L']}; ron={}; hilus={}
for s,ns in LB.items():
    P=[];N=[];K=[]
    for i,n in enumerate(ns):
        v,f,_=vh('VHM_'+n); m=trimesh.Trimesh(v,f,process=True); p,fi=trimesh.sample.sample_surface(m,14000,seed=1); P.append(p);N.append(m.face_normals[fi]);K.append(np.full(len(p),i))
    P,N,K=np.vstack(P),np.vstack(N),np.concatenate(K); d,i=cKDTree(P).query(P,k=10); b=((K[i]!=K[:,None])&(d<.004)).any(1); P,N=P[~b],N[~b]
    lo,hi=P.min(0)-.009,P.max(0)+.009; s_=.003; ax=[np.arange(lo[k],hi[k],s_) for k in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); g=G.reshape(-1,3)
    d,i=cKDTree(P).query(g,k=8); sd=((g[:,None]-P[i])*N[i]).sum(2).mean(1); sd=np.sign(sd)*d[:,0]; sd=sd.reshape(G.shape[:3])
    from scipy.ndimage import gaussian_filter; sd=gaussian_filter(sd,.8)
    v,f,_,_=marching_cubes(sd,.0025,spacing=(s_,)*3); m=trimesh.Trimesh(v+lo,f,process=False); m=max(m.split(only_watertight=False),key=lambda x:len(x.faces))
    if m.volume<0: m.invert()
    ron['rongga_'+s]=m; print('rongga',s,'volume L',round(m.volume*1000,2))
simpan('pleura',ron)
# --- TB: paru pasien (CT) disejajarkan afin ke paru HRA ---
tb={}; ref={s:np.vstack([vh('VHM_'+n)[0] for n in ns]) for s,ns in LB.items()}
for k in (1,2,3):
    T=muat(f'{A}/nih/tb_{k}.glb'); nm={('ki' if 'left' in n.lower() or n.lower().endswith('_l') else 'ka',n):m for n,m in T.items()}
    lg={s:[m for (a,n),m in nm.items() if a==s and 'lung' in n.lower()] for s in('ki','ka')}
    X=[];Y=[]
    for s in lg:
        a=np.vstack([m.vertices for m in lg[s]]); b=ref[s]
        for t in np.ndindex(2,2,2): t=np.array(t); X.append(a.min(0)+t*np.ptp(a,0)); Y.append(b.min(0)+t*np.ptp(b,0))
    # skala per sumbu + geser saja, supaya bentuk paru pasien tidak dipuntir
    X,Y=np.array(X),np.array(Y); D=np.array([np.polyfit(X[:,i],Y[:,i],1) for i in range(3)]); print('TB',k,[(n,len(m.faces)) for n,m in T.items()],D[:,0].round(4))
    for n,m in T.items():
        m.vertices=m.vertices*D[:,0]+D[:,1]; l=n.lower()
        jen='paru' if 'lung' in l else 'bronkus' if 'bronch' in l else 'infiltrat' if 'infil' in l else 'fokus' if 'foci' in l else None
        if jen is None: print('  dilewati',n); continue
        tb.setdefault(f'{jen}_{k}',[]).append(m)
simpan('tb',{n:gab(ms) for n,ms in tb.items()})
# --- jalur udara: kerangka pohon dari mukosa trakea-bronkus asli (jarak geodesik) ---
v,f,_=vh('VHM_Tracheal_Mucosa'); m=trimesh.Trimesh(v,f,process=False); m.merge_vertices(merge_tex=True,digits_vertex=6); v=m.vertices; e=m.edges_unique; w=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1); n=len(v)
G=coo_matrix((w,(e[:,0],e[:,1])),(n,n)).tocsr(); G=G+G.T; nc,lab=connected_components(G); utamaL=np.bincount(lab).argmax(); print('mukosa komponen',nc,np.bincount(lab)[:8])
atas=np.where((lab==utamaL)&(v[:,1]>v[lab==utamaL][:,1].max()-.003))[0]; d=dijkstra(G,indices=atas,min_only=True); langkah=.005; b=np.where(np.isfinite(d),(d/langkah).astype(int),-1)
simpul=[];induk=[];idv=-np.ones(n,int)
for t in range(b.max()+1):
    i=np.where(b==t)[0]
    if not len(i): continue
    c,l=connected_components(G[i][:,i])
    for k in range(c):
        j=i[l==k]
        if len(j)<5: continue
        nb=np.unique(G[j].indices); nb=nb[(b[nb]==t-1)]; pr=idv[nb]; pr=pr[pr>=0]; p=int(np.bincount(pr).argmax()) if len(pr) else -1
        if t>0 and p<0: continue
        c0=v[j].mean(0); simpul.append([*c0,float(np.linalg.norm(v[j]-c0,axis=1).mean())]); induk.append(p); idv[j]=len(simpul)-1
S=np.array(simpul); S[:,:3]=kecil(S[:,:3]); S[:,3]*=10; anak=set(induk); ujung=[i for i in range(len(S)) if i not in anak]
print('simpul',len(S),'ujung',len(ujung))
json.dump(dict(simpul=S.round(4).tolist(),induk=induk,ujung=ujung),open(O+'/jalur.json','w'),separators=(',',':'))
print('selesai',round(time.time()-t0,1))
