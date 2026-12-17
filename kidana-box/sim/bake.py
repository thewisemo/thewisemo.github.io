import numpy as np,zlib,sys
f=sys.argv[1];N=90*128+104;R=np.fromfile(f,np.float32).reshape(-1,2+N*3);tag=R[:,0];Y=R[:,1];X=R[:,2:].reshape(-1,N,3)
A=int(np.where(tag==1)[0][0])+1;X=np.concatenate([X[:A][::-1],X[A+1:]]);Yc=np.concatenate([Y[:A][::-1],Y[A+1:]]);F=len(X)
# does the calendar stay inside the cloth: no cloth point (vertex, edge or face centre) may lie inside its solids
G=X[:,:90*128].reshape(F,90,128,3);G=np.concatenate([G,G[:,:,:1]],2);S=[G,(G[:,:,1:]+G[:,:,:-1])/2,(G[:,1:]+G[:,:-1])/2,(G[:,1:,1:]+G[:,:-1,:-1])/2]
w={}
for n,(hx,a,b,hz) in dict(base=(6.65,0,3,1.95),paper=(6,3.35,19.35,.95),plate=(6.4,3,20.15,.16)).items():
    m=9
    for k in range(F):
        for s in S:
            p=s[k].reshape(-1,3);y=p[:,1]-Yc[k];d=np.maximum.reduce([np.abs(p[:,0])-hx,a-y,y-b,np.abs(p[:,2])-hz]);i=d.argmin()
            if d[i]<m:m=d[i];at=(k,p[i].round(2).tolist())
    w[n]=(round(float(m),3),at)
print('frames',F,'open at',A-1,'clearance',w)
q=np.round(X*500).astype(np.int32);assert abs(q).max()<32767
# order by columns of xyz, delta in time, then along the row; split low and high bytes
d=q.copy();d[1:]-=q[:-1];d=d.transpose(0,2,1);d[:,:,1:]-=d[:,:,:-1].copy();u=d.astype(np.int16).view(np.uint16);z=((u<<1)^(np.where(d<0,0xffff,0)).astype(np.uint16)).astype('<u2')
b=z.tobytes();raw=b[0::2]+b[1::2];c=zlib.compress(raw,9);open('../tex/cloth.bin','wb').write(np.array([F,A-1,90,128,26,0],'<u2').tobytes()+c);print('MB',len(c)/1e6,'cal Y',Yc[A-1],Yc[A+8])
