import { parseRoot, getChordToneNames, PIANO_CHORD_FORMULAS } from "./music";
import type { Chord, ChordVoicing } from "@/data/chords";
import { rootNotes } from "@/data/chords";

const aliases: Record<string,string> = {
  Db:"C#", "D#":"Eb", Gb:"F#", "G#":"Ab", "A#":"Bb", "E#":"F", "B#":"C", Cb:"B", Fb:"E",
};
export function standardRoot(note: string) {
  const n = note.replace("♯","#").replace("♭","b").replace(/^[a-g]/, c=>c.toUpperCase());
  return aliases[n] ?? n;
}

export function normalizeSymbol(input: string) {
  return input.trim().replace(/♯/g,"#").replace(/♭/g,"b")
    .replace(/^[a-gA-G][#b]?/, standardRoot)
    .replace(/\/([a-gA-G][#b]?)$/, (_,bass)=>"/"+standardRoot(bass))
    .replace(/[()]/g,"").replace("mmaj7","mMaj7").replace("7M","maj7").replace("M7","maj7").replace("Δ7","maj7")
    .replace("ø7","m7b5").replace("ø","m7b5").replace("°","dim").replace("6/9","69")
    .replace(/min(?=\d|$|\/)/,"m").replace(/maj(?=$|\/)/,"");
}

const tuning = [40,45,50,55,59,64];
function pitches(p: number[]) {
  return p.flatMap((f,i)=>f<0?[]:[tuning[i]+f]);
}

// Keep the upper voices of a library shape. Never substitute a root-position
// chord when the requested bass cannot be played under those voices.
export function slashChord(base: Chord, bass: string): Chord | undefined {
  const pc = rootNotes.indexOf(bass);
  if (pc < 0) return;
  const formula = rootNotes.includes(base.key) && PIANO_CHORD_FORMULAS[base.suffix];
  const tones = formula ? getChordToneNames(base.key,base.suffix) : [];
  const allowed = tones.map(n=>parseRoot(n).pitchClass);
  // A complete triad or seventh must survive. On extended chords,
  // allow the fifth and intermediate extensions to be left out.
  const required = allowed.filter((_,i)=>{
    const degree = formula[i];
    if (formula.length>4 && degree==="5") return false;
    if (degree==="9" && (formula.includes("11") || formula.includes("13"))) return false;
    return !(degree==="11" && formula.includes("13"));
  });
  const choices = new Map<string,ChordVoicing>();
  for (const v of base.voicings) {
    const original = new Set(pitches(v.positions).map(n=>n%12));
    for (let b=0;b<3;b++) {
      for (let f=(pc-tuning[b]%12+12)%12;f<=20;f+=12) {
        const positions = v.positions.map((n,i)=>i<b?-1:i===b?f:n);
        const notes = pitches(positions);
        const frets = positions.filter(n=>n>0);
        if (notes.length<3 || Math.min(...notes)!==tuning[b]+f ||
            Math.max(...frets)-Math.min(...frets)>3 ||
            (allowed.length && notes.some(n=>n%12!==pc && !allowed.includes(n%12))) ||
            (allowed.length ? required : [...original]).some(p=>!notes.some(n=>n%12===p))) continue;
        const low = Math.min(...frets);
        if (frets.length>4 && frets.filter(n=>n!==low).length>3) continue;
        choices.set(positions.join(), {positions, fingers:[0,0,0,0,0,0],
          name: positions.includes(0)?"Open":"Pos "+low, baseFret:Math.max(...frets)<=4?1:low});
      }
    }
  }
  // Some stock shapes put the only root on the lowest string. Replacing
  // that note cannot produce a complete inversion. Search compact grips
  // with one string per required pitch and at most four fretted notes.
  if (!choices.size && required.length) {
    const upper = required.filter(p=>p!==pc);
    if (upper.length<=3) {
      for (let start=0;start<=12 && choices.size<6;start++) {
        const positions = tuning.map(()=>-1);
        function place(string:number, remaining:number[], last:number) {
          if (!remaining.length) {
            const frets=positions.filter(f=>f>0);
            const low=Math.min(...frets);
            choices.set(positions.join(),{positions:[...positions],fingers:[0,0,0,0,0,0],
              name:positions.includes(0)?"Open":"Pos "+low,baseFret:Math.max(...frets)<=4?1:low});
            return;
          }
          if (6-string<remaining.length || choices.size>=6) return;
          for (let f=start;f<=start+3;f++) {
            const midi=tuning[string]+f;
            const pitch=midi%12;
            if (midi<=last || !remaining.includes(pitch) || (last===-1 && pitch!==pc)) continue;
            positions[string]=f;
            place(string+1,remaining.filter(n=>n!==pitch),midi);
            positions[string]=-1;
          }
          place(string+1,remaining,last);
        }
        place(0,[pc,...upper],-1);
      }
    }
  }
  const voicings = [...choices.values()].sort((a,b)=>Math.max(...a.positions)-Math.max(...b.positions));
  const spelling=tones.find(n=>n.length<=2 && standardRoot(n)===bass);
  if (voicings.length) return {...base, label:base.label+"/"+(spelling??bass), suffix:base.suffix+"/"+bass, voicings};
}

export function findSymbol(input: string, library: Chord[]) {
  const symbol = normalizeSymbol(input);
  const exact = library.find(c=>c.label===symbol) ?? library.find(c=>c.label===input.trim());
  if (exact) return exact;
  const slash = symbol.match(/^(.+)\/([A-G][#b]?)$/);
  const base = slash && library.find(c=>c.label===slash[1]);
  return base ? slashChord(base,slash[2]) : undefined;
}

export function shiftSymbol(label: string, steps: number) {
  const root=label.match(/^[a-gA-G][#b♭♯]?/)?.[0];
  if(!root) return label;
  const shift=(n:string)=>rootNotes[(rootNotes.indexOf(standardRoot(n))+steps+12)%12];
  const next=shift(root);
  const letters="CDEFGAB";
  const degree=(n:string)=>letters.indexOf(n[0].toUpperCase());
  const body=label.slice(root.length).replace(/\/([a-gA-G][#b♭♯]?)$/,(_,bass)=>{
    const letter=letters[(degree(next)+degree(bass)-degree(root)+7)%7];
    const pitch=shift(bass);
    const spelled=[letter,letter+"#",letter+"b"].find(n=>standardRoot(n)===pitch);
    return "/"+(spelled??pitch);
  });
  return next+body;
}

export function customIdentity(input:string, library:Chord[]) {
  const label=normalizeSymbol(input);
  const known=library.find(c=>c.label===label);
  if (known) return {key:known.key,suffix:known.suffix,index:known.voicings.length};
  const key=label.match(/^[A-G][#b]?/)?.[0] ?? "custom";
  const suffix=findSymbol(label,library)?.suffix ?? "custom:"+label;
  return {key,suffix,index:0};
}
