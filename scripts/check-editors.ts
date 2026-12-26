// Bundle with esbuild --platform=node --bundle before running with node --test.
import test from "node:test";
import assert from "node:assert/strict";
import { parseChart, shiftChart } from "../src/lib/quickEntry";
import { findSymbol, normalizeSymbol, shiftSymbol } from "../src/lib/chordNames";
import { detectChordFromPositions, positionsToMidi } from "../src/lib/chordDetection";
import { allChords, rootNotes } from "../src/data/chords";
import { readTab, tabText } from "../src/lib/tabText";
import { createEmptyTabMeasure } from "../src/data/tab";

test("cifra keeps words and uses explicit bars before grouping",()=>{
  const c=parseChart("[Verso]\nC       G/B\n  A line of words\n[Refrão]\n| F | C/E Dm | % |",4,2);
  assert.deepEqual(c.errors,[]);
  assert.equal(c.count,4);
  assert.equal(c.sections[0].lyrics,"  A line of words");
  assert.equal(c.sections[1].type,"chorus");
  assert.deepEqual(c.sheet.rows[1].measures[1].chords.map(c=>c.beat),[0,2]);
  assert.equal(c.sheet.rows[1].measures[2].isRepeat,true);
  assert.equal(c.sections[1].chords.at(-1)?.label,"Dm");
});
test("invalid repeats, overflow and unknown notation",()=>{
  assert.ok(parseChart("| % |",4).errors.length);
  assert.ok(parseChart("| C D E |",2).errors.length);
  assert.ok(parseChart("| H7 |",4).errors.length);
  assert.deepEqual(parseChart("| Cmaj13#11 |",4).missing,["Cmaj13#11"]);
});
test("inversions preserve the actual lowest pitch",()=>{
  for(const label of ["C/E","G/B","D/F#","Am/G","C/G","F/A","Bb/D"]) {
    const chord=findSymbol(label,allChords);
    assert.ok(chord?.voicings.length,label);
    for(const v of chord.voicings) {
      assert.equal(Math.min(...positionsToMidi(v.positions))%12,rootNotes.indexOf(label.split("/")[1]));
    }
  }
});
test("transpose bass, preserve lyrics and distinguish 6/9",()=>{
  assert.equal(normalizeSymbol("B♭7M"),"Bbmaj7");
  assert.equal(shiftSymbol("D/F#",2),"E/G#");
  assert.equal(shiftSymbol("C6/9",2),"D6/9");
  assert.equal(shiftChart("[A]\nG/B    C\nA line for testing",1),"[A]\nAb/C   C#\nA line for testing");
});
test("custom detection handles missing perfect fifth and inversion",()=>{
  assert.ok(detectChordFromPositions([-1,5,3,5,5,-1]).some(c=>c.label==="Dm9"));
  assert.ok(detectChordFromPositions([0,3,2,0,1,0]).some(c=>c.label==="C/E"));
});
test("ASCII round trip and rejection of overlapping notes",()=>{
  const m=createEmptyTabMeasure("eighth",4);
  m.grid[0][2]=12;m.grid[1][2]=0;m.grid[4][7]=24;
  m.notes={"0:2":{mark:"h"}};
  const bars=readTab(tabText([m,m]),8);
  assert.equal(bars.length,2);
  assert.deepEqual(bars[1].grid,m.grid);
  assert.deepEqual(bars[0].notes,m.notes);
  assert.throws(()=>readTab(Array(6).fill("|2-3-----|").join("\n"),2));
});

test("slash chords keep all triad and seventh tones in addition to the bass",()=>{
  const intervals: Record<string,number[]> = {
    major:[0,4,7], minor:[0,3,7], m7:[0,3,7,10], maj7:[0,4,7,11], "7":[0,4,7,10],
  };
  for(const c of allChords) {
    if(!intervals[c.suffix]) continue;
    for(const bass of rootNotes) {
      const expected = intervals[c.suffix].map(i=>(i+rootNotes.indexOf(c.key))%12);
      expected.push(rootNotes.indexOf(bass));
      const result = findSymbol(c.label+"/"+bass,allChords);
      if(expected.slice(0,-1).includes(rootNotes.indexOf(bass))) assert.ok(result,c.label+"/"+bass);
      for(const v of result?.voicings??[]) {
        assert.deepEqual(new Set(positionsToMidi(v.positions).map(n=>n%12)),new Set(expected));
      }
    }
  }
});
