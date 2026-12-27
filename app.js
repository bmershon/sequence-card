{
const $=i=>document.getElementById(i);
const say=t=>$('msg').textContent=t, stat=t=>$('status').textContent=t;
const cards=[]; let cur=0, seq=0, timer=0;
const KEY='sequence-card', IDS=['w','h','paper','sc','m','mt','n','fx','fy','bx','by'];
const num=(id,lo,hi,d)=>{const v=parseFloat($(id).value);return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
/* On a phone or tablet the share sheet is the way to AirPrint. It needs HTTPS. */
const canShare=(()=>{try{return matchMedia('(pointer:coarse)').matches&&!!navigator.canShare?.({files:[new File(['x'],'a.pdf',{type:'application/pdf'})]})}catch(e){return false}})();
const touch=matchMedia('(pointer:coarse)').matches;
const PAPER={letter:[612,792],a4:[595.28,841.89]}, inch=v=>String(+(v/72).toFixed(2));
const mode=()=>document.querySelector('[name=stock]:checked').value;
/* A folded sheet is flap | front | back. The two folds set the width, so the flap must be narrower than the card. */
function foldOf(m,W,P){const [a,b]=m==='f85'?[P[1],P[0]]:[P[0],P[1]];return {pg:[a,b],H:b,x:a-2*W,min:(a+4.5)/3,max:a/2}}
function opts(){
  const m=mode(),sheet=m==='sheet',W=sheet?288:num('w',2.5,8,4)*72,P=PAPER[$('paper').value]||PAPER.letter,fold=m[0]==='f'?foldOf(m,W,P):null;
  const err=fold&&(W<fold.min||W>fold.max+.01)?`This fold works for cards ${(Math.ceil(fold.min/.72)/100).toFixed(2)} to ${(Math.floor(fold.max/.72)/100).toFixed(2)} inches wide. Change the width or the stock.`:'';
  return {mode:m,sheet,W,P,fold,err,end:$('fEnd').checked,H:fold?fold.H:sheet?432:num('h',4,14,6)*72,m:Math.min(num('m',0,1,.4)*72,W/2-54),mt:num('mt',0,1,.2)*72,n:Math.round(num('n',1,50,1)),sc:num('sc',80,125,100)/100,
  shift:[[num('fx',-1,1,0)*72,num('fy',-1,1,0)*72],[num('bx',-1,1,0)*72,num('by',-1,1,0)*72]]};
}

/* Read one page: raster, text anchors, connected ink shapes, then the crop around the figures. */
async function analyze(doc,no){
  const page=await doc.getPage(no), base=page.getViewport({scale:1});
  const vp=page.getViewport({scale:1584/Math.max(base.width,base.height)});
  const cv=document.createElement('canvas');cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
  const cx=cv.getContext('2d',{willReadFrequently:true});
  await page.render({canvasContext:cx,viewport:vp,background:'#fff'}).promise;
  const w=cv.width,h=cv.height,d=cx.getImageData(0,0,w,h).data,ink=new Uint8Array(w*h);
  for(let i=0;i<ink.length;i++)ink[i]=Math.min(d[i*4],d[i*4+1],d[i*4+2])<200?1:0;
  const boxes=[],blue=[],stack=[],seen=ink.slice();
  for(let s=0;s<seen.length;s++)if(seen[s]){
    let x0=w,y0=h,x1=0,y1=0,c=0,bl=0;stack.push(s);seen[s]=0;
    while(stack.length){const p=stack.pop(),x=p%w,y=(p-x)/w;c++;if(d[p*4+2]-Math.max(d[p*4],d[p*4+1])>50)bl++;
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let b=Math.max(0,y-1);b<=Math.min(h-1,y+1);b++)for(let a=Math.max(0,x-1);a<=Math.min(w-1,x+1);a++){const q=b*w+a;if(seen[q]){seen[q]=0;stack.push(q)}}}
    const bx=[x0,y0,x1,y1];if(bl>c*.6&&y1-y0<30&&x1-x0<60)blue.push(bx);if(c>2)boxes.push(bx);
  }
  const items=(await page.getTextContent()).items.filter(t=>t.str&&t.str.trim()).map(t=>{
    const [a,b]=vp.convertToViewportPoint(t.transform[4],t.transform[5]),r=Math.hypot(t.transform[0],t.transform[1])||1;
    const [c,e]=vp.convertToViewportPoint(t.transform[4]+t.transform[0]/r*t.width,t.transform[5]+t.transform[1]/r*t.width);
    const u=Math.abs(t.height||8)*vp.scale;
    return {s:t.str.trim(),x:(a+c)/2,y:(b+e)/2-u*.3,w:Math.hypot(c-a,e-b),top:Math.min(b,e)-u}});
  const find=re=>items.filter(t=>re.test(t.s));
  const around=t=>boxes.filter(b=>b[0]<=t.x&&b[2]>=t.x&&b[1]<=t.y&&b[3]>=t.y&&b[2]-b[0]>t.w).sort((p,q)=>(p[2]-p[0])*(p[3]-p[1])-(q[2]-q[0])*(q[3]-q[1]))[0];
  const form=(items.map(t=>t.s).join(' ').match(/\bForm\s+([A-Z])\b/)||[])[1]||'';
  const inside=(b,o)=>b[0]>=o[0]-2&&b[1]>=o[1]-2&&b[2]<=o[2]+2&&b[3]<=o[3]+2;
  /* A ruled box full of small marks is a table or a header, whatever it says. Works on scans too. */
  const near=(x,y)=>{for(let q=-2;q<=2;q++)for(let p=-2;p<=2;p++)if(ink[(y+q)*w+x+p])return 1;return 0};
  const ruled=([x0,y0,x1,y1])=>{const W=x1-x0,H=y1-y0;if(W<60||H<24||W*H>.4*w*h||x0<3||y0<3||x1>w-4||y1>h-4)return false;
    let t=0,l=0,n=0;for(let i=0;i<=40;i++){const x=Math.round(x0+W*i/40),y=Math.round(y0+H*i/40);t+=near(x,y0)&near(x,y1);l+=near(x0,y)&near(x1,y);n++}return t>n*.9&&l>n*.9};
  const small=boxes.filter(b=>b[3]-b[1]<24&&b[2]-b[0]<40);
  const tables=boxes.filter(b=>ruled(b)&&small.filter(q=>inside(q,b)).length>=8);
  /* catalogue numbers printed with no frame round them */
  const loose=items.filter(t=>/^\d+(\.\d+){2,3}\b/.test(t.s)&&!tables.some(b=>t.x>b[0]&&t.x<b[2]&&t.y>b[1]&&t.y<b[3]));
  /* only the words themselves are blanked here, never the area between them, so no figure can be lost */
  const words=[];
  if(loose.length>2)for(const t of items){
    const row=loose.some(q=>q===t||Math.abs(q.y-t.y)<9&&/^\d{1,3}$/.test(t.s)&&t.x>q.x&&t.x-q.x<q.w/2+90);
    if(row||/^(Aresti|Cat\. ?No|Total K|\(max K)/.test(t.s))words.push([t.x-t.w/2-3,t.top-1,t.x+t.w/2+3,t.y+t.w/t.s.length+2]);}
  /* OpenAero's blue check line and sequence code: rows of many small blue marks */
  const code=[];
  for(const q of blue.sort((a,b)=>a[1]+a[3]-b[1]-b[3])){const m=(q[1]+q[3])/2,l=code.at(-1);if(l&&m-l.m<9){l.b.push(q);l.m=m}else code.push({m,b:[q]})}
  const isBlue=i=>d[i*4+2]-Math.max(d[i*4],d[i*4+1])>25;
  const codeBoxes=code.filter(l=>l.b.length>=15).flatMap(l=>{
    const z=l.b.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[w,h,0,0]);
    for(let y=z[1];y<=z[3];y++)for(let x=z[0];x<=z[2];x++)if(ink[y*w+x]&&!isBlue(y*w+x))return l.b; /* a figure crosses it: blank letter by letter */
    return [z]});
  let arrow=null,wind='';
  const wt=find(/\b(wind|vent)\b/i)[0];if(wt)arrow=around(wt)||null;
  const cut=[...tables,...words,...codeBoxes,...[...find(/^Aresti/),...find(/^A\/C$/),...find(/^Pilot$/)].map(around).filter(b=>b&&(b[2]-b[0])*(b[3]-b[1])<.4*w*h)];
  for(const t of items)if(t.s.length>25&&t.w>120)cut.push([t.x-t.w/2-3,t.top-3,t.x+t.w/2+3,t.y+14]);
  if(arrow)cut.push(arrow);
  const hb=Math.max(0,...tables.filter(b=>b[1]<h*.12&&b[2]-b[0]>w*.3&&b[3]<h*.3).map(b=>b[3]),...find(/^Pilot ID/).map(around).filter(Boolean).map(b=>b[3]));
  const foot=codeBoxes.length?h:Math.min(h,...find(/^Check:|Sequence is /).map(t=>t.top-3));
  let keep=boxes.filter(b=>!cut.some(o=>inside(b,o))&&b[3]>hb+2&&b[1]<foot&&!(b[2]-b[0]>w*.9&&b[3]-b[1]>h*.9));
  const none=!keep.length;if(none)keep=boxes; /* a page that is all table is left whole */
  if(arrow){ /* the pointed end is the short one */
    const tall=x=>{let a=-1,b=-1;for(let y=arrow[1];y<=arrow[3];y++)if(ink[y*w+Math.round(x)]){if(a<0)a=y;b=y}return b-a};
    const aw=arrow[2]-arrow[0];wind=tall(arrow[0]+aw*.03)<tall(arrow[2]-aw*.03)?'left':'right'}
  const u=keep.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[w,h,0,0]);
  const frac=(b,p)=>[Math.max(0,b[0]-p)/w,Math.max(0,b[1]-p)/h,Math.min(w,b[2]+1+p)/w,Math.min(h,b[3]+1+p)/h];
  const auto=keep.length?frac(u,4):[0,0,1,1];
  return {no,cv,form,wind,vp:base,rot:((page.rotate%360)+360)%360,auto,crop:auto.slice(),arrow:arrow&&frac(arrow,2),hide:(none?[]:[...tables,...words,...codeBoxes,...(arrow?[arrow]:[])]).map(b=>frac(b,codeBoxes.includes(b)?1:3)),user:[],gridForm:tables.some(b=>(b[2]-b[0])*(b[3]-b[1])>.25*w*h)};
}
/* The part of the original file name worth keeping: "OpenAero - Advanced Known KXYZ - Pilot (1).pdf" gives "Advanced Known KXYZ" */
function shortName(file){
  const s=file.replace(/\.pdf$/i,'').replace(/_/g,' ').replace(/\s*(\(\d+\)|\bcopy( \d+)?)\s*$/i,'').replace(/\s+/g,' ').trim();
  let p=s.split(/ - /).map(t=>t.trim()).filter(Boolean);
  if(/^OpenAero$/i.test(p[0]||'')){p=p.slice(1);if(p.length>1)p.pop()} /* OpenAero puts the pilot last */
  return p.join(' ').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,80).trim()||'Sequence';
}
async function addPdf(bytes,file,sample){
  const id=bytes.reduce((a,b)=>(a*31+b)|0,bytes.length);
  const doc=await pdfjsLib.getDocument({data:bytes.slice(),isEvalSupported:false,standardFontDataUrl:'vendor/pdfjs/standard_fonts/'}).promise;
  let lib;try{lib=await PDFLib.PDFDocument.load(bytes)}catch(e){throw Error('This PDF is locked or damaged. Export it again without a password.')}
  const pages=[];for(let i=1;i<=doc.numPages&&i<=20;i++){say(`Reading page ${i} of ${doc.numPages}…`);pages.push(await analyze(doc,i))}
  if(doc.numPages>20)stat('Only the first 20 pages were read.');
  const name=file.replace(/\.pdf$/i,'');
  const f=t=>pages.findIndex(t),B=f(p=>p.form==='B'),C=f(p=>p.form==='C'),wl=f(p=>p.wind==='left'),wr=f(p=>p.wind==='right');
  let front=B,back=C;
  if(front<0&&back<0){front=wl;back=wr}
  if(front<0){front=back;back=-1}
  if(front>=0&&back<0&&pages.length===2&&pages.every(p=>p.form!=='A'))back=1-front;
  if(front<0){const plain=pages.map((p,i)=>i).filter(i=>pages[i].form!=='A'&&!pages[i].gridForm),l=plain.length?plain:[0];front=l[0];back=l[1]??-1}
  /* the starting example gives way, and the same PDF again replaces its card */
  const old=cards.findIndex(c=>c.sample||c.id===id),at=old<0?cards.length:old;
  cards.splice(at,1,{id,sample,file:shortName(file),name:name.slice(0,120),lib,pages,side:[front,back],align:true,turn:false});cur=at;
}

