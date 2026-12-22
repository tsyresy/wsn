import {PDFDocument,PDFName,PDFString,PageSizes,StandardFonts,rgb,type PDFFont} from 'pdf-lib';
import {arrivalRange,averageDays,dateLabel,departureRule,journeyInput,money,STATUSES,trackingNumber,transitLabel,type calculate,type Parcel,type Settings} from './domain';
import {parcelFacts} from './parcelFacts';

type Row={p:Parcel;c:ReturnType<typeof calculate>};
const [W,H]=PageSizes.A4;
const color=(n:number)=>rgb((n>>16)/255,((n>>8)&255)/255,(n&255)/255);
const paper=color(0xffffff),panel=color(0xf4f7f8),dark=color(0x102f3e),muted=color(0x405966),
  teal=color(0x05686d),orange=color(0x9c4212),edge=color(0x91aab4),highlight=color(0xe3f3f3);
const icons=[
 'M2 4H5L8 16H19L22 7H6 M9 20h2 M17 20h2',
 'M20 8V5H4V20H20V16 M4 8H21V16H14V11H21 M16 13.5h2',
 'M3 17V6H14V17H9 M14 10H18L22 14V17H20 M3 17H5 M5 17v3h4v-3z M16 17v3h4v-3z',
 'M3 20V8L12 4L21 8V20H17V11H7V20Z M9 14H15 M9 17H15 M9 20H15',
 'M12 3V21 M3 14L12 9L21 14 M8 21L12 18L16 21',
 'M12 22C10 19 4 14 4 9C4 0 20 0 20 9C20 14 14 20 12 22Z M10 8H14V11H10Z',
 'M5 12L10 17L20 6',
];
const ship='M3 13L12 10L21 13L18 19H6Z M6 12V6H18V12 M10 6V3H14V6 M4 22H20';
const clean=(s:string)=>s.normalize('NFC').replace(/[\u00a0\u202f\t]/g,' ').replace(/[\x00-\x09\x0b-\x1f]/g,'');

