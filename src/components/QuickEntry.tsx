import { useMemo, useState } from "react";
import { parseChart } from "@/lib/quickEntry";
import type { Song } from "@/data/songs";

export default function QuickEntry({ song, onApply, onCancel }: {
  song: Song;
  onApply: (changes: Partial<Song>)=>void;
  onCancel: ()=>void;
}) {
  const [text,setText] = useState(song.chartSource?.text ?? "");
  const beats = song.meter?.beatsPerMeasure ?? 4;
  const [group,setGroup] = useState(song.chartSource?.group ?? 1);
  const perBar = Math.min(group,beats);
  const result = useMemo(()=>parseChart(text,beats,perBar),[text,beats,perBar]);
  const replacing = !!(song.sections.length || song.leadSheet?.rows.some(r=>r.measures.some(m=>m.chords.length)));
  function apply() {
    if (replacing && !window.confirm("Replace both sections and lead sheet with this text? Manual edits in those views will be lost.")) return;
    onApply({sections:result.sections,leadSheet:result.sheet,chartSource:{text,group:perBar},
      songKey:result.sections.flatMap(s=>s.chords)[0]?.chordKey});
  }
  return <section className="mb-5 p-4 bg-card rounded-2xl space-y-3 text-sm">
    <h2 className="font-bold text-lg">Quick Entry</h2>
    <p>Paste chords above lyrics or type a chart. Use <code>[Verse]</code> or <code>[Chorus]</code> for sections and <code>%</code> to repeat the previous bar.</p>
    <div className="rounded-xl bg-background p-3 space-y-1">
      <p className="font-semibold">Different numbers of chords per bar?</p>
      <p>Use <code className="font-bold text-primary">|</code> to separate bars. This example has 2 chords, then 3, then 1.</p>
      <code className="block text-base text-primary">| C G | A B C | D |</code>
      <details>
        <summary className="cursor-pointer py-2 font-medium">How do I read the beat numbers?</summary>
        <p>The small number before each chord shows its starting beat. In 4/4, C and G start on beats 1 and 3. In the next bar, A, B and C start on beats 1, 2 and 3. D lasts the whole last bar.</p>
      </details>
    </div>
    <textarea aria-label="Chord chart" spellCheck={false} autoFocus wrap="off"
      className="w-full p-3 rounded-xl bg-background font-mono text-base h-48"
      placeholder={"[Verse]\nC       G/B\nYour lyric line\n\n[Chorus]\n| Am7 D7 | G | % |"}
      value={text} onChange={e=>setText(e.target.value)}/>
    <label className="flex items-center gap-2"><span>Chords per bar (only on lines without <code>|</code>)</span>
      <select className="rounded-lg p-2 bg-secondary" value={perBar} onChange={e=>setGroup(+e.target.value)}>
        {Array.from({length:beats},(_,i)=><option key={i}>{i+1}</option>)}
      </select>
    </label>
    {result.inferred && <p>Timing is estimated. Spaces above lyrics do not indicate beats.</p>}
    <div aria-live="polite" className="space-y-2">
      <b>{result.sections.length} sections · {result.count} bars</b>
      <div className="max-h-52 overflow-auto">
        {result.sheet.rows.map(row=><div key={row.id}>
          {row.label && <h3 className="mt-2 font-semibold text-primary">{row.label}</h3>}
          <div className="grid grid-cols-4">{row.measures.map(m=>
            <div key={m.id} className="border-l border-border p-1 break-words">
              {m.isRepeat?"%":m.chords.map(c=><span key={c.beat} className="mr-1"><sup>{c.beat+1}</sup>{c.label} </span>)}
            </div>)}</div>
        </div>)}
      </div>
      {result.errors.map((error,i)=><p role="alert" key={i}>{error}</p>)}
      {!!result.missing.length && <p>Shown as text only, without playback or diagrams — {result.missing.join(", ")}</p>}
    </div>
    <p className="text-xs text-muted-foreground">Original spacing stays in Quick Entry. Lyrics are saved in Sections. Applying rebuilds both views, which you can then edit independently.</p>
    <div className="flex gap-4">
      <button onClick={apply} disabled={!result.count || !!result.errors.length}
        className="rounded-xl px-4 py-3 bg-primary text-primary-foreground font-semibold disabled:opacity-40">Create lead sheet</button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  </section>;
}
