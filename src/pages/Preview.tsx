import { findSymbol, normalizeSymbol, slashChord } from "@/lib/chordNames";
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { House, Guitar, Library, Folder, Search, Star, ArrowUpRight, ArrowRight, Piano, Zap, Play, CircleHelp, SlidersHorizontal, ChevronRight, ChevronLeft, AudioLines } from "lucide-react";
import { getAllChordsWithCustom, rootNotes, suffixLabels, type Chord, type ChordVoicing } from "@/data/chords";
import { useFavorites } from "@/hooks/useFavorites";
import { useRecentChords } from "@/hooks/useRecentChords";
import { useChordPlayer } from "@/hooks/useChordPlayer";
import { useAudioSettings } from "@/hooks/useAudioSettings";
import "./Preview.css";

const sections = [
  { name: "Home", icon: House, path: "" },
  { name: "Chords", icon: Guitar, path: "guitar" },
  { name: "Theory", icon: Library, path: "theory" },
  { name: "Workspace", icon: Folder, path: "workspace" },
];
const tools = {
  theory: [["Scales", "scales"], ["CAGED", "caged"], ["Progressions", "progressions"]],
  workspace: [["Songs & lead sheets", "songs"], ["Tab editor", "tab"]],
};
const id = (c: Chord) => c.key + "-" + c.suffix;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const pretty = (s: string) => s.replace(/^([A-G])b/, "$1♭").replace("#", "♯");
function Strings() {
  return <svg className="strings" viewBox="0 0 500 280" aria-hidden="true">
    {range(37).map(i => <path key={i} fill="none" stroke="currentColor" strokeOpacity={0.25+i/60}
      d={`M0 ${200+i*3} C160 ${265-i*8} 235 ${-155+i*16} 535 ${135-i*5}`} />)}
  </svg>;
}

function Diagram({ shape, small = false }: {shape: ChordVoicing; small?: boolean}) {
  const frets = shape.positions.filter(f => f > 0);
  const start = Math.max(...frets) <= 4 ? 1 : Math.min(...frets);
  const rows = Math.max(4, Math.max(...frets) - start + 1);
  const x = (i: number) => 32 + i*30;
  return <svg viewBox={`0 0 214 ${rows*34+46}`} role="img"
    aria-label={shape.positions.map(f => f < 0 ? "mute" : f).join(", ")}>
    <g stroke={small ? "#66716f" : "#596062"}>
      {range(rows+1).map(i => <path key={i} d={`M32 ${30+i*34}h150`} strokeWidth={!i && start===1 ? 5 : 1.5}/>)}
      {range(6).map(i => <path key={i} strokeWidth={2.4-i*.25} d={`M${x(i)} 30v${rows*34}`}/>)}
    </g>
    <g textAnchor="middle" fill="#bbc4c2" fontSize="16">
      {start>1 && <text x="12" y="52">{start}</text>}
      {shape.positions.map((f,i) => f<=0 ?
        <text key={i} x={x(i)} y="18" fontSize="20">{f===0?"○":"×"}</text> :
        <g key={i} transform={`translate(${x(i)} ${47+(f-start)*34})`}>
          <circle r={small?13:12} fill="var(--mint)"/>
          {!small && !!shape.fingers[i] && <text y="5" fontWeight="bold" fill="#142622">{shape.fingers[i]}</text>}
        </g>)}
    </g>
  </svg>;
}