/* Card layout in points, origin bottom left. Both sides share one scale when aligned. */
function layout(card,o){
  const t=card.turn,CW=t?o.H:o.W,CH=t?o.W:o.H,mx=t?o.mt:o.m,my=t?o.m:o.mt; /* turned: laid out sideways, then rotated */
  const s=card.side.map(i=>i>=0?card.pages[i]:null), strip=(card.name?13:0)+(s.some(p=>p?.arrow||p?.form)?25:0);
  const aw=CW-2*mx, ah=CH-2*my-strip;
  let c=s.map(p=>p&&p.crop.slice());
  if(card.align&&c[0]&&c[1]){const a=Math.min(c[0][1],c[1][1]),b=Math.max(c[0][3],c[1][3]);c.forEach(q=>{q[1]=a;q[3]=b})}
  let k=s.map((p,i)=>p?Math.min(aw/((c[i][2]-c[i][0])*p.vp.width),ah/((c[i][3]-c[i][1])*p.vp.height)):9);
  if(card.align)k=[Math.min(...k),Math.min(...k)];
  return s.map((p,i)=>p&&{p,crop:c[i],k:k[i],ah,CW,CH,mx,my});
}
const L=PDFLib;
function userBox(p,c){
  const q=[[c[0],c[1]],[c[2],c[3]]].map(([x,y])=>p.vp.convertToPdfPoint(x*p.vp.width,y*p.vp.height));
  return {left:Math.min(q[0][0],q[1][0]),right:Math.max(q[0][0],q[1][0]),bottom:Math.min(q[0][1],q[1][1]),top:Math.max(q[0][1],q[1][1])};
}
function place(pg,emb,p,x,y,k){ /* honours the source page's own rotation */
  const w=emb.width*k,h=emb.height*k,r=p.rot,a={0:[x,y],90:[x,y+w],180:[x+w,y+h],270:[x+h,y]}[r]||[x,y];
  pg.drawPage(emb,{x:a[0],y:a[1],xScale:k,yScale:k,rotate:L.degrees(-r)});
}
async function build(list,o,which){
  const W=o.W;
  const out=await L.PDFDocument.create(),bold=await out.embedFont(L.StandardFonts.HelveticaBold),reg=await out.embedFont(L.StandardFonts.Helvetica);
  const clean=t=>[...t].filter(ch=>{try{bold.encodeText(ch);return true}catch(e){return false}}).join('');
  const draw=[];
  for(const card of list){
    if(card.test){draw.push([0,1].map(s=>pg=>testFace(pg,s,o,bold,reg)));continue}
    const lay=layout(card,o),faces=[];
    for(let s=0;s<2;s++){const l=lay[s];if(!l){faces.push(null);continue}
      const src=card.lib.getPage(l.p.no-1),bx=[userBox(l.p,l.crop)];if(l.p.arrow)bx.push(userBox(l.p,l.p.arrow));
      const e=await out.embedPages(bx.map(()=>src),bx);
      faces.push(pg=>{
        const {CW,CH,mx,my,crop:c}=l,vw=l.p.vp.width*l.k,vh=l.p.vp.height*l.k,w=(c[2]-c[0])*vw,h=(c[3]-c[1])*vh,X=(CW-w)/2,Y=my+(l.ah-h)/2;
        pg.pushOperators(L.pushGraphicsState());
        if(card.turn)pg.pushOperators(L.concatTransformationMatrix(0,1,-1,0,W,0));
        place(pg,e[0],l.p,X,Y,l.k);
        for(const b of [...l.p.hide,...l.p.user]){const x0=Math.max(b[0],c[0]),x1=Math.min(b[2],c[2]),y0=Math.max(b[1],c[1]),y1=Math.min(b[3],c[3]);
          if(x1>x0&&y1>y0)pg.drawRectangle({x:X+(x0-c[0])*vw,y:Y+h-(y1-c[1])*vh,width:(x1-x0)*vw,height:(y1-y0)*vh,color:L.rgb(1,1,1)})}
        let top=CH-my,t=clean(card.name||'');const right=l.p.wind!=='right',room=CW-2*mx;
        if(t){let z=10;while(z>6.5&&bold.widthOfTextAtSize(t,z)>room)z-=.25;
          if(bold.widthOfTextAtSize(t,z)>room){while(bold.widthOfTextAtSize(t+'...',z)>room)t=t.slice(0,-1);t+='...'}
          pg.drawText(t,{x:mx,y:top-9,size:z,font:bold});top-=13}
        if(l.p.arrow){const a=l.p.arrow,w0=(a[2]-a[0])*l.p.vp.width,h0=(a[3]-a[1])*l.p.vp.height,k=Math.min(21/h0,90/w0);
          place(pg,e[1],l.p,right?CW-mx-w0*k:mx,top-h0*k,k)}
        if(l.p.form){const f='Form '+l.p.form;pg.drawText(f,{x:right?mx:CW-mx-reg.widthOfTextAtSize(f,9),y:top-14,size:9,font:reg})}
        pg.pushOperators(L.popGraphicsState());
      })}
    draw.push(faces);
  }
  /* printer size correction, about the middle of the sheet */
  const fix=pg=>{const {width:w,height:h}=pg.getSize(),k=o.sc;if(k!==1)pg.pushOperators(L.concatTransformationMatrix(k,0,0,k,w*(1-k)/2,h*(1-k)/2))};
  if(o.fold){const F=o.fold,x=F.x,[dx,dy]=o.shift[0];
    for(const f of draw.flatMap(f=>Array(o.n).fill(f))){const pg=out.addPage(F.pg);fix(pg);
      f.forEach((fn,s)=>{if(!fn)return;const M=s&&o.end?[-1,0,0,-1,x+2*W,o.H]:[1,0,0,1,x+s*W,0];
        pg.pushOperators(L.pushGraphicsState(),L.concatTransformationMatrix(M[0],M[1],M[2],M[3],M[4]+dx,M[5]+dy));fn(pg);pg.pushOperators(L.popGraphicsState())});
      for(const q of [x,x+W])if(q>1)for(const [a,b] of [[0,36],[o.H-36,o.H]])pg.drawLine({start:{x:q+dx,y:a},end:{x:q+dx,y:b},thickness:.5});}
    const v=out.catalog.getOrCreateViewerPreferences();v.setPrintScaling(L.PrintScaling.None);v.setDuplex(L.Duplex.Simplex);out.setTitle(`Sequence card, ${inch(W)} in wide`);return out.save();}
  const all=draw.flatMap(f=>Array(o.n).fill(f)),per=o.sheet?2:1,anyBack=all.some(f=>f[1]);
  for(let i=0;i<all.length;i+=per)for(let s=0;s<2;s++){
    if(which==='front'&&s||which==='back'&&!s||s&&!anyBack)continue;
    const pg=out.addPage(o.sheet?[612,792]:[W,o.H]),[dx,dy]=o.shift[s];fix(pg);
    for(let j=0;j<per&&i+j<all.length;j++){const fn=all[i+j][s];if(!fn)continue;
      let M;const Y=j?108:396;
      if(!o.sheet)M=s&&o.end?[-1,0,0,-1,W,o.H]:[1,0,0,1,0,0];
      else M=!s||o.end?[0,-1,1,0,90,Y+W]:[0,1,-1,0,90+o.H,Y];
      pg.pushOperators(L.pushGraphicsState(),L.concatTransformationMatrix(M[0],M[1],M[2],M[3],M[4]+dx,M[5]+dy));
      fn(pg);pg.pushOperators(L.popGraphicsState());}
  }
  const v=out.catalog.getOrCreateViewerPreferences();v.setPrintScaling(L.PrintScaling.None);v.setPickTrayByPDFSize(true);
  if(which==='both'&&anyBack)v.setDuplex(L.Duplex.DuplexFlipLongEdge);else v.setDuplex(L.Duplex.Simplex);
  out.setTitle(`Sequence card, ${inch(W)} in wide`);
  return out.save();
}
function testFace(pg,s,o,bold,reg){
  const H=o.H,W=o.W,ln=(a,b,c,d,t=.6)=>pg.drawLine({start:{x:a,y:b},end:{x:c,y:d},thickness:t}),mid=(t,y,z,f)=>pg.drawText(t,{x:(W-f.widthOfTextAtSize(t,z))/2,y,size:z,font:f});
  for(let i=0;i*9<=W+.01;i++)ln(i*9,H/2-60,i*9,H/2-60+(i%8?i%4?6:10:18));ln(0,H/2-60,W,H/2-60);
  for(let i=1;i*72<W-9;i++)pg.drawText(String(i),{x:i*72-2.5,y:H/2-74,size:9,font:reg});
  ln(W/2-30,H/2,W/2+30,H/2);ln(W/2,H/2-30,W/2,H/2+30);
  pg.drawRectangle({x:18,y:18,width:W-36,height:H-36,borderWidth:.6,borderColor:L.rgb(0,0,0)});
  mid(s?'BACK':'FRONT',H-64,24,bold);mid('This edge is the top',H-36,9,reg);
  mid(`Ruler: 0 and ${inch(W)} land on the card edges.`,H/2-96,9,reg);mid('Box: 1/4 inch from every edge.',H/2-110,9,reg);mid(o.fold?'Fold on the end marks, printed side out.':'Hold to a light: front and back crosses meet.',H/2-124,9,reg);
}

