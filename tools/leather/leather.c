// Процедурна шкіра: рельєф (Вороний + шум), нитка, світло. Збирає й викликає build.py.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
typedef float f;
static inline uint32_t H(int x,int y,uint32_t s){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+s*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2654435769u;h^=h>>15;return h;}
static inline f R(uint32_t h){return (h>>8)*(1.0f/16777216.0f);}
static inline f clampf(f x,f a,f b){return x<a?a:x>b?b:x;}
static inline f ss(f a,f b,f x){f t=clampf((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static inline f grad(uint32_t h,f x,f y){f a=R(h)*6.2831853f;return cosf(a)*x+sinf(a)*y;}
static f pn(f x,f y,uint32_t s){int xi=(int)floorf(x),yi=(int)floorf(y);f u=x-xi,v=y-yi;
 f U=u*u*u*(u*(u*6-15)+10),V=v*v*v*(v*(v*6-15)+10);
 f a=grad(H(xi,yi,s),u,v),b=grad(H(xi+1,yi,s),u-1,v),c=grad(H(xi,yi+1,s),u,v-1),d=grad(H(xi+1,yi+1,s),u-1,v-1);
 return 1.5f*((a+(b-a)*U)+((c+(d-c)*U)-(a+(b-a)*U))*V);}
static f fb(f x,f y,int o,f g,uint32_t s){f a=1,t=0,n=0;for(int i=0;i<o;i++){t+=a*pn(x,y,s+i*17);n+=a;a*=g;x=x*2.03f+11.3f;y=y*2.03f-7.7f;}return t/n;}
// F1-комірка, відстань до межі (у частках комірки), id
static void vor(f x,f y,f jit,uint32_t s,f k,f*ed,uint32_t*id,f*f1){int xi=(int)floorf(x),yi=(int)floorf(y);f u=x-xi,v=y-yi;f bd=1e9,mx=0,my=0;int bi=0,bj=0;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){uint32_t h=H(xi+i,yi+j,s);f rx=i+.5f+jit*(R(h)-.5f)-u,ry=j+.5f+jit*(R(H(xi+i,yi+j,s^0x9e37u))-.5f)-v;f d=rx*rx+ry*ry;if(d<bd){bd=d;mx=rx;my=ry;bi=i;bj=j;*id=h;}}
 f e=4;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){uint32_t h=H(xi+bi+i,yi+bj+j,s);f rx=bi+i+.5f+jit*(R(h)-.5f)-u,ry=bj+j+.5f+jit*(R(H(xi+bi+i,yi+bj+j,s^0x9e37u))-.5f)-v;f dx=rx-mx,dy=ry-my,q=dx*dx+dy*dy;if(q>1e-5f){f d=(.5f*(mx+rx)*dx+.5f*(my+ry)*dy)/sqrtf(q);
   // плавний мінімум — округлі кути зерна
   f hh=clampf(.5f+.5f*(e-d)/k,0,1);e=e+(d-e)*hh-k*hh*(1-hh);}}
 *ed=e<0?0:e;*f1=sqrtf(bd);}
static inline f dome(f t){t=clampf(t,0,1);f a=1-t;return .45f*sqrtf(1-a*a)+.55f*(1-a*a);}
void noise(f*out,int w,int h,f px,f sx,f sy,f ang,int oct,f gain,uint32_t seed){f c=cosf(ang),s=sinf(ang);
#pragma omp parallel for schedule(static)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){f x=i*px,y=j*px;f a=(c*x+s*y)/sx,b=(-s*x+c*y)/sy;out[(long)j*w+i]=fb(a+31.7f,b+17.1f,oct,gain,seed);}}
/* зерно: size — розмір комірки (css px), rad — радіус скруглення (частка), warp — викривлення, fade — наскільки борозни нерівні,
   vary — різна висота зерен; out: висота 0..1, val: борозна 0..1 */
void grain(f*out,f*val,int w,int h,f px,f size,f rad,f jit,f warp,f fade,f vary,f stx,f ang,f round,uint32_t seed){f ca=cosf(ang),sa=sinf(ang);
#pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){f x=i*px,y=j*px;
  f wx=fb(x/(size*2.6f),y/(size*2.6f),3,.55f,seed+101),wy=fb(x/(size*2.6f)+9.1f,y/(size*2.6f)-4.3f,3,.55f,seed+202);
  f lx=pn(x/(size*14),y/(size*14),seed+7)*size*2.2f,ly=pn(x/(size*14)+5,y/(size*14)+3,seed+8)*size*2.2f;
  f X=x+wx*warp*size+lx,Y=y+wy*warp*size+ly;f a=(ca*X+sa*Y)/(size*stx),b=(-sa*X+ca*Y)/size;
  f e,f1;uint32_t id;vor(a,b,jit,seed,round,&e,&id,&f1);f d=dome(e/rad);
  f m=1-fade*ss(-.15f,.55f,fb(x/(size*3.4f)+3,y/(size*3.4f)+8,2,.5f,seed+55));
  f hh=1-m*(1-d)+vary*(R(id*2654435761u)-.5f)*d;out[(long)j*w+i]=hh;val[(long)j*w+i]=m*(1-ss(0,rad*.9f,e));}}
/* пори: рідкісні дрібні ямки */
void pores(f*out,int w,int h,f px,f size,f r,f prob,uint32_t seed){
#pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){f x=i*px/size,y=j*px/size;int xi=(int)floorf(x),yi=(int)floorf(y);f o=0;
  for(int q=-1;q<=1;q++)for(int p=-1;p<=1;p++){uint32_t k=H(xi+p,yi+q,seed);if(R(k)>prob)continue;f dx=xi+p+.15f+.7f*R(H(xi+p,yi+q,seed+1))-x,dy=yi+q+.15f+.7f*R(H(xi+p,yi+q,seed+2))-y;f rr=r/size*(.6f+.8f*R(H(xi+p,yi+q,seed+3)));f d2=(dx*dx+dy*dy*1.6f)/(rr*rr);if(d2<6)o=fmaxf(o,expf(-d2));}
  out[(long)j*w+i]=o;}}
