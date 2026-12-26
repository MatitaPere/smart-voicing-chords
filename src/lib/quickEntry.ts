import { createId, type SongSection } from "@/data/songs";
import { createEmptyMeasure, createRowId, type LeadSheet, type LeadSheetMeasure } from "@/data/leadsheet";
import { getAllChordsWithCustom } from "@/data/chords";
import { shiftSymbol, findSymbol, normalizeSymbol } from "./chordNames";

const heading = /^(intro|verse|verso|estrofe|primeira parte|segunda parte|chorus|refr[aã]o|pre-chorus|pr[eé][- ]refr[aã]o|bridge|ponte|solo|interl[uú]dio|interlude|outro|final)(?:\s+\d+)?\s*:?$/i;
function kind(name: string): SongSection["type"] {
  if (/^pr[eé][- ]/i.test(name)) return "pre-chorus";
  if (/^(chorus|refr)/i.test(name)) return "chorus";
  if (/^(bridge|ponte)/i.test(name)) return "bridge";
  if (/^(outro|final)/i.test(name)) return "outro";
  if (/^intro/i.test(name)) return "intro";
  if (/^solo/i.test(name)) return "solo";
  if (/^inter/i.test(name)) return "interlude";
  return "verse";
}
const looksLikeChord = (s:string) => s==="%" || /^[A-G][#b]?(?:(?:m|maj|min|dim|aug|sus|add|alt|no|M|[0-9+#b-]))*(?:\/[A-G][#b]?)?$/.test(normalizeSymbol(s));

export function parseChart(text:string, beats:number, perBar=1) {
  if (!Number.isInteger(perBar) || perBar<1 || perBar>beats) throw Error("Invalid grouping");
  const library = getAllChordsWithCustom();
  const customLabels=new Set(library.filter(c=>c.voicings.some(v=>v.isCustom)).map(c=>c.label));
  const sections: SongSection[] = [];
  const sheet: LeadSheet = { rows:[], measuresPerRow:4 };
  const errors:string[] = [];
  const missing = new Set<string>();
  let section:SongSection | undefined;
  let previous:LeadSheetMeasure | undefined;
  let count=0, inferred=false;
  function begin(label:string) {
    section={id:createId(),type:kind(label),label,chords:[]};
    sections.push(section);
  }
  for (const [i,raw] of text.split(/\r?\n/).entries()) {
    let line=raw.trim();
    if (!line) continue;
    const header=line.match(/^\[([^\]]+)\](?:\s+|$)/);
    if (header || heading.test(line)) {
      begin(header ? header[1] : line.replace(/:$/,""));
      line=header ? line.slice(header[0].length).trim() : "";
      if (!line) continue;
    }
    if (!section) begin("A");
    const tokens=line.split(/\s+/);
    const explicit=line.includes("|");
    const valid=tokens.filter(t=>looksLikeChord(t) || customLabels.has(t));
    if (!explicit && valid.length!==tokens.length) {
      if (valid.length>=2 && valid.length>tokens.length/2)
        errors.push("Line "+(i+1)+" mixes chord symbols and words. Check the spelling or use bar lines.");
      section.lyrics=(section.lyrics?section.lyrics+"\n":"")+raw;
      continue;
    }
    const bars:string[][]=[];
    if (explicit) {
      for (const part of line.replace(/^\|/,"").replace(/\|$/,"").split("|")) {
        if (part.trim()) bars.push(part.trim().split(/\s+/));
      }
    } else {
      inferred=true;
      for (let j=0;j<tokens.length;j+=perBar) bars.push(tokens.slice(j,j+perBar));
    }
    for (const group of bars) {
      const error=(s:string)=>errors.push("Line "+(i+1)+" · "+s);
      if (group.length>beats || (group.includes("%") && (group.length!==1 || !previous))) {
        error("Check the beat count or repeat sign."); continue;
      }
      const measure=createEmptyMeasure();
      if (group[0]==="%") measure.isRepeat=true;
      else {
        for (const [j,label] of group.entries()) {
          const found=findSymbol(label,library);
          const root=normalizeSymbol(label).match(/^[A-G][#b]?/)?.[0];
          if (!found && (!root || !looksLikeChord(label))) { error("Unknown symbol "+label); continue; }
          if (!found) missing.add(label);
          measure.chords.push({label,chordKey:found?.key ?? root,suffix:found?.suffix ?? "text:"+label,
            voicingIndex:0,beat:Math.floor(j*beats/group.length)});
        }
        previous=measure;
      }
      const first=!section.chords.length;
      const last=sheet.rows.at(-1);
      if (first || !last || last.measures.length===4)
        sheet.rows.push({id:createRowId(),label:first?section.label:undefined,measures:[measure]});
      else last.measures.push(measure);
      section.chords.push(...previous!.chords.map(({beat,...ch})=>ch));
      count++;
    }
  }
  return {sections,sheet,errors,missing:[...missing],count,inferred};
}

export function shiftChart(text:string, steps:number) {
  return text.split("\n").map(line=>{
    const body=line.replace(/^\s*\[[^\]]+\]\s*/,"");
    if (!body.trim() || (!body.includes("|") && !body.trim().split(/\s+/).every(looksLikeChord))) return line;
    return line.slice(0,line.length-body.length)+body.replace(/[^\s|]+[ \t]*/g, token=>{
      const shifted=shiftSymbol(token.trimEnd(),steps);
      return shifted.padEnd(Math.max(token.length,shifted.length+Number(/\s$/.test(token))));
    });
  }).join("\n");
}
