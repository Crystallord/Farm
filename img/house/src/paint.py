import cv2,numpy as np,colorsys
from PIL import Image
SRC='/home/claude/farm/img/house/src/'
def hsl(h,s,l):r,g,b=colorsys.hls_to_rgb(h/360,l,s);return np.array([r,g,b])*255
HUE={'v10':30,'v11':30,'v3':345,'v8':2,'v7':28,'v6':50,'v9':24,'v4':210,'v5':265,'v2':150}
TONE={'walls':(.62,.88),'floor':(.55,.78),'roof':(.55,.6),'frames':(.5,.62)}
OVR={'v10':{'walls':(.04,.28),'floor':(.04,.22),'roof':(.04,.17),'frames':(.04,.14)},'v11':{'walls':(.05,.97),'floor':(.05,.93),'roof':(.04,.92),'frames':(.04,.95)},'v7':{'walls':(.85,.84),'floor':(.75,.7),'roof':(.75,.56),'frames':(.7,.58)},'v8':{'walls':(.7,.86),'floor':(.6,.72),'roof':(.65,.52),'frames':(.6,.54)},
 'v9':{'walls':(.3,.8),'floor':(.35,.52),'roof':(.4,.36),'frames':(.38,.4)}}
def paint(part,v):
    im=np.asarray(Image.open(SRC+f'sp_{part}.png').convert('RGBA')).astype(float)
    if v=='v1' and part not in ('walls','floor'): return im
    al=im[...,3];rgb=im[...,:3].astype('uint8')
    lab=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(float);L=lab[...,0]
    m=al>128;Lref=np.percentile(L[m],70)
    if part in ('walls','floor'):  # flatten the painted texture: smooth shading, keep the lines
        mf=m.astype(np.float32);Ls=cv2.GaussianBlur(np.where(m,L,0).astype(np.float32),(0,0),30)/(cv2.GaussianBlur(mf,(0,0),30)+1e-6)
        Lm=cv2.GaussianBlur(np.where(m,L,0).astype(np.float32),(0,0),4)/(cv2.GaussianBlur(mf,(0,0),4)+1e-6)
        line=L<Lm-12
        L=np.where(line,Ls-(Lm-L).clip(0,60),Ls)
    if v=='v1':
        A=cv2.GaussianBlur(lab[...,1].astype(np.float32),(0,0),8);B=cv2.GaussianBlur(lab[...,2].astype(np.float32),(0,0),8)
        out=np.dstack([np.clip(L,0,255),A,B]);rgb2=cv2.cvtColor(out.astype('uint8'),cv2.COLOR_LAB2RGB);return np.dstack([rgb2,al])
    s,l=OVR.get(v,{}).get(part,TONE[part]);c=hsl(HUE[v],s,l)
    t=cv2.cvtColor(np.uint8([[c]]),cv2.COLOR_RGB2LAB)[0,0].astype(float)
    out=np.zeros_like(lab)
    if v=='v10': out[...,0]=np.clip(t[0]+(Lref-L)*.75,0,255)  # black: lines and shade go lighter, so they stay visible
    elif v=='v11': out[...,0]=np.clip(t[0]-(Lref-L)*1.1,0,255)
    else: out[...,0]=np.clip(L*(t[0]/Lref),0,255)
    dark=np.clip((Lref-L-15)/50,0,1)  # lines & shadows: a bit less chroma
    out[...,1]=t[1]+(128-t[1])*dark*.35;out[...,2]=t[2]+(128-t[2])*dark*.35
    rgb2=cv2.cvtColor(np.clip(out,0,255).astype('uint8'),cv2.COLOR_LAB2RGB)
    return np.dstack([rgb2,al])
def house(cfg):
    c=Image.new('RGBA',(765,1024))
    for part in ['outside','walls','roof','floor','frames','view','bone']:
        if part in cfg: arr=paint(part,cfg[part]);c.alpha_composite(Image.fromarray(arr.astype('uint8'),'RGBA'))
        else: c.alpha_composite(Image.open(SRC+f'sp_{part}.png').convert('RGBA'))
    return c
if __name__=='__main__':
    combos=[dict(walls=v,roof=v,floor=v,frames=v) for v in ['v1','v3','v8','v7','v6','v9','v4','v5','v2']]
    combos+=[dict(walls='v1',roof='v8',floor='v1',frames='v1'),dict(walls='v2',roof='v3',floor='v1',frames='v3'),dict(walls='v4',roof='v4',floor='v1',frames='v4'),dict(walls='v5',roof='v3',floor='v1',frames='v5'),dict(walls='v1',roof='v9',floor='v9',frames='v9'),dict(walls='v6',roof='v4',floor='v1',frames='v8')]
    P=Image.new('RGB',(5*236+10,3*312+10),'white')
    for i,c in enumerate(combos):
        P.paste(house(c).convert('RGB').resize((230,308)),(5+(i%5)*236,5+(i//5)*312))
    P.save('/home/claude/rozmalovka_sprites.png')
