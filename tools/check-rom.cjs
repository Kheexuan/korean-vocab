// Checks every word's romanisation against Revised Romanization computed from its spelling.
//   node tools/check-rom.cjs
// The rules here follow the spelling (liaison, nasalisation, ㄹ rules, ㅎ merging) and never show tensing.
// Words whose real pronunciation differs from what the spelling predicts (added ㄴ as in 꽃잎 kkonnip,
// compounds such as 맛없다 madeopda, loanwords such as 온라인 onlain) are listed with their checked
// romanisation in tools/rom-accepted.json. A new mismatch is either a typo (fix the word) or a real
// exception (check a dictionary pronunciation, then add it to that file).
const INI=['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h'];
const VOW=['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'];
const FIN=['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const REP={'':'','ㄱ':'k','ㄲ':'k','ㄳ':'k','ㄴ':'n','ㄵ':'n','ㄶ':'n','ㄷ':'t','ㄹ':'l','ㄺ':'k','ㄻ':'m','ㄼ':'l','ㄽ':'l','ㄾ':'l','ㄿ':'p','ㅀ':'l','ㅁ':'m','ㅂ':'p','ㅄ':'p','ㅅ':'t','ㅆ':'t','ㅇ':'ng','ㅈ':'t','ㅊ':'t','ㅋ':'k','ㅌ':'t','ㅍ':'p','ㅎ':'t'};
const LIA={'ㄱ':['','g'],'ㄲ':['','kk'],'ㄳ':['k','s'],'ㄴ':['','n'],'ㄵ':['n','j'],'ㄶ':['','n'],'ㄷ':['','d'],'ㄹ':['','r'],'ㄺ':['l','g'],'ㄻ':['l','m'],'ㄼ':['l','b'],'ㄽ':['l','s'],'ㄾ':['l','t'],'ㄿ':['l','p'],'ㅀ':['','r'],'ㅁ':['','m'],'ㅂ':['','b'],'ㅄ':['p','s'],'ㅅ':['','s'],'ㅆ':['','ss'],'ㅇ':['ng',''],'ㅈ':['','j'],'ㅊ':['','ch'],'ㅋ':['','k'],'ㅌ':['','t'],'ㅍ':['','p'],'ㅎ':['','']};
function word(w, nounH){
  const s=[...w].map(c=>{const k=c.charCodeAt(0)-0xAC00; if(k<0||k>11171) return null; return {i:Math.floor(k/588),v:Math.floor(k%588/28),f:FIN[k%28]};});
  if(s.some(x=>!x)) return null;
  let out='';
  for(let n=0;n<s.length;n++){
    const c=s[n], nx=s[n+1];
    let ini=INI[c.i];
    if(c.carry!==undefined) ini=c.carry;
    out+=ini+VOW[c.v];
    if(!c.f) continue;
    if(!nx){ out+=REP[c.f]; continue; }
    const I=INI[nx.i];
    if(I===''){ // liaison
      let [stay,move]=LIA[c.f];
      const iv=VOW[nx.v];
      if((c.f==='ㄷ')&&iv==='i') move='j';
      if((c.f==='ㅌ'||c.f==='ㄾ')&&(iv==='i'||iv==='yeo')) move='ch';
      out+=stay; nx.carry=move; continue;
    }
    let r=REP[c.f];
    const hfin=c.f==='ㅎ'||c.f==='ㄶ'||c.f==='ㅀ';
    if(hfin){
      const base=c.f==='ㅎ'?'':(c.f==='ㄶ'?'n':'l');
      if(I==='g'){out+=base;nx.carry='k';continue;}
      if(I==='d'){out+=base;nx.carry='t';continue;}
      if(I==='j'){out+=base;nx.carry='ch';continue;}
      if(I==='s'){out+=base;continue;}
      if(I==='n'){out+=(c.f==='ㅎ'?'n':base);if(c.f==='ㅀ')nx.carry='l';continue;}
      r=c.f==='ㅎ'?'t':base;
    }
    if(I==='h'&&['k','t','p'].includes(r)){
      if(nounH){out+=r;continue;}
      if(c.f==='ㄷ'&&VOW[nx.v]==='i'){nx.carry='ch';continue;}
      const asp={k:'k',t:(c.f==='ㅈ'||c.f==='ㄵ')?'ch':'t',p:'p'}[r];
      // clusters keep their first part
      const pre={'ㄺ':'l','ㄼ':'l','ㄵ':'n'}[c.f]||'';
      out+=pre; nx.carry=asp; continue;
    }
    if(I==='n'||I==='m'){ if(r==='k')r='ng'; else if(r==='t')r='n'; else if(r==='p')r='m'; if(r==='l'&&I==='n'){nx.carry='l';} out+=r; continue; }
    if(I==='r'){
      if(r==='k'){out+='ng';nx.carry='n';} else if(r==='t'){out+='n';nx.carry='n';} else if(r==='p'){out+='m';nx.carry='n';}
      else if(r==='m'||r==='ng'){out+=r;nx.carry='n';}
      else if(r==='n'){out+='l';nx.carry='l';}
      else {out+='l';nx.carry='l';}
      continue;
    }
    out+=r;
  }
  return out;
}
const rr=(lemma,nounH)=>lemma.split(/\s+/).map(w=>word(w,nounH)).join(' ');
module.exports={rr};
if(require.main===module){
  const path=require('path');
  const v=require(path.join(__dirname,'..','data','vocab.json')).entries;
  const accepted=require('./rom-accepted.json');
  const norm=s=>s.replace(/[-']/g,'');
  const bad=[];
  for(const e of v){
    if(!/^[가-힣 ]+$/.test(e.lemma)){ if(accepted[e.id]!==e.rom) bad.push([e.id,e.lemma,e.rom,'(lemma is not all Hangul)']); continue; }
    const a=rr(e.lemma,false), b=rr(e.lemma,true);
    if(norm(e.rom)!==a&&norm(e.rom)!==b&&accepted[e.id]!==e.rom) bad.push([e.id,e.lemma,e.rom,'expected '+a+(a!==b?' or '+b:'')]);
  }
  for(const x of bad) console.log(x.join('	'));
  console.log(v.length+' romanisations checked, '+bad.length+' to look at');
  process.exit(bad.length?1:0);
}
