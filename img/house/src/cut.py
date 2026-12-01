import cv2,numpy as np
from PIL import Image, ImageDraw
im=Image.open('/tmp/bg/base.png').convert('RGB');a=np.asarray(im);H,W=a.shape[:2]
hsv=np.asarray(im.convert('HSV')).astype(float);Hh,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
yy,xx=np.mgrid[0:H,0:W]
def fill(m):
    m=m.astype('uint8');cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);o=np.zeros_like(m);cv2.drawContours(o,cs,-1,1,-1);return o>0
lab=np.zeros((H,W),np.int32)
names=['','outside','bone','view','frames','walls','roof','floor'];names_idx_frames=4
b=cv2.bilateralFilter(cv2.cvtColor(a,cv2.COLOR_RGB2BGR),9,40,9);sm=Image.fromarray(cv2.cvtColor(b,cv2.COLOR_BGR2RGB))
mk=sm.copy()
for s in [(5,5),(760,5),(5,1018),(760,1018),(5,500),(760,500)]: ImageDraw.floodfill(mk,s,(255,0,255),thresh=14)
out=np.all(np.asarray(mk)==[255,0,255],axis=-1)
house=fill(cv2.morphologyEx((~out).astype('uint8'),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)))
out=~house
out&=~((xx>=11)&(xx<=754)&(yy>=372)&(yy<=1013))
mk=sm.copy()
for s in [(380,250),(380,700),(560,450),(200,700),(600,700),(40,420),(25,500),(140,700),(140,560),(700,420),(700,600),(700,800),(725,900),(660,760),(60,520),(60,480),(30,580),(110,550)]:
    if tuple(mk.getpixel(s))!=(255,0,255): ImageDraw.floodfill(mk,s,(255,0,255),thresh=22)
walls=np.all(np.asarray(mk)==[255,0,255],axis=-1)&(xx>=21)&(xx<=742)
mk=im.copy();ImageDraw.floodfill(mk,(380,130),(255,0,255),thresh=40);bone=fill(np.all(np.asarray(mk)==[255,0,255],axis=-1))
orange=(Hh>=5)&(Hh<=30)&(S>=45)&(V>=60)
cb=(yy>360)&((abs(xx-22)<9)|(abs(xx-112)<9)|(abs(xx-650)<9)|(abs(xx-742)<9))
roof=(yy<440)&orange&~bone&~(cb&(S<105))
xl=116-(yy-820)*.633;xr=647+(yy-800)*.55
floor=orange&(V>=172)&(yy>=796)&(((xx>xl-2)&(xx<xr+2))|(yy>=962))
win=((xx-265)**2+(yy-546)**2);view_w=win<=86**2
ring=(win>80**2)&(win<=110**2)
doorz=((((xx>=27)|(yy>=880))&(xx<150)&(yy>=545)&(yy<968))|(((xx-80)**2+(yy-640)**2)<=92**2))
backb=(yy>=754)&(yy<800)&(xx>110)&(xx<660);rightb=(xx>=636)&(yy>=760)&(yy<968)&(xx<752)
cband=(yy>=355)&(yy<=968)&((xx<=26)|(xx>=738)|((abs(xx-112)<=6)&(yy<=800))|((abs(xx-650)<=6)&(yy<=792)))
cline=cband&((V<200)|(S>55))
corners=cband&(cv2.dilate(cline.astype('uint8'),np.ones((3,3),np.uint8))>0)
frames=(orange&~roof&~floor&(yy>440)&(ring|doorz|backb|rightb)&~walls)|(corners&~floor&~roof)
walls&=~corners
bluish=(S<60)&(V>150)&~orange
dinner=((((xx-79)**2+(yy-628)**2)<=46**2)|((xx>=34)&(xx<=124)&(yy>=628)&(yy<=955)))
view_d=dinner&~orange&~walls
for i,m in enumerate([out,bone,view_w|view_d,frames,walls,roof,floor],1): lab[m&(lab==0)]=i
dists=[cv2.distanceTransform((lab!=i).astype('uint8'),cv2.DIST_L2,3) for i in range(1,8)]
near=np.argmin(np.stack(dists),0)+1;lab=np.where(lab==0,near,lab)
fz=((lab==names_idx_frames)&rightb).astype('uint8')
fc=cv2.morphologyEx(fz,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))>0
lab[fc&rightb&(lab==5)]=names_idx_frames
glass=(V>150)&(S<75)
wz=win<=95**2
cross=wz&((abs(xx-265)<=7)|(abs(yy-546)<=7))
lab[wz&((~glass)|cross)]=names_idx_frames
dz=dinner|(((xx-79)**2+(yy-628)**2)<=52**2)
lab[(lab==3)&~glass]=names_idx_frames
np.save('parts.npy',lab)

for i in range(1,8):
    Image.fromarray(np.dstack([a,(lab==i).astype('uint8')*255])).save(f'sp_{names[i]}.png')
col=np.array([[0,0,0],[230,230,230],[240,210,80],[150,200,240],[80,140,220],[120,200,160],[210,80,70],[170,140,230]],np.uint8)
Image.fromarray(col[lab]).resize((383,512)).save('pm.png')
