/* A small PDF writer: Helvetica text for English, canvas pages when the text contains Arabic. Carried over from the first app, where it was proven. */
export const PDFW=(function(){
  var W=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var MAP={'‘':"'",'’':"'",'“':'"','”':'"','–':'-','—':'-','−':'-','•':'-','≥':'>=','≤':'<=','°':' deg','µ':'u','×':'x','…':'...','→':'->',' ':' ','✓':'+','±':'+/-','½':'1/2'};
  function clean(s){
    s=String(s==null?'':s);var o='';
    for(var i=0;i<s.length;i++){
      var ch=s.charAt(i),c=s.charCodeAt(i);
      if(c>=32&&c<=126){o+=ch;continue}
      if(MAP[ch]!=null){o+=MAP[ch];continue}
      if(c===9){o+='  ';continue}
      var n=ch.normalize?ch.normalize('NFD').replace(/[̀-ͯ]/g,''):ch;
      if(n&&n.charCodeAt(0)>=32&&n.charCodeAt(0)<=126)o+=n.charAt(0);
      else if(c>126)o+='?';
    }
    return o;
  }
  function wid(s,size,bold){var w=0;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i)-32;w+=(c>=0&&c<W.length?W[c]:556)}return w*size/1000*(bold?1.13:1)}
  function esc(s){return s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)')}
  function rgb(h){return [parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255].map(function(x){return x.toFixed(3)}).join(' ')}


  /* ---- Arabic / mixed-script path: draws pages on a canvas (the browser shapes and reorders Arabic) and embeds them as JPEG pages ---- */
  var ARX='؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿';
  var ARRE=new RegExp('['+ARX+']'),FIRSTRE=new RegExp('[A-Za-z'+ARX+']');
  function hasAr(s){return ARRE.test(s)}
  function rtlOf(s){var m=String(s).match(FIRSTRE);return !!m&&ARRE.test(m[0])}
  var FAM='"Noto Naskh Arabic","Noto Sans Arabic","Segoe UI","Geeza Pro","Tahoma","DejaVu Sans",Arial,sans-serif';
  function b64u8(d){var b=atob(d.split(',')[1]),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
  function buildAr(doc){
    var PW=595,PH=842,M=46,CW=PW-2*M,FS=10.5,LH=17,K=2.4,acc=doc.accent||'#1F5FBF';
    var cv=document.createElement('canvas');cv.width=Math.round(PW*K);cv.height=Math.round(PH*K);
    var g=cv.getContext('2d'),pages=[],y=0;
    function fnt(size,bold){return (bold?'bold ':'')+(size*K)+'px '+FAM}
    function mw(t,size,bold){g.font=fnt(size,bold);g.direction='ltr';return g.measureText(t).width/K}
    function rect(x,yy,w,h,col){g.fillStyle=col;g.fillRect(x*K,yy*K,w*K,h*K)}
    function T(t,edge,by,size,bold,col,rtl){g.font=fnt(size,bold);g.fillStyle=col||'#111111';g.direction=rtl?'rtl':'ltr';g.textAlign=rtl?'right':'left';g.textBaseline='alphabetic';g.fillText(t,edge*K,by*K)}
    function finish(){
      var i=pages.length+1;
      T(clean2(doc.foot||''),M,PH-24,7.5,false,'#6A7A82',false);
      var pg='Page '+i;T(pg,PW-M,PH-24,7.5,false,'#6A7A82',true);
      pages.push(b64u8(cv.toDataURL('image/jpeg',0.9)));
    }
    function clean2(t){return String(t==null?'':t).replace(/[ \t]/g,' ')}
    function newPage(){
      if(pages.length||y)finish();
      g.fillStyle='#ffffff';g.fillRect(0,0,cv.width,cv.height);y=M;
    }
    function need(h){if(y+h>PH-M-14)newPage()}
    function wrapW(words,first,max,size,bold){
      var lines=[],cur='',lim=first;
      words.forEach(function(w){
        var tryS=cur?cur+' '+w:w;
        if(cur&&mw(tryS,size,bold)>lim){lines.push(cur);cur=w;lim=max}else cur=tryS;
      });
      if(cur||!lines.length)lines.push(cur);return lines;
    }
    function para(label,text,indent,size,col,bullet){
      label=clean2(label);text=clean2(text);
      var rtl=rtlOf(label+' '+text),sp=mw(' ',size,false);
      var lw=label?mw(label,size,true)+sp*1.6:0;
      var bi=bullet?10:0,max=CW-indent-bi;
      var words=text.split(/\s+/).filter(Boolean);
      var lines=wrapW(words,max-lw,max,size,false);
      lines.forEach(function(ln,i){
        need(LH);y+=LH;
        var edge=rtl?PW-M-indent-bi:M+indent+bi;
        if(bullet&&i===0)rect(rtl?PW-M-indent-2.6:M+indent+2,y-6,2.6,2.6,col||'#111111');
        if(i===0&&label){
          T(label,edge,y,size,true,col,rtl);
          T(ln,rtl?edge-lw:edge+lw,y,size,false,col,rtl);
        }else T(ln,edge,y,size,false,col,rtl);
      });
    }
    newPage();
    rect(0,0,PW,8,acc);y=M-4;
    T('BEDSIDE H&E',M,y+8,8.5,true,acc,false);y+=8;
    var tt=clean2(doc.title),tr=rtlOf(tt);y+=26;T(tt,tr?PW-M:M,y,20,true,'#0C1A21',tr);
    if(doc.sub){y+=17;var st=clean2(doc.sub),sr=rtlOf(st);T(st,sr?PW-M:M,y,10.5,false,'#516670',sr)}
    (doc.meta||[]).forEach(function(m){y+=14;m=clean2(m);var r=rtlOf(m);T(m,r?PW-M:M,y,9.5,false,'#333333',r)});
    y+=10;rect(M,y,CW,0.8,'#CBD7DD');y+=6;
    doc.blocks.forEach(function(b){
      var t=clean2(b.text||''),l=clean2(b.label||'');
      if(b.k==='kv'){
        var rws=b.rows||[];
        for(var ri=0;ri<rws.length;ri+=2){
          need(32);y+=11;
          [0,1].forEach(function(ci){var r=rws[ri+ci];if(!r)return;var x0=M+ci*(CW/2),cw=CW/2-12,v=clean2(r[1])||'-',rr=rtlOf(v);
            T(clean2(r[0]).toUpperCase(),x0,y,7,true,'#6A7A82',false);
            while(v.length>1&&mw(v,10,true)>cw)v=v.slice(0,-2);
            T(v,rr?x0+cw:x0,y+12,10,true,'#111111',rr);});
          y+=15;rect(M,y+3,CW,0.5,'#E3EAEE');y+=3;
        }
        y+=2;return;
      }
      if(b.k==='note'){para('',t,0,8.5,'#516670');return}
      if(b.k==='pb'){newPage();return}
      if(b.k==='big'){need(40);y+=24;var r1=rtlOf(t);T(t,r1?PW-M:M,y,16,true,'#0C1A21',r1);y+=6;rect(M,y,CW,2,acc);y+=8;return}
      if(b.k==='gap'){y+=4;return}
      if(b.k==='h'){
        need(46);y+=20;var rh=rtlOf(t);rect(M,y-13,CW,18,'#EEF2F5');rect(rh?PW-M-3:M,y-13,3,18,acc);T(t.toUpperCase(),rh?PW-M-10:M+10,y,10,true,'#0C1A21',rh);y+=6;return}
      if(b.k==='sub'){need(26);y+=3;para(t,'',0,FS,'#111111');return}
      if(b.k==='b'){para('',t,12,FS,'#111111',true);return}
      if(b.k==='flag'){para(l,t,0,FS,'#B3261E');return}
      para(l,t,0,FS,'#111111');
    });
    finish();
    /* assemble binary PDF */
    var chunks=[],len=0;
    function put(x){var u;if(typeof x==='string'){u=new Uint8Array(x.length);for(var i=0;i<x.length;i++)u[i]=x.charCodeAt(i)&255}else u=x;chunks.push(u);len+=u.length}
    var offs=[],n=pages.length,kids=[];
    put('%PDF-1.4\n');
    function obj(id,body){offs[id]=len;put(id+' 0 obj\n');put(body);put('\nendobj\n')}
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    for(var i=0;i<n;i++)kids.push((5+i*3)+' 0 R');
    obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+n+' >>');
    obj(3,'<< /Title ('+esc(clean(doc.title).replace(/\?+/g,'Bedside H&E'))+') /Producer (Bedside H&E) >>');
    obj(4,'<< >>');
    for(var j=0;j<n;j++){
      var base=5+j*3,im=pages[j];
      offs[base+2]=len;put((base+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+cv.width+' /Height '+cv.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+im.length+' >>\nstream\n');put(im);put('\nendstream\nendobj\n');
      var cs='q '+PW+' 0 0 '+PH+' 0 0 cm /Im0 Do Q';
      offs[base+1]=len;put((base+1)+' 0 obj\n<< /Length '+cs.length+' >>\nstream\n'+cs+'\nendstream\nendobj\n');
      offs[base]=len;put(base+' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+PW+' '+PH+'] /Resources << /XObject << /Im0 '+(base+2)+' 0 R >> >> /Contents '+(base+1)+' 0 R >>\nendobj\n');
    }
    var total=5+n*3,xr=len,x='xref\n0 '+total+'\n0000000000 65535 f \n';
    for(var k=1;k<total;k++)x+=('0000000000'+offs[k]).slice(-10)+' 00000 n \n';
    x+='trailer\n<< /Size '+total+' /Root 1 0 R /Info 3 0 R >>\nstartxref\n'+xr+'\n%%EOF';
    put(x);
    var out=new Uint8Array(len),pos=0;chunks.forEach(function(c){out.set(c,pos);pos+=c.length});
    return out;
  }

  /* doc: {title, sub, meta:[..], blocks:[{k:'h'|'p'|'b'|'sub'|'gap'|'flag', label, text}], foot, accent:'#1F5FBF'} */
  function build(doc){
    if(typeof document!=='undefined'&&hasAr(JSON.stringify(doc)))return buildAr(doc);
    var PW=595,PH=842,M=46,CW=PW-2*M,FS=10,LH=14.2,pages=[],cur=null,y=0;
    var acc=doc.accent||'#1F5FBF';
    function newPage(){cur=[];pages.push(cur);y=PH-M}
    function need(h){if(y-h<M+22)newPage()}
    function txt(x,yy,s,size,bold,col){cur.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+rgb(col||'#111111')+' rg '+x.toFixed(2)+' '+yy.toFixed(2)+' Td ('+esc(s)+') Tj ET')}
    function rect(x,yy,w,h,col){cur.push(rgb(col)+' rg '+x.toFixed(2)+' '+yy.toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2)+' re f')}
    /* wrap runs of words, first span may be bold (label) */
    function wrap(label,text,indent,size,col){
      var words=[],i;
      if(label){label.split(/\s+/).forEach(function(w){if(w)words.push({t:w,b:true})})}
      text.split(/\s+/).forEach(function(w){if(w)words.push({t:w,b:false})});
      var x0=M+indent,max=CW-indent,lines=[],line=[],lw=0,sp=wid(' ',size,false);
      words.forEach(function(w){
        var ww=wid(w.t,size,w.b);
        if(line.length&&lw+sp+ww>max){lines.push(line);line=[];lw=0}
        line.push(w);lw+=(line.length>1?sp:0)+ww;
      });
      if(line.length)lines.push(line);
      return {lines:lines,x0:x0,sp:sp};
    }
    function drawPara(label,text,indent,size,col,bullet){
      var r=wrap(label,text,indent+(bullet?10:0),size,col);
      r.lines.forEach(function(line,li){
        need(LH);y-=LH;
        if(bullet&&li===0)rect(M+indent+2,y+3,2.6,2.6,col||'#111111');
        var x=r.x0;
        line.forEach(function(w,wi){txt(x,y,w.t,size,w.b,col);x+=wid(w.t,size,w.b)+r.sp*(w.b&&!(line[wi+1]&&line[wi+1].b)?1.8:1)});
      });
    }
    newPage();
    /* header */
    rect(0,PH-8,PW,8,acc);
    y=PH-M-4;
    txt(M,y,'BEDSIDE H&E',8.5,true,acc);
    y-=26;txt(M,y,clean(doc.title),20,true,'#0C1A21');
    if(doc.sub){y-=17;txt(M,y,clean(doc.sub),10.5,false,'#516670')}
    (doc.meta||[]).forEach(function(m){y-=14;txt(M,y,clean(m),9.5,false,'#333333')});
    y-=10;rect(M,y,CW,0.8,'#CBD7DD');y-=6;
    doc.blocks.forEach(function(b){
      var t=clean(b.text||''),l=clean(b.label||'');
      if(b.k==='kv'){
        var rows=b.rows||[];
        for(var ri=0;ri<rows.length;ri+=2){
          need(32);y-=11;
          [0,1].forEach(function(ci){var r=rows[ri+ci];if(!r)return;var x=M+ci*(CW/2);
            txt(x,y,clean(r[0]).toUpperCase(),7,true,'#6A7A82');
            var v=clean(r[1])||'-',mx=CW/2-12;while(v.length>1&&wid(v,10,true)>mx)v=v.slice(0,-2);
            txt(x,y-12,v,10,true,'#111111');});
          y-=15;rect(M,y-3,CW,0.5,'#E3EAEE');y-=3;
        }
        y-=2;return;
      }
      if(b.k==='note'){drawPara('',t,0,8.5,'#516670');return}
      if(b.k==='pb'){newPage();return}
      if(b.k==='big'){need(40);y-=24;txt(M,y,t,16,true,'#0C1A21');y-=6;rect(M,y,CW,2,acc);y-=8;return}
      if(b.k==='gap'){y-=4;return}
      if(b.k==='h'){
        need(46);y-=20;rect(M,y-5,CW,18,'#EEF2F5');rect(M,y-5,3,18,acc);txt(M+10,y,t.toUpperCase(),10,true,'#0C1A21');y-=10;return}
      if(b.k==='sub'){need(26);y-=3;drawPara(t,'',0,FS,'#111111');return}
      if(b.k==='b'){drawPara('',t,12,FS,'#111111',true);return}
      if(b.k==='flag'){drawPara(l,t,0,FS,'#B3261E');return}
      drawPara(l,t,0,FS,'#111111');
    });
    /* footers */
    var n=pages.length;
    pages.forEach(function(p,i){
      var ft=clean(doc.foot||'');
      p.push('BT /F1 7.5 Tf '+rgb('#6A7A82')+' rg '+M+' 26 Td ('+esc(ft)+') Tj ET');
      var pg='Page '+(i+1)+' of '+n;
      p.push('BT /F1 7.5 Tf '+rgb('#6A7A82')+' rg '+(PW-M-wid(pg,7.5,false)).toFixed(2)+' 26 Td ('+esc(pg)+') Tj ET');
    });
    /* assemble objects */
    var objs=[];
    function add(s){objs.push(s);return objs.length}
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add('PAGES');
    var f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    var f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    var kids=[];
    pages.forEach(function(p){
      var stream=p.join('\n');
      var c=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
      var pg=add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+PW+' '+PH+'] /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> >> /Contents '+c+' 0 R >>');
      kids.push(pg+' 0 R');
    });
    objs[1]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+kids.length+' >>';
    var info=add('<< /Title ('+esc(clean(doc.title))+') /Producer (Bedside H&E) >>');
    var out='%PDF-1.4\n',offs=[];
    objs.forEach(function(o,i){offs.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
    var xr=out.length;
    out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';
    offs.forEach(function(o){out+=('0000000000'+o).slice(-10)+' 00000 n \n'});
    out+='trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R /Info '+info+' 0 R >>\nstartxref\n'+xr+'\n%%EOF';
    var u=new Uint8Array(out.length);for(var i=0;i<out.length;i++)u[i]=out.charCodeAt(i)&255;
    return u;
  }
  return {build:build,clean:clean};
})();