async function preview(){
  const id=++seq,card=cards[cur];rev++;$('pair').hidden=!card;$('empty').hidden=!!card;
  if(!card){say('');warm();return}
  try{
    const o={...opts(),sheet:false,fold:null,end:false,n:1,sc:1,shift:[[0,0],[0,0]]};
    const bytes=await build([card],o,'both');if(id!==seq)return;
    const doc=await pdfjsLib.getDocument({data:bytes,isEvalSupported:false,standardFontDataUrl:'vendor/pdfjs/standard_fonts/'}).promise;
    for(let s=0;s<2;s++){
      const c=document.createElement('canvas'),k=720/o.W;c.width=720;c.height=Math.round(o.H*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
      if(card.side[s]>=0){const p=await doc.getPage(s+1);await p.render({canvasContext:x,viewport:p.getViewport({scale:k})}).promise}
      if(id!==seq)return;
      const t=$('c'+s);t.width=c.width;t.height=c.height;t.getContext('2d').drawImage(c,0,0);
      const p=card.pages[card.side[s]];$('cap'+s).textContent=(s?'Back':'Front')+(p?.wind?', wind '+p.wind:p?'':', blank');
    }
    const w=card.side.map(i=>card.pages[i]).filter(Boolean),lay=layout(card,o).filter(Boolean);
    const miss=w.some(p=>!p.arrow);
const pc=Math.round(lay[0].k*100),alt=layout({...card,turn:!card.turn},o).filter(Boolean)[0].k/lay[0].k;
    say(miss?'No wind arrow was found on at least one page. Check the wind direction before you fly it.':`${inch(o.W)} × ${inch(o.H)} inch card. Figures print at ${pc}% of the original form.`+(alt>1.2?` ${card.turn?'Upright':'Turned sideways'}, they would print ${Math.round(alt*100-100)}% larger.`:''));
    warm();
  }catch(e){console.error(e);say('That card could not be drawn: '+e.message)}
}
const later=()=>{clearTimeout(timer);timer=setTimeout(preview,120)};
function crops(){
  const card=cards[cur];
  for(let s=0;s<2;s++){const el=$('s'+s);el.replaceChildren();const p=card?.pages[card.side[s]];el.hidden=!p;if(!p)continue;
    const v=document.createElement('canvas');v.width=p.cv.width;v.height=p.cv.height;v.getContext('2d').drawImage(p.cv,0,0);
    el.append(v);
    const drag=(c,cls)=>{const box=document.createElement('div');box.className=cls;
      const pos=()=>{box.style.cssText=`left:${c[0]*100}%;top:${c[1]*100}%;width:${(c[2]-c[0])*100}%;height:${(c[3]-c[1])*100}%`};
      for(const [a,b] of [[0,1],[2,1],[0,3],[2,3]]){const i=document.createElement('i');i.dataset.a=a;i.dataset.b=b;i.style.left=a?'100%':0;i.style.top=b>1?'100%':0;box.append(i)}
      box.onpointerdown=e=>{e.preventDefault();box.setPointerCapture(e.pointerId);const r=el.getBoundingClientRect(),c0=c.slice(),h=e.target.dataset,X=e.clientX,Y=e.clientY;
        box.onpointermove=m=>{let dx=(m.clientX-X)/r.width,dy=(m.clientY-Y)/r.height;
          if(h.a!==undefined){const a=+h.a,b=+h.b,cl=v=>Math.min(1,Math.max(0,v));
            c[a]=a?Math.max(c0[0]+.02,cl(c0[2]+dx)):Math.min(c0[2]-.02,cl(c0[0]+dx));c[b]=b>1?Math.max(c0[1]+.02,cl(c0[3]+dy)):Math.min(c0[3]-.02,cl(c0[1]+dy))}
          else{dx=Math.min(1-c0[2],Math.max(-c0[0],dx));dy=Math.min(1-c0[3],Math.max(-c0[1],dy));c[0]=c0[0]+dx;c[2]=c0[2]+dx;c[1]=c0[1]+dy;c[3]=c0[3]+dy}
          pos()};
        box.onpointerup=box.onpointercancel=()=>{box.onpointermove=null;later()}};
      pos();el.append(box)};
    drag(p.crop,'crop');for(const c of p.user)drag(c,'crop hid');
}
}
function steps(){
  const o=opts(),hand=o.end?'turn it top to bottom':'turn it sideways, like a page';
  const F=o.fold,W=o.W,w=inch(W);$('fold').hidden=!F||!!o.err;
  $('l85').textContent=`${w} × ${inch(o.P[0])}`;$('l11').textContent=`${w} × ${inch(o.P[1])}`;
  $('warn').textContent=o.err;$('warn').hidden=!o.err;
  for(const i of ['pBoth','pTest'])$(i).disabled=!!o.err||i==='pBoth'&&!cards.length;
  if(F&&!o.err){const [a,b]=F.pg;$('fold').style.aspectRatio=a+'/'+b;$('fold').innerHTML=[['f',F.x,F.x>99?`Flap, ${inch(F.x)} in`:''],['',W,`Front<br>${w} in`],['',W,`Back<br>${w} in`]].map(([c,z,t])=>`<div class="${c}" style="width:${z/a*100}%">${t}</div>`).join('')}
  $('pFront').hidden=$('pBack').hidden=!!F;$('bx').disabled=$('by').disabled=!!F;$('pBoth').textContent=F?'Print the card':'Print both sides';
  const paper=$('paper').value==='a4'?'A4':'Letter';
  const dialog=size=>touch?`Tap print, then choose Print${canShare?'':' from the Share menu'}. Pick your AirPrint printer and ${size} paper.`:`In the print dialog choose ${size} paper and Actual size or 100%.`;
  if(cards.length>1)$('pBoth').textContent+=` (${cards.length} cards)`;
  $('steps').replaceChildren(...(F?[
    `Print the alignment test on plain paper first. The ruler must measure exactly ${w} inches. ${touch?'AirPrint can resize a page without saying so. ':''}If it’s off, enter what you measured under Correct a printer.`,
    dialog(paper)+' Print one-sided.',
    'Set the paper type to heavy or cardstock and feed from the manual or rear tray.',
    'Line a ruler up with the short marks at the paper’s edges. Score both fold lines with an empty ballpoint so heavy stock folds cleanly.',
    `Fold the flap behind the front, then fold the back panel behind that. Keep the printing outside. The front, between the folds, sets the ${w} inch width.`,
    'Tape or glue the open edge shut if you like.',
    `In the cockpit, ${hand}. The other wind direction comes up right side up.`
  ]:[
    'Print the alignment test on plain paper, then on one card.',
    dialog(o.sheet?'Letter':`${w} × ${inch(o.H)} inch`),
    'Set the paper type to heavy or cardstock, and feed from the manual or rear tray so the card bends least.',
    'If your printer can duplex this stock, print both sides and choose flip on long edge. This is right for either way of flipping.',
    'If it can’t, print Front only, turn the '+(o.sheet?'sheet':'card')+' over sideways with the same edge leading, and print Back only.',
    `In the cockpit, ${hand}. The other wind direction comes up right side up.`
  ]).map(t=>Object.assign(document.createElement('li'),{textContent:t})));
}
function ui(){
  const card=cards[cur];
  $('chips').replaceChildren(...(cards.length>1?cards:[]).map((c,i)=>{const b=document.createElement('button');b.textContent=c.name||'Card '+(i+1);b.setAttribute('aria-pressed',i===cur);b.onclick=()=>{cur=i;ui()};return b}));
  for(let s=0;s<2;s++){const el=$('p'+s);el.replaceChildren(...(card?[...(s?[new Option('Blank',-1)]:[]),...card.pages.map((p,i)=>new Option('Page '+p.no+(p.form?', Form '+p.form:'')+(p.wind?', wind '+p.wind:''),i))]:[]));if(card)el.value=card.side[s]}
  $('name').value=card?.name||'';$('align').checked=card?.align??true;$('turn').checked=!!card?.turn;
  for(const i of ['pFront','pBack','swap','trim','del','name','p0','p1','align','turn','hide'])$(i).disabled=!card;
  $('pBack').disabled=!cards.some(c=>c.side[1]>=0);$('swap').disabled=!card||card.side[1]<0;
  lockH();
  crops();steps();preview();
}
/* PDFs are kept ready so a tap can share or open one at once. iOS refuses when the wait is too long. */
let ready=new Map(), rev=0;
const keyOf=(which,test)=>JSON.stringify([test?0:rev,which,!!test,opts()]);
async function make(which,test){
  const key=keyOf(which,test);if(ready.has(key))return ready.get(key);
  const o=opts();if(test)o.n=o.sheet?2:1;
  const bytes=await build(test?[{test:1}]:cards,o,which);
  const base=test?'Alignment test':cards[0].file+(cards.length>1?` and ${cards.length-1} more`:'');
  const name=`${base} ${o.sheet?'perforated sheet':'card '+inch(o.W)+'x'+inch(o.H)}${which==='both'?'':' '+which}.pdf`;
  const file=new File([bytes],name,{type:'application/pdf'}),r={file,url:URL.createObjectURL(file)};
  if(ready.size>7){const [k,v]=ready.entries().next().value;ready.delete(k);setTimeout(()=>URL.revokeObjectURL(v.url),6e4)}
  ready.set(key,r);return r;
}
async function warm(){try{if(opts().err)return;await make('both',true);if(cards.length){await make('both');if(!opts().fold){await make('front');if(cards.some(c=>c.side[1]>=0))await make('back')}}}catch(e){console.error(e)}}
async function save(which,test){
  if(opts().err)return;
  const openIt=$('oOpen').checked,share=openIt&&canShare,hit=ready.get(keyOf(which,test));
  const tab=openIt&&!share?open(hit?hit.url:'','_blank'):null;
  if(!hit)stat('Building the PDF…');
  try{
    const r=hit||await make(which,test);
    if(share){await navigator.share({files:[r.file]});stat('');return}
    if(tab){if(!hit)tab.location=r.url;stat(touch?'Opened in a new tab. Tap Share, then Print.':'Opened in a new tab. Print it at actual size.');return}
    const a=document.createElement('a');a.href=r.url;a.download=r.file.name;a.click();stat('Downloaded '+r.file.name+'. Print it at actual size.');
  }catch(e){
    if(e.name==='AbortError')stat('');
    else if(e.name==='NotAllowedError')stat('The PDF is ready. Tap the button again.');
    else{tab?.close();stat('The PDF was not made: '+e.message)}
  }
}
async function take(files){
  for(const f of files){try{say('Reading '+f.name+'…');await addPdf(new Uint8Array(await f.arrayBuffer()),f.name)}catch(e){ui();clearTimeout(timer);seq++;say(f.name+': '+e.message);return}}
  ui();
}
$('file').onchange=e=>{take([...e.target.files]);e.target.value=''};
addEventListener('dragover',e=>{e.preventDefault();$('stage').classList.add('drop')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('stage').classList.remove('drop')});
addEventListener('drop',e=>{e.preventDefault();$('stage').classList.remove('drop');const f=[...e.dataTransfer.files].filter(f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf');f.length?take(f):say('That isn’t a PDF.')});
let own=['4','6']; /* the size typed for pre-cut cards, kept while a stock fixes it */
const lockH=()=>{const o=opts();if(!$('h').disabled)own[1]=$('h').value;if(!$('w').disabled)own[0]=$('w').value;
  $('w').disabled=$('paper').disabled=o.sheet;$('w').value=o.sheet?4:own[0];if(o.sheet)$('paper').value='letter';
  $('h').disabled=o.sheet||!!o.fold;$('h').value=$('h').disabled?inch(o.H):own[1]};
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({v:Object.fromEntries(IDS.map(i=>[i,$(i).value])),own,mode:mode(),end:$('fEnd').checked,save:$('oSave').checked}))}catch(e){}};
$('h').disabled=true;
try{const s=JSON.parse(localStorage.getItem(KEY));if(s){for(const i of IDS)if(s.v[i]!=null)$(i).value=s.v[i];own=s.own;document.querySelector(`[name=stock][value=${s.mode}]`).checked=true;$('fEnd').checked=s.end;$('oSave').checked=s.save;$('w').disabled=s.mode==='sheet'}}catch(e){}
for(const i of [...IDS,'sF85','sF11','sCard','sSheet','fSide','fEnd','oOpen','oSave'])$(i).addEventListener('input',()=>{lockH();store();steps();later()});
$('reset').onclick=()=>{try{localStorage.removeItem(KEY)}catch(e){}for(const i of [...IDS,'sF85','fSide','oOpen']){const e=$(i);if(e.type==='radio')e.checked=true;else if(e.options)e.selectedIndex=0;else e.value=e.defaultValue}own=['4','6'];$('w').disabled=false;$('h').disabled=true;lockH();steps();later()};
for(const s of [0,1])$('p'+s).onchange=e=>{cards[cur].side[s]=+e.target.value;ui()};
$('name').oninput=e=>{cards[cur].name=e.target.value;later()};
$('turn').onchange=e=>{cards[cur].turn=e.target.checked;later()};
$('hide').onclick=()=>{for(const i of new Set(cards[cur].side))if(i>=0){const p=cards[cur].pages[i],c=p.crop,x=(c[0]+c[2])/2,y=(c[1]+c[3])/2;p.user.push([x-.08,y-.06,x+.08,y+.06])}ui()};
$('align').onchange=e=>{cards[cur].align=e.target.checked;later()};
$('swap').onclick=()=>{cards[cur].side.reverse();ui()};
$('trim').onclick=()=>{for(const p of cards[cur].pages){p.crop=p.auto.slice();p.user=[]}ui()};
$('del').onclick=()=>{cards.splice(cur,1);cur=Math.max(0,cur-1);ui()};
$('pBoth').onclick=()=>save('both');$('pFront').onclick=()=>save('front');$('pBack').onclick=()=>save('back');$('pTest').onclick=()=>save('both',true);
if(touch){$('empty').firstElementChild.textContent='Tap to choose your sequence PDF';$('empty').lastElementChild.textContent='OpenAero PDFs with Form B and Form C become the two sides of the card. The file stays on this device.'}
if(canShare)$('openLab').textContent='Share to print with AirPrint';else if(touch)$('openLab').textContent='Open the PDF, then Share and Print';
$('apply').onclick=()=>{
  const got=parseFloat($('meas').value)/+$('unit').value,p=$('fixed');p.hidden=false;
  if(!(got>2.3&&got<3.9)){p.textContent='That is too far from 3 inches to be a scaling error. Check the unit and the paper size.';return}
  const v=Math.min(125,Math.max(80,num('sc',80,125,100)*3/got));$('sc').value=+v.toFixed(2);$('meas').value='';
  p.textContent=`Print size is now ${+v.toFixed(2)}%. Print the alignment test again to confirm.`;store();later()};
ui();
}