/* подряпини: тонкі світлі лінії, n штук */
void scratches(f*out,int w,int h,f px,int n,f lmin,f lmax,f wd,uint32_t seed){for(long i=0;i<(long)w*h;i++)out[i]=0;f W=w*px,Hh=h*px;
 for(int k=0;k<n;k++){f x=R(H(k,1,seed))*W,y=R(H(k,2,seed))*Hh,a=(R(H(k,3,seed))-.5f)*2.4f+(R(H(k,9,seed))>.5f?0:3.14159f),L=lmin+(lmax-lmin)*powf(R(H(k,4,seed)),2.2f),cu=(R(H(k,5,seed))-.5f)*.02f,am=.25f+.75f*powf(R(H(k,6,seed)),1.6f),ww=wd*(.5f+R(H(k,7,seed)));
  int st=(int)(L/(px*.5f));for(int s=0;s<st;s++){f t=(f)s/st;a+=cu*px*.5f*(1+.6f*sinf(t*9+k));x+=cosf(a)*px*.5f;y+=sinf(a)*px*.5f;f env=sinf(3.14159f*t);env*=.55f+.45f*pn(t*L*.6f,k*3.7f,seed);if(env<=0)continue;int r=(int)ceilf(ww*2.2f/px);int cx=(int)(x/px),cy=(int)(y/px);
   for(int q=-r;q<=r;q++)for(int p=-r;p<=r;p++){int X=cx+p,Y=cy+q;if(X<0||Y<0||X>=w||Y>=h)continue;f dx=X*px-x,dy=Y*px-y;f v=am*env*expf(-(dx*dx+dy*dy)/(ww*ww));f*o=&out[(long)Y*w+X];if(v>*o)*o=v;}}}}
/* отвори: n×3 (x,y,кут) — ромбик від шила, один на два сусідні стібки */
void holes(f*hole,int w,int h,f px,const f*o,int n,f la,f lb){for(int k=0;k<n;k++){f cx=o[k*3],cy=o[k*3+1],c=cosf(o[k*3+2]),s=sinf(o[k*3+2]);f m=la*2.4f;int x0=(int)((cx-m)/px),x1=(int)((cx+m)/px)+1,y0=(int)((cy-m)/px),y1=(int)((cy+m)/px)+1;
 for(int j=y0;j<=y1;j++)for(int i=x0;i<=x1;i++){if(i<0||j<0||i>=w||j>=h)continue;f dx=i*px-cx,dy=j*px-cy,u=(c*dx+s*dy)/la,v=(-s*dx+c*dy)/lb;f d=powf(fabsf(u),1.5f)+powf(fabsf(v),1.5f);if(d<5){long q=(long)j*w+i;hole[q]=fmaxf(hole[q],expf(-d*d));}}}}
