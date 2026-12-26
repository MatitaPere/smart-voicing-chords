import { createTabMeasureId, STRING_LABELS, type TabMeasure } from "@/data/tab";

export const techniques = {h:"Hammer-on", p:"Pull-off", "/":"Slide up", "\\":"Slide down", b:"Bend", "~":"Vibrato"};
export type Technique = keyof typeof techniques;

export function tabText(bars:TabMeasure[]) {
  return STRING_LABELS.map((name,s)=>name+"|"+bars.map(bar=>
    bar.grid[s].map((f,c)=>((f===null?"":String(f))+(bar.notes?.[s+":"+c]?.mark||"")).padEnd(4,"-")).join("")
  ).join("|")+"|").join("\n");
}

// Aligned six-string ASCII has no universal rhythmic unit. Retain aligned
// attacks, scaling each bar to the selected grid and rejecting collisions.
export function readTab(text:string,cols:number):TabMeasure[] {
  const lines=text.trim().split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if (!lines.length || lines.length%6) throw Error("Paste six lines per system, high e first.");
  const result:TabMeasure[]=[];
  for(let i=0;i<lines.length;i+=6) {
    const rows=lines.slice(i,i+6).map((line,s)=>{
      const match=line.match(/^([eBGDAE]?)\s*\|?(.*)$/);
      if (match[1] && match[1].toLowerCase()!==STRING_LABELS[s].toLowerCase()) throw Error("Use standard tuning, high e first.");
      return match[2].replace(/\|$/,"").split("|");
    });
    if (rows.some(r=>r.length!==rows[0].length)) throw Error("Align bar lines across all six strings.");
    for(let j=0;j<rows[0].length;j++) {
      const width=rows[0][j].length;
      const notes:TabMeasure["notes"]={};
      const grid=rows.map((row,s)=>{
        const part=row[j];
        if(!width || part.length!==width) throw Error("All six strings must have the same width per bar.");
        const values:(number|null)[]=Array(cols).fill(null);
        const pattern=/(\d+)([hp/b~\\]?)/g;
        if (part.replace(pattern,"").replace(/[- ]/g,"")) throw Error("Unsupported TAB symbol. Use frets 0–24, h p / \\ b ~ or dashes.");
        for (const m of part.matchAll(pattern)) {
          const c=Math.floor(m.index*cols/width);
          if (+m[1]>24) throw Error("Fret must be between 0 and 24.");
          if (values[c]!==null) throw Error("Notes overlap. Choose a finer grid.");
          values[c]=+m[1];
          if(m[2]) notes[s+":"+c]={mark:m[2] as Technique};
        }
        return values;
      });
      result.push({id:createTabMeasureId(),grid,notes});
    }
  }
  return result;
}
