// XPBD linen bag, 20 x 28 cm, with the calendar as a rigid body. cm, s.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define HZ 3000
#define NU 128
#define NV 90
#define N0 (NU*NV)
#define M 26
#define NC (4*M)
#define N (N0+NC)
typedef struct{float x,y,z;}V; 
static V x[N],p[N],v[N],sx[N],sv[N]; static float w[N],con[N];
static const float SU=40.f/NU,SV=28.f/(NV-1);
#define ID(j,i) ((j)*NU+(((i)+NU)%NU))
static inline V sub(V a,V b){return(V){a.x-b.x,a.y-b.y,a.z-b.z};} static inline V add(V a,V b,float s){return(V){a.x+b.x*s,a.y+b.y*s,a.z+b.z*s};} static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static float DT=1.f/HZ; static float clen=.6, calY=.22; static int calOn=1; static float KB=2.0,DAMP=2.f,FR=.2,CALF=.12;
static float sm(float a,float b,float t){t=(t-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
static float ez(float t){t=t<0?0:t>1?1:t;return t<.5?4*t*t*t:1-powf(-2*t+2,3)/2;}
static inline void dist(int a,int b,float L,float at){V d=sub(x[a],x[b]);float l=sqrtf(dot(d,d))+1e-9f,s=(l-L)/(l*(w[a]+w[b]+at));x[a]=add(x[a],d,-s*w[a]);x[b]=add(x[b],d,s*w[b]);}
static inline void lap(int a,int b,int c,float at,V r){V C={x[a].x-2*x[b].x+x[c].x-r.x,x[a].y-2*x[b].y+x[c].y-r.y,x[a].z-2*x[b].z+x[c].z-r.z};float s=1/(6+at);x[a]=add(x[a],C,-s);x[b]=add(x[b],C,2*s);x[c]=add(x[c],C,-s);}
static float bk[N0]; // bending multiplier
// ---- calendar
static int box(V*q,float cy,float hx,float hy,float hz,float r){ // push out of a box grown by r
  float dx=fabsf(q->x)-hx-r,dy=fabsf(q->y-cy)-hy-r,dz=fabsf(q->z)-hz-r;if(dx>=0||dy>=0||dz>=0)return 0;
  float ex=fabsf(q->x)-hx,ey=fabsf(q->y-cy)-hy,ez_=fabsf(q->z)-hz;int no=(ex>0)+(ey>0)+(ez_>0);
  if(no>=2){float a=ex>0?ex:0,b=ey>0?ey:0,c=ez_>0?ez_:0,l=sqrtf(a*a+b*b+c*c);if(l>=r)return 0;float s=r/l;if(ex>0)q->x=copysignf(hx+a*s,q->x);if(ey>0)q->y=cy+copysignf(hy+b*s,q->y-cy);if(ez_>0)q->z=copysignf(hz+c*s,q->z);return 1;}
  if(dz>=dx&&dz>=dy)q->z=copysignf(hz+r,q->z);else if(dx>=dy)q->x=copysignf(hx+r,q->x);else q->y=cy+copysignf(hy+r,q->y-cy);return 1;}
static int ring(V*q,float cx,float r){float dy=q->y-(calY+19.85f),dz=q->z,dx=q->x-cx,l=sqrtf(dy*dy+dz*dz)+1e-6f,e=l-1.5f,d=sqrtf(e*e+dx*dx)+1e-6f;if(d>=.17f+r)return 0;float s=(.17f+r)/d;e*=s;dx*=s;q->x=cx+dx;q->y=calY+19.85f+dy/l*(1.5f+e);q->z=dz/l*(1.5f+e);return 1;}
static void collide(int i,float r){int h=0;V o=x[i];
  if(calOn&&x[i].y>calY-.5f&&x[i].y<calY+22){h|=box(&x[i],calY+1.5f,6.6,1.4,1.9,r+.1f);h|=box(&x[i],calY+11.45f,6.0,8.1,.95,r);h|=box(&x[i],calY+11.5f,6.45,8.65,.2,r+.12f);h|=ring(&x[i],-4,r);h|=ring(&x[i],4,r);}
  if(h){float f=CALF*.5f;p[i]=add(p[i],sub(x[i],p[i]),f);}
  if(x[i].y<r*.6f){x[i].y=r*.6f;float f=FR;p[i].x+=(x[i].x-p[i].x)*f;p[i].z+=(x[i].z-p[i].z)*f;p[i].y+=(x[i].y-p[i].y)*.5f;}}
// ---- self contact
#define HS 65536
static int hd[HS],nx[N];static int(*pr)[2];static float*pt;static int np;
static unsigned hk(int a,int b,int c){return((unsigned)(a*73856093)^(unsigned)(b*19349663)^(unsigned)(c*83492791))&(HS-1);}
static float TH=.3,cord=3,push=0,PK=14,PH=0;
static void pairs(){const float R=.4f;memset(hd,-1,sizeof hd);np=0;
  #define CE(q) (int)floorf((q)/R)
  for(int i=0;i<N;i++){unsigned k=hk(CE(x[i].x),CE(x[i].y),CE(x[i].z));
    int a=CE(x[i].x),b=CE(x[i].y),c=CE(x[i].z);for(int u=-1;u<2;u++)for(int vv=-1;vv<2;vv++)for(int t=-1;t<2;t++)for(int q=hd[hk(a+u,b+vv,c+t)];q>=0;q=nx[q]){
      V d=sub(x[i],x[q]);if(dot(d,d)>R*R)continue;float th=TH;int dup=0;
      if(i<N0&&q<N0){int j1=i/NU,i1=i%NU,j2=q/NU,i2=q%NU,di=abs(i1-i2);if(di>NU/2)di=NU-di;if(di<=2&&abs(j1-j2)<=2)continue;if(j1+j2<3)continue;
        float s1=fminf(fabsf(i1-64.f),fminf(i1,NU-i1)),s2=fminf(fabsf(i2-64.f),fminf(i2,NU-i2));float md=(j1+j2)*SV;if(md<th)th=md;md=(s1+s2)*SU*.7f;if(di<=6&&md<th)th=md;if(th<.02f)continue;}
      else if(i>=N0&&q>=N0){if(i/ M==q/ M&&abs(i-q)<3)continue;int e1=(i-N0)%M,e2=(q-N0)%M;if(e1>M-3||e2>M-3||e1<2||e2<2)continue;th=.29f;}
      else{int ci=i>=N0?i:q;if((ci-N0)%M<2)continue;th=.25f;}
      for(int z=np-1;z>=0&&pr[z][0]==i;z--)if(pr[z][1]==q){dup=1;break;}if(dup)continue;
      if(np<4000000){pr[np][0]=i;pr[np][1]=q;pt[np++]=th;}}
    nx[i]=hd[k];hd[k]=i;}}
static void selfc(){for(int k=0;k<np;k++){int a=pr[k][0],b=pr[k][1];V d=sub(x[a],x[b]);float l2=dot(d,d);if(l2>=pt[k]*pt[k])continue;float l=sqrtf(l2)+1e-7f,s=.5f*(pt[k]-l)/l*(2/(w[a]+w[b]));x[a]=add(x[a],d,s*w[a]);x[b]=add(x[b],d,-s*w[b]);
    V ra=sub(x[a],p[a]),rb=sub(x[b],p[b]),r=sub(ra,rb);p[a]=add(p[a],r,.12f);p[b]=add(p[b],r,-.12f);}}
// ---- drivers
static float holdS=0,phi=0,ha=8.2,hb=3.2,hy=22.9; static float rimS=0,cin=0,cra=9,crb=3.6,liftS=0,liftY=0; // cin: 0 off, else the cord loop radius
static const int JC=80;
static float angOf[NU];
static void drive(){
  if(holdS>0){float c=cosf(phi),s=sinf(phi);for(int i=0;i<NU;i++){float t=angOf[i],ct=cosf(t),st=sinf(t),e=2.f/2.8f;float X=-ha*copysignf(powf(fabsf(ct),e),ct),Z=hb*copysignf(powf(fabsf(st),e),st),Y=hy;V T={X,Y*c+Z*s,-Y*s+Z*c};if(T.y<.12f)T.y=.12f;int k=ID(JC,i);x[k]=add(x[k],sub(T,x[k]),holdS);if(rimS>0){Y=hy+7*SV;T=(V){X,Y*c+Z*s,-Y*s+Z*c};if(T.y<.12f)T.y=.12f;k=ID(JC+7,i);x[k]=add(x[k],sub(T,x[k]),holdS*rimS);}}}
  if(liftS>0){V c={0,0,0};for(int i=0;i<NU;i++)c=add(c,x[ID(JC,i)],1.f/NU);for(int j=JC-2;j<=JC+2;j++)for(int i=0;i<NU;i++){int k=ID(j,i);x[k].y+=(liftY+(j-JC)*SV-x[k].y)*liftS;x[k].x-=c.x*liftS;x[k].z-=c.z*liftS;}}
  if(cin>0){V c={0,0,0};for(int i=0;i<NU;i++)c=add(c,x[ID(JC,i)],1.f/NU);float ra=cra,rb=crb;
    // cloth spread evenly along the cord: what the cord gives up in length goes into pleats
    float P=2*M_PI*sqrtf((ra*ra+rb*rb)/2),K=PK,lam=P/K,q=39.6f/P,A=q>1?lam/4*sqrtf(q*q-1)*.92f:0;
    for(int i=0;i<NU;i++){float t=2*M_PI*i/NU,ph=K*t+PH+.9f*sinf(2*t+1)+.7f*sinf(3*t+2.2f),pl=cosf(ph),am=A*(1+.28f*sinf(4*t+.7f)+.2f*sinf(5*t+3));pl=copysignf(powf(fabsf(pl),.8f),pl);
      float nx_=-cosf(t)/ra,nz_=sinf(t)/rb,nl=sqrtf(nx_*nx_+nz_*nz_);V T={c.x-ra*cosf(t)+nx_/nl*am*pl,c.y+.0f,c.z+rb*sinf(t)+nz_/nl*am*pl};int k=ID(JC,i);V d=sub(T,x[k]);x[k].x+=d.x*cin;x[k].z+=d.z*cin;x[k].y+=d.y*cin*.6f;}}
}
static float k0h[N0],k0v[N0];static V nm[N0];static float rum=0;
static void nrm(){for(int j=0;j<NV;j++)for(int i=0;i<NU;i++){V a=sub(x[ID(j,i+1)],x[ID(j,i-1)]),b=sub(x[ID(j<NV-1?j+1:j,i)],x[ID(j?j-1:0,i)]);V n={a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};float l=1/(sqrtf(dot(n,n))+1e-9f);nm[ID(j,i)]=(V){n.x*l,n.y*l,n.z*l};}}
static void learn(){nrm();for(int j=0;j<NV;j++)for(int i=0;i<NU;i++){int a=ID(j,i);V h=add(add(x[ID(j,i-1)],x[ID(j,i+1)],1),x[a],-2);float q=dot(h,nm[a]);k0h[a]=fmaxf(-.1f,fminf(.1f,q));k0v[a]=0;if(j&&j<NV-1){h=add(add(x[a-NU],x[a+NU],1),x[a],-2);q=dot(h,nm[a]);k0v[a]=fmaxf(-.1f,fminf(.1f,q));}if(i==0||i==64||j<4)k0h[a]=k0v[a]=0;}}
static int sc=0;
static void step(){
  if(sc++%6==0)pairs();
  const float g=981,cap=.05f;float dm=1-DAMP*DT;
  for(int i=0;i<N;i++){v[i].y-=g*DT;v[i]=(V){v[i].x*dm,v[i].y*dm,v[i].z*dm};p[i]=x[i];V d={v[i].x*DT,v[i].y*DT,v[i].z*DT};float l=sqrtf(dot(d,d));if(l>cap)d=(V){d.x*cap/l,d.y*cap/l,d.z*cap/l};x[i]=add(x[i],d,1);}
  // the cord ends leave the channel at the side seams and are laid over the shoulders, away from the print
  for(int i=N0;i<N;i++){float X=(i-N0)/M<2?-1:1;float k=(i-N0)%M/(float)M;x[i].x+=X*push*DT*DT*k;x[i].z-=x[i].z*cord*DT*k;}
  // bending stiffness from the linen's drape length KB: k = g c^3 / d^4
  float d4=SU*SU*SU*SU,at=d4/(981*KB*KB*KB)/(DT*DT),sh=4.0e-7f/(DT*DT);
  // parity batches: no sweep direction, so no left-over bias that flips every step
  for(int q=0;q<2;q++)for(int j=0;j<NV;j++)for(int i=q;i<NU;i+=2)dist(ID(j,i),ID(j,i+1),SU,.02f);
  for(int q=0;q<2;q++)for(int j=q;j<NV-1;j+=2)for(int i=0;i<NU;i++)dist(ID(j,i),ID(j+1,i),SV,0);
  float dg=sqrtf(SU*SU+SV*SV);for(int q=0;q<2;q++)for(int j=q;j<NV-1;j+=2)for(int o=0;o<2;o++){for(int i=o;i<NU;i+=2)dist(ID(j,i),ID(j+1,i+1),dg,sh);for(int i=o;i<NU;i+=2)dist(ID(j,i+1),ID(j+1,i),dg,sh);}
  V z={0,0,0};if(rum>0&&sc%4==1)nrm();
  #define RR(k) (rum>0?(V){nm[a].x*k[a]*rum,nm[a].y*k[a]*rum,nm[a].z*k[a]*rum}:z)
  for(int q=0;q<4;q++)for(int j=0;j<NV;j++)for(int i=q;i<NU;i+=4){int a=ID(j,i);lap(ID(j,i-1),a,ID(j,i+1),at/((i==0||i==64)?bk[a]*.5f:bk[a]),RR(k0h));}
  for(int q=0;q<3;q++)for(int j=1+q;j<NV-1;j+=3)for(int i=0;i<NU;i++){int a=ID(j,i);lap(a-NU,a,a+NU,at/bk[a],RR(k0v));}
  for(int i=1;i<64;i++)dist(ID(0,i),ID(0,NU-i),1e-4f,0);
  // cords
  for(int c=0;c<4;c++){int b=N0+c*M;int at0=ID(JC,(c<2?0:64)+((c&1)?1:-1));V mid=x[at0];float s=.5f;V d=sub(x[b],mid);x[b]=add(x[b],d,-s*1.6f);x[at0]=add(x[at0],d,.05f);
    for(int k=0;k<M-1;k++)dist(b+k,b+k+1,clen/ (M-1),0);for(int k=1;k<M-1;k++)lap(b+k-1,b+k,b+k+1,1.5f,(V){0,0,0});}
  for(int s=0;s<2;s++)dist(N0+(2*s)*M+M-1,N0+(2*s+1)*M+M-1,1e-4f,0);
  drive();selfc();
  for(int i=0;i<N0;i++)collide(i,.15f);for(int i=N0;i<N;i++)collide(i,.2f);
  for(int i=0;i<N;i++){V d=sub(x[i],p[i]);v[i]=(V){d.x/DT,d.y/DT,d.z/DT};}
}
static FILE*fo;static int nf=0;static void rec(float tag){fwrite(&tag,4,1,fo);fwrite(&calY,4,1,fo);fwrite(x,sizeof(V),N,fo);nf++;}
static void stat(const char*n){float mx=0,av=0,vv=0,ymax=0;for(int j=0;j<NV-1;j++)for(int i=0;i<NU;i++){V d=sub(x[ID(j,i)],x[ID(j+1,i)]);float s=sqrtf(dot(d,d))/SV-1;if(s>mx)mx=s;av+=fabsf(s);}for(int i=0;i<N0;i++){vv+=sqrtf(dot(v[i],v[i]));if(x[i].y>ymax)ymax=x[i].y;}fprintf(stderr,"%s stretch max %.3f avg %.4f speed %.2f top %.2f pairs %d\n",n,mx,av/N0,vv/N0,ymax,np);}
int main(int c,char**a){
  pr=malloc(4000000*8);pt=malloc(4000000*4);if(c>2)KB=atof(a[2]);float RC=c>3?atof(a[3]):2.0;if(c>4)PK=atof(a[4]);if(c>5)PH=atof(a[5]);fo=fopen(a[1],"wb");
  // print-safe arc length parametrisation of the mouth
  {int K=20000;static float L[20001];float px=0,pz=0;for(int k=0;k<=K;k++){float t=2*M_PI*k/K,ct=cosf(t),st=sinf(t),e=2.f/2.8f,X=-8.2f*copysignf(powf(fabsf(ct),e),ct),Z=3.2f*copysignf(powf(fabsf(st),e),st);L[k]=k?L[k-1]+hypotf(X-px,Z-pz):0;px=X;pz=Z;}int k=0;for(int i=0;i<NU;i++){while(L[k]<L[K]*i/NU)k++;angOf[i]=2*M_PI*k/K;}fprintf(stderr,"mouth girth %.1f\n",L[K]);}
  for(int i=0;i<N;i++)w[i]=1;srand(3);
  for(int j=0;j<NV;j++){float h=j*SV,k=sm(0,2.8,h),B=.02f+2.95f*k,A=10-1.7f*k,y=h<2.4?.12f+.1f*h*h/2.4f:.36f+(h-2.4f);for(int i=0;i<NU;i++){float t=angOf[i],ct=cosf(t),st=sinf(t),e=2.f/2.8f;x[ID(j,i)]=(V){-A*copysignf(powf(fabsf(ct),e),ct),y,B*copysignf(powf(fabsf(st),e),st)};V*q=&x[ID(j,i)];q->x+=.03f*(rand()/(float)RAND_MAX-.5f);q->z+=(j?.06f:0)*(rand()/(float)RAND_MAX-.5f);
      bk[ID(j,i)]=(j>=78&&j<=84)?3:(j>=NV-3?2.5:j<3?1.5:1);}}
  clen=5.5;for(int s=0;s<4;s++){V o=x[ID(JC,(s<2?0:64)+((s&1)?1:-1))];float X=s<2?-1:1;for(int k=0;k<M;k++){float t=k/(M-1.f);x[N0+s*M+k]=(V){o.x+X*(.35f+.5f*sinf(3.14f*t)),o.y-clen*t*.9f,o.z*(1-t)+(s&1?.25f:-.25f)*(1-t)};}w[N0+s*M+M-1]=.3f;}
  memcpy(p,x,sizeof x);
  int S=HZ;holdS=.03;hy=22.6;DAMP=8;for(int i=0;i<S*1.6;i++)step();DAMP=3;for(int i=0;i<S*.8;i++)step();stat("open");
  memcpy(sx,x,sizeof x);memcpy(sv,v,sizeof v);
  // ---- A: pull the cord
  int FA=16;float TA=2.0;rec(0);int tot=(int)(S*TA);for(int i=1;i<=tot;i++){float t=i/(float)tot,k=sm(0,.8,t);holdS=.03f*(1-sm(0,.12,t));liftS=.03f*(1-sm(.82,1,t));liftY=22.6f+.5f*k;push=700*sm(.1,.6,t);cin=.12f*sm(0,.12,t);cra=RC*1.2f+(9.2f-RC*1.2f)*(1-k);crb=RC*.9f+(3.7f-RC*.9f)*(1-k);clen=5.5f+4.2f*k;DAMP=3+5*sm(.6,1,t);step();if(i%(tot/FA)==0&&i<tot)rec(t);}
  stat("cinched");DAMP=3;rec(.97);for(int i=1;i<=S*2;i++){push=700-660*sm(0,.8,i/(S*2.f));step();if(i==S/5||i==S/2||i==S)rec(.98);}DAMP=14;for(int i=0;i<S*1.5;i++)step();rec(1);learn();stat("tied");fprintf(stderr,"frames A %d\n",nf);int A0=nf;
  // ---- B: lift the calendar out, lay the empty bag down
  memcpy(x,sx,sizeof x);memcpy(v,sv,sizeof v);memcpy(p,x,sizeof x);cin=0;liftS=0;clen=5.5;holdS=.03;DAMP=3;
  int FB=34;float TB=4.4;tot=(int)(S*TB);rec(0);for(int i=1;i<=tot;i++){float o=i/(float)tot;cord=3*(1-sm(.42,.5,o));push=250*sm(.4,.5,o)*(1-sm(.8,.92,o));rum=.42f*sm(.36,.7,o);calY=.22f+28.4f*ez(o/.4f);if(o>.395f)calOn=0;float q=sm(.42,.8,o);phi=q*1.555f;hb=3.2f-2.9f*sm(.42,.74,o);ha=8.2f+1.5f*sm(.42,.74,o);hy=22.6f+2.2f*sm(.42,.74,o);rimS=sm(.40,.44,o);holdS=.03f*(1-sm(.84,.9,o));DAMP=3+9*sm(.86,1,o);step();if(i%(tot/FB)==0)rec(o);}
  stat("laid");fprintf(stderr,"frames B %d\n",nf-A0);fclose(fo);return 0;}