/* стібки: n×5 (x,y,кут,півдовжина,радіус). hgt — висота нитки, mat — маска, ply — затінення витків (0..1) */
void stitches(f*hgt,f*mat,f*ply,int w,int h,f px,const f*st,int n,f lift,f twist){
 for(int k=0;k<n;k++){f cx=st[k*5],cy=st[k*5+1],a=st[k*5+2],L=st[k*5+3],r=st[k*5+4],c=cosf(a),s=sinf(a);f m=L+r*2.2f;
  int x0=(int)((cx-m)/px),x1=(int)((cx+m)/px)+1,y0=(int)((cy-m)/px),y1=(int)((cy+m)/px)+1;
  for(int j=y0;j<=y1;j++)for(int i=x0;i<=x1;i++){if(i<0||j<0||i>=w||j>=h)continue;f dx=i*px-cx,dy=j*px-cy;f u=c*dx+s*dy,v=-s*dx+c*dy;long q=(long)j*w+i;
   f t=fabsf(u)/L;if(t>=1)continue;f cap=1-powf(t,6);f rr=r*(.62f+.38f*sqrtf(cap));f vv=v/rr;if(fabsf(vv)>=1)continue;
   f cs=sqrtf(1-vv*vv),ar=powf(1-powf(t,2.6f),.55f);              // дуга: виринає з отвору й пірнає в наступний
   f ph=(u+v*1.25f+.35f*vv*fabsf(vv)*r)/(r*1.55f)*3.14159f;f gr=fabsf(sinf(ph));f pl=powf(gr,.7f);  // звивини нитки
   f z=lift*ar+r*cs*(1-twist*(1-pl));z=z*(.12f+.88f*ar);
   f ed=ss(0,.18f,1-fabsf(vv))*ss(0,.07f,1-t);
   if(ed>.02f){hgt[q]=z;mat[q]=fmaxf(mat[q],ed);ply[q]=(.42f+.58f*powf(cs,.8f))*(1-.38f*(1-pl))*(.45f+.55f*ss(0,.55f,ar));}}}}
/* світло: висота z (css px) → колір. alb — лінійний колір (3 канали), rough — шорсткість, spm — множник відблиску */
void shade(f*rgb,const f*z,const f*alb,const f*rough,const f*spm,const f*ao,int w,int h,f px,const f*P){
 f lx=P[0],ly=P[1],lz=P[2],kd=P[3],amb=P[4],fall=P[5],fil=P[6],ks=P[7],soft=P[8],shd=P[9],nsc=P[10];
#pragma omp parallel for schedule(dynamic,8)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){long q=(long)j*w+i;int il=i?i-1:0,ir=i<w-1?i+1:i,ju=j?j-1:0,jd=j<h-1?j+1:j;
  f gx=(z[(long)j*w+ir]-z[(long)j*w+il])/((ir-il)*px)*nsc,gy=(z[(long)jd*w+i]-z[(long)ju*w+i])/((jd-ju)*px)*nsc;f inv=1/sqrtf(gx*gx+gy*gy+1),nx=-gx*inv,ny=-gy*inv,nz=inv;
  f X=i*px,Y=j*px;f dx=lx-X,dy=ly-Y,dz=lz;f dl=sqrtf(dx*dx+dy*dy+dz*dz);f at=powf(lz/dl,fall);f Lx=dx/dl,Ly=dy/dl,Lz=dz/dl;
  // м'яка тінь: крок уздовж напрямку на світло
  f sh=0,hl=sqrtf(Lx*Lx+Ly*Ly)+1e-5f,sl=Lz/hl,ux=Lx/hl,uy=Ly/hl;if(shd>0){f z0=z[q]+.02f;for(int s=1;s<=22;s++){f t=s*s*.0135f+.05f*s;int a=(int)((X+ux*t)/px+.5f),b=(int)((Y+uy*t)/px+.5f);if(a<0||b<0||a>=w||b>=h)break;f dh=(z[(long)b*w+a]-z0)-sl*t;f v=dh/(t*.35f+.06f);if(v>sh)sh=v;}sh=clampf(sh,0,1)*shd;}
  f nl=nx*Lx+ny*Ly+nz*Lz;f wr=.18f;f dif=clampf((nl+wr)/(1+wr),0,1);
  // відблиск GGX від софтбокса (9 напрямків)
  f al=rough[q]*rough[q],a2=al*al,sp=0;for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){f sx=Lx+a*soft,sy=Ly+b*soft*.7f,sz=Lz;f hx=sx,hy=sy,hz=sz+sqrtf(sx*sx+sy*sy+sz*sz);f hn=1/sqrtf(hx*hx+hy*hy+hz*hz);f nh=clampf((nx*hx+ny*hy+nz*hz)*hn,0,1);f vh=clampf(hz*hn,0,1);f dd=nh*nh*(a2-1)+1;f D=a2/(3.14159f*dd*dd);f F=.045f+.955f*powf(1-vh,5);sp+=D*F;}
  sp=sp/9*.25f*ks*spm[q]*clampf(nl*3,0,1)*at;
  f up=.5f-.5f*ny*.9f;f am=amb*(.72f+.56f*up)*ao[q];f fl=fil*clampf(.5f*nx+.35f*ny+.78f*nz,0,1)*ao[q];
  f D=kd*dif*at*(1-sh);f sA=ao[q]*(1-sh);
  // ледь тепле основне світло, ледь прохолодне заповнення
  rgb[q*3]=alb[q*3]*(D*1.03f+am*.98f+fl*.95f)+sp*sA*1.0f;rgb[q*3+1]=alb[q*3+1]*(D*1.0f+am*1.0f+fl*1.0f)+sp*sA*.965f;rgb[q*3+2]=alb[q*3+2]*(D*.95f+am*1.04f+fl*1.08f)+sp*sA*.90f;}}