export async function parcelPdf(rows:Row[],settings:Settings,now:number,progress?:(n:number)=>void){
  const doc=await PDFDocument.create();
  doc.setTitle('Woosensi · Fiches de colis');
  const normal=await doc.embedFont(StandardFonts.Helvetica);
  const bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const charset=new Set(normal.getCharacterSet());
  const supported=(s:string)=>Array.from(s).every(ch=>charset.has(ch.codePointAt(0)!));
  // Préserver les noms hors alphabet latin avec les polices disponibles sur l’appareil.
  let context:CanvasRenderingContext2D|null=null;
  function fallback(){
    return context??=document.createElement('canvas').getContext('2d')!;
  }
  function width(s:string,size:number,font:PDFFont){
    if(supported(s))return font.widthOfTextAtSize(s,size);
    const ctx=fallback();
    ctx.font=(font===bold?'bold ':'')+size*4+'px sans-serif';
    return ctx.measureText(s).width/4;
  }
  for(const [i,{p,c}] of rows.entries()){
    const page=doc.addPage(PageSizes.A4);
    const j=c.journey;
    const confirmed=STATUSES.indexOf(p.status), current=STATUSES.indexOf(j.status);
    const facts=parcelFacts(p,c);
    const tracking=trackingNumber(p);
    const margin=36, right=W-margin, span=right-margin;
    function box(x:number,y:number,w:number,h:number,fill=panel,r=8){
      const a=Math.min(r,h/2,w/2);
      page.drawSvgPath(`M${a} 0H${w-a}Q${w} 0 ${w} ${a}V${h-a}Q${w} ${h} ${w-a} ${h}H${a}Q0 ${h} 0 ${h-a}V${a}Q0 0 ${a} 0Z`,{x,y:H-y,color:fill});
    }
    function rule(x:number,end:number,y:number,ink=edge,dash=false){
      page.drawLine({start:{x,y:H-y},end:{x:end,y:H-y},color:ink,thickness:.8,dashArray:dash?[3,3]:undefined});
    }
    function link(x:number,y:number,label:string,url:string){
      const w=width(label,10,bold);
      const annotation=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,H-y-4,x+w,H-y+11],Border:[0,0,0],
        A:{Type:'Action',S:PDFName.of('URI'),URI:PDFString.of(url)}});
      page.node.addAnnot(doc.context.register(annotation));
    }
    const render=async(scale:number,draw:boolean)=>{
      const lines=(value:string,size:number,max:number,font=normal)=>{
        const result:string[]=[];
        for(const paragraph of clean(value).split('\n')){
          let line='';
          for(const word of paragraph.split(/ +/)){
            const joined=line?line+' '+word:word;
            if(width(joined,size,font)<=max){line=joined;continue;}
            if(line)result.push(line);
            line='';
            for(const ch of word){
              if(width(line+ch,size,font)>max){result.push(line);line='';}
              line+=ch;
            }
          }
          result.push(line);
        }
        return result;
      };
      const text=async(value:string,x:number,y:number,size:number,ink=dark,font=normal,align='left')=>{
        if(!draw||!value)return;
        const s=clean(value),w=width(s,size,font);
        x-=align==='right'?w:align==='center'?w/2:0;
        if(supported(s)){page.drawText(s,{x,y:H-y,size,font,color:ink});return;}
        const ctx=fallback(),canvas=ctx.canvas;
        canvas.width=Math.ceil(w*4)+8;canvas.height=Math.ceil(size*6);
        ctx.font=(font===bold?'bold ':'')+size*4+'px sans-serif';
        ctx.fillStyle='rgb('+[ink.red,ink.green,ink.blue].map(v=>Math.round(v*255)).join(',')+')';
        ctx.fillText(s,4,size*4.5);
        const image=await doc.embedPng(canvas.toDataURL());
        page.drawImage(image,{x:x-1,y:H-y+size*1.125-canvas.height/4,width:canvas.width/4,height:canvas.height/4});
      };
      let y=65;
      async function paragraph(s:string,size:number,ink=muted,font=normal,x=margin,max=span){
        for(const line of lines(s,size*scale,max,font)){
          y+=size*1.3*scale;
          await text(line,x,y,size*scale,ink,font);
        }
      }
      await paragraph(p.name,21,dark,bold);
      if(p.details)await paragraph(p.details,11);
      y+=8*scale;
      const tags=[j.status,...(current!==confirmed?['À confirmer']:[]),p.purpose==='stock'?'Mon stock':'Client : '+(p.customer||'non renseigné'),...(p.sold?['Vendu']:[])];
      let x=margin;
      for(const [idx,tag] of tags.entries()){
        for(const line of lines(tag,10*scale,span-19,bold)){
          const w=width(line,10*scale,bold)+18;
          if(x+w>right){x=margin;y+=26*scale;}
          if(draw)box(x,y,w,21*scale,idx===0?color(0xffefde):highlight,11);
          await text(line,x+9,y+14*scale,10*scale,idx===0?orange:dark,bold);
          x+=w+6;
        }
      }
      y+=39*scale;
      const metrics=[
        [confirmed===0?'Total dépensé (coût prévisionnel)':'Total dépensé',money(c.total)],
        ['Revente suggérée',money(c.suggested)],
        [p.receivedAt?'Arrivée réelle':c.arrival?'Arrivée estimée à partir du':'Délai après départ',p.receivedAt?dateLabel(p.receivedAt):c.arrival?arrivalRange(j):transitLabel(c.mode)]
      ];
      const top=y;
      let end=y;
      for(const [k,[label,value]] of metrics.entries()){
        y=top;
        const left=margin+k*span*.31;
        const max=k===2?span*.38:span*.31-8;
        await paragraph(label,9.5,muted,normal,left,max);
        y+=4*scale;
        await paragraph(value.replace(' jusqu’au ','\njusqu’au '),15,dark,bold,left,max);
        end=Math.max(end,y);
      }
      y=end+12*scale;
      const measure=p.measure===null?'Mesure à compléter':String(p.measure).replace('.',',')+' '+c.mode.unit;
      await paragraph(c.mode.name+' · '+measure+' · '+transitLabel(c.mode)+' après départ (moyenne de '+averageDays(c.mode).toLocaleString('fr-FR')+' j).',10.5,dark);
      await paragraph('Estimation indicative comprenant +'+String(settings.bufferPercent).replace('.',',')+' % sur le transport.',10);
      if(!p.departedAt)await paragraph(departureRule(c.mode),10);
      y+=32*scale;
      const stages=STATUSES.slice(current===0?0:1);
      const step=span/stages.length;
      for(const [k,label] of stages.entries()){
        const idx=STATUSES.indexOf(label),cx=margin+(k+.5)*step;
        const ink=idx<=confirmed?teal:idx<=current?orange:muted;
        const active=idx===current;
        if(draw){
          if(k)rule(cx-step+12*scale,cx-12*scale,y,idx>current?edge:ink,idx>confirmed&&idx<=current);
          page.drawCircle({x:cx,y:H-y,size:(active?13:11)*scale,color:active?ink:paper,borderColor:idx>current?edge:ink,borderWidth:1});
          const factor=.58*scale;
          page.drawSvgPath(idx===4&&c.mode.unit==='m³'?ship:icons[idx],{x:cx-12*factor,y:H-y+12*factor,scale:factor,borderWidth:1.8,borderColor:active?paper:ink});
        }
        const font=active?bold:normal;
        for(const [n,line] of lines(label,8.5*scale,step-4,font).entries())
          await text(line,cx,y+(27+10*n)*scale,8.5*scale,active?dark:ink,font,'center');
      }
      y+=51*scale;
      if(current!==confirmed)await paragraph('Dernière étape confirmée · '+p.status+' — Les étapes estimées restent à vérifier.',10,orange);
      if(j.arrivalDue)await paragraph('Arrivée estimée à partir du '+arrivalRange(j)+'. Vérifie la réception auprès du transitaire.',10,orange);
      if(j.pending)await paragraph('Étape à confirmer · '+j.pending.status,10,orange,bold);
      y+=11*scale;
      const refs=[['Fournisseur',p.supplier||'Non renseigné'],['Référence de commande',p.orderReference||'À renseigner']];
      if(current>=2||tracking)refs.push(['Numéro de tracking',tracking||'À renseigner']);
      const entries=refs.map(([label,value])=>({label,values:lines(value,11*scale,span-185,bold)}));
      const hasLinks=refs.length===3;
      const refHeight=(20+entries.reduce((h,e)=>h+22+(e.values.length-1)*15,0)+(hasLinks?22:0))*scale;
      if(draw)box(margin-4,y,span+8,refHeight);
      y+=10*scale;
      for(const {label,values} of entries){
        y+=14*scale;
        await text(label,margin+10,y,10*scale,dark);
        for(const [n,line] of values.entries()){
          if(n)y+=15*scale;
          await text(line,margin+163,y,11*scale,teal,bold);
        }
        y+=8*scale;
      }
      if(hasLinks){
        y+=13*scale;
        for(const [label,url,offset] of [['AfterShip','https://www.aftership.com/track',0],['Transitaire','https://importation-express.com/',85]] as const){
          await text(label,margin+163+offset,y,10,orange,bold);
          if(draw)link(margin+163+offset,y,label,url);
        }
        y+=9*scale;
      }
      y+=19*scale;
      await paragraph('Les statuts prévisionnels sont calculés en GMT+3. Vérifie chaque étape avant de la confirmer.',9.5);
      y+=10*scale;
      const code=lines(p.pickupCode?.trim()||'Non renseigné',13*scale,span-145,bold);
      const codeHeight=(34+(code.length-1)*17)*scale;
      const rowHeight=Math.min(26*scale,Math.max(20*scale,(782-codeHeight-y)/facts.length));
      for(const [label,value] of facts){
        const freight=label==='Transport + surplus';
        const font=freight||label.startsWith('Arrivée estimée')?bold:normal;
        const parts=lines(value,11*scale,span*.53,font);
        const h=rowHeight+(parts.length-1)*14*scale;
        if(draw&&freight)box(margin-5,y,span+10,h,highlight,5);
        await text(label,margin,y+rowHeight*.66,10.5*scale,freight?teal:muted,freight?bold:normal);
        for(const [n,line] of parts.entries())await text(line,right,y+rowHeight*.66+n*14*scale,11*scale,freight?teal:dark,font,'right');
        y+=h;
      }
      y=Math.max(y+5*scale,787-codeHeight);
      if(draw)rule(margin,right,y,teal);
      await text('Code de retrait',margin,y+22*scale,12*scale,dark,bold);
      for(const [n,line] of code.entries()){
        await text(line,right,y+(22+n*17)*scale,13*scale,p.pickupCode?teal:muted,bold,'right');
      }
      return y+codeHeight;
    };
    let scale=1;
    // Calculer la hauteur avant dessin pour garder une seule page, même avec de longues références.
    while(await render(scale,false)>787){
      if(scale<.1)throw Error('Fiche trop longue pour une page A4');
      scale*=.94;
    }
    rule(margin,right,55);rule(margin,right,797);
    page.drawText('woosensi',{font:bold,size:17,x:margin,y:H-37,color:dark});
    page.drawText('.',{font:bold,size:19,x:margin+width('woosensi',17,bold),y:H-37,color:orange});
    const heading='FICHE COLIS   /   '+String(i+1).padStart(2,'0')+' sur '+rows.length;
    page.drawText(heading,{font:bold,size:10,x:right-width(heading,10,bold),y:H-36,color:teal});
    await render(scale,true);
    page.drawText('Woosensi   /   Chine - Madagascar',{x:margin,y:23,font:normal,size:9,color:muted});
    const footer='Export du '+dateLabel(journeyInput(now));
    page.drawText(footer,{x:right-width(footer,9,normal),y:23,font:normal,size:9,color:muted});
    progress?.(i+1);
    if(i%5===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  return doc.save();
}

export async function downloadPdf(rows:Row[],settings:Settings,now:number,progress:(n:number)=>void){
  const bytes=await parcelPdf(rows,settings,now,progress);
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
  const a=document.createElement('a');
  a.href=url;a.download='woosensi-colis-'+journeyInput(now).slice(0,10)+'.pdf';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