export default function Preview() {
  const location = useLocation();
  const navigate = useNavigate();
  const page = location.pathname.split("/")[2] || "";
  const library = useMemo(getAllChordsWithCustom, []);
  const { favorites, isFavorite, toggleFavorite } = useFavorites();
  const { recent, addRecent } = useRecentChords();
  const { playChord } = useChordPlayer();
  const { settings, setAudioSettings } = useAudioSettings();
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(false);
  const [sound, setSound] = useState(false);
  const params = new URLSearchParams(location.search);
  const match = normalizeSymbol(query);
  const chords = [...library];
  const special = match.includes("/") && findSymbol(match,library);
  if (special && !chords.some(c=>id(c)===id(special))) chords.push(special);
  for (const key of new Set([...favorites,...recent.map(r=>r.chordKey+"-"+r.suffix),params.get("chord")])) {
    if (!key?.includes("/") || chords.some(c=>id(c)===key)) continue;
    const [base,bass]=key.split("/");
    const source=library.find(c=>id(c)===base);
    const inversion=source && slashChord(source,bass);
    if (inversion) chords.push(inversion);
  }
  const chord = chords.find(c => id(c)===params.get("chord")) || chords.find(c=>c.label==="Cmaj7")!;
  const index = Number(params.get("v")) || 0;
  const shape = chord.voicings[index] || chord.voicings[0];
  const url = (c: Chord, v=0) => "/preview/guitar?chord="+encodeURIComponent(id(c))+"&v="+v;
  const open = (c: Chord) => {
    setQuery("");
    navigate(url(c));
    window.scrollTo(0,0);
  };

  const matches = chords.filter(c=>c===special || c.label.startsWith(match) || c.label===query.trim() || (c.key+c.suffix).startsWith(match))
    .sort((a,b)=>Number(b===special || b.label===match)-Number(a===special || a.label===match));
  const history = recent.map(r=>chords.find(c=>c.key===r.chordKey && c.suffix===r.suffix)).filter(Boolean);
  const display = saved ? chords.filter(c=>isFavorite(id(c))) : history.length ? history :
    ["Cmaj7","Dm9","G7","Am7"].map(label=>chords.find(c=>c.label===label)!);
  const search = <form onSubmit={e=>{e.preventDefault(); if(matches.length && match) open(matches[0]);}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) setQuery("");}}
    onKeyDown={e=>{if(e.key==="Escape") setQuery("");}}>
    <Search size={20}/><input aria-label="Search guitar chords" value={query} onChange={e=>setQuery(e.target.value)}
      placeholder="Search guitar chords…  e.g. C/E"/>
    <button onMouseDown={e=>e.preventDefault()} aria-label="Open chord" disabled={!match || !matches.length}><ArrowRight size={19}/></button>
    {match && <div className="results">{matches.slice(0,6).map(c=>
      <button type="button" onMouseDown={e=>e.preventDefault()} key={id(c)} onClick={()=>open(c)}>{pretty(c.label)}<ChevronRight size={16}/></button>)}
      {!matches.length && <p>No match. Try Cmaj7 or Dm9.</p>}</div>}
  </form>;
  return <div className="strut">
    <aside>
      <Link className="brand" to="/preview"><AudioLines/>ChordStrut</Link>
      <nav>{sections.map(({name,icon: Icon,path})=>
        <Link key={path} to={path?"/preview/"+path:"/preview"} aria-current={page===path?"page":undefined}>
          <Icon size={19}/>{name}</Link>)}</nav>
      <Link className="guide" to="/guide"><CircleHelp size={18}/>Guide</Link>
    </aside>
    <main>
      <header><span className="mobileBrand"><AudioLines/>ChordStrut</span>
        <span className="crumb">{sections.find(s=>s.path===page)?.name}</span>
        <button aria-expanded={sound} onClick={()=>setSound(!sound)}><SlidersHorizontal size={17}/>Sound</button>
        {sound && <div className="sound">
          <label>Instrument<select value={settings.instrument} onChange={e=>setAudioSettings({instrument:e.target.value as typeof settings.instrument})}>
            {["guitar","piano","organ","pad"].map(k=><option key={k}>{k}</option>)}</select></label>
          <label>Volume<input type="range" min="0" max="1" step=".01" value={settings.volume} onChange={e=>setAudioSettings({volume:+e.target.value})}/></label>
        </div>}
      </header>
      {!page ? <>
        <section className="hero">
          <Strings/><small>Guitar library</small>
          <h1>Find a chord</h1>{search}
          <Link to={url(chord)}>Browse all chords <ArrowRight size={16}/></Link>
        </section>
        <div className="tabs">
          <button aria-pressed={!saved} onClick={()=>setSaved(false)}>{history.length?"Recently played":"Explore chords"}</button>
          <button aria-pressed={saved} onClick={()=>setSaved(true)}><Star size={16}/>Favorites ({favorites.size})</button>
        </div>
        <div className="collection">{display.map(c=><button key={id(c)} onClick={()=>open(c)}>
          <span>{pretty(c.label)}<ArrowUpRight size={17}/></span>
          <Diagram small shape={c.voicings[0]}/>
        </button>)}</div>
        {!display.length && <p>Star a chord in the guitar library to keep it here.</p>}
        <h2>Quick access</h2>
        <div className="quick">
          <Link to="/songs"><Folder/>Songs & lead sheets<ChevronRight/></Link>
          <Link to="/piano"><Piano/>Piano chords<ChevronRight/></Link>
          <Link to="/engine"><Zap/>Voicing engine<ChevronRight/></Link>
        </div>
        <Link className="more smallGuide" to="/guide"><CircleHelp size={16}/>Guide</Link>
      </> : page==="guitar" ? <>
        <div className="heading"><h1>Guitar chords</h1>{search}</div>
        <div className="roots">{rootNotes.map(r=><button key={r} aria-pressed={chord.key===r}
          onClick={()=>open(chords.find(c=>c.key===r && c.suffix===chord.suffix) || chords.find(c=>c.key===r)!)}>{pretty(r)}</button>)}
          <select aria-label="Chord quality" value={id(chord)} onChange={e=>open(chords.find(c=>id(c)===e.target.value)!)}>
            {chords.filter(c=>c.key===chord.key).map(c=><option value={id(c)} key={id(c)}>{suffixLabels[c.suffix]||c.suffix}</option>)}
          </select>
        </div>
        <div className="studio">
          <section className="focus">
            <div className="row"><h2>{pretty(chord.label)}</h2>
              <button aria-label="Favorite chord" aria-pressed={isFavorite(id(chord))} onClick={()=>toggleFavorite(id(chord))}>
                <Star fill={isFavorite(id(chord))?"currentColor":"none"}/></button></div>
            <Diagram shape={shape}/>
            <div className="row"><Link aria-label="Previous voicing" replace to={url(chord,(index+chord.voicings.length-1)%chord.voicings.length)}><ChevronLeft/></Link>
              <small>Voicing {chord.voicings.indexOf(shape)+1} / {chord.voicings.length}</small>
              <Link aria-label="Next voicing" replace to={url(chord,(index+1)%chord.voicings.length)}><ChevronRight/></Link></div>
            <button className="play" onClick={()=>{playChord(shape);addRecent({chordKey:chord.key,suffix:chord.suffix,label:chord.label});}}>
              <Play size={17} fill="currentColor"/>Play chord</button>
          </section>
          <section><h2>Voicings</h2><div className="shapes">
            {chord.voicings.map((v,i)=><Link replace key={i} to={url(chord,i)} aria-current={shape===v?"true":undefined}>
              <Diagram small shape={v}/>{v.isCustom?"Custom":v.name}</Link>)}
          </div></section>
        </div>
        <Link className="more" to="/guitar">Full guitar tools <ArrowUpRight size={16}/></Link>
      </> : <>
        <h1>{sections.find(s=>s.path===page)?.name}</h1>
        <div className="quick">{tools[page]?.map(([name,path])=><Link key={path} to={"/"+path}>{name}<ArrowUpRight/></Link>)}</div>
      </>}
    </main>
  </div>;
}
