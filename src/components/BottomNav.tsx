import { Link, useLocation } from "react-router-dom";
import { House, Guitar, Library, Folder } from "lucide-react";

const tabs = [
  { url: "/", label: "Home", icon: House, paths: ["guide"] },
  { url: "/preview/guitar", label: "Chords", icon: Guitar, paths: ["guitar","piano","engine"] },
  { url: "/preview/theory", label: "Theory", icon: Library, paths: ["scales","caged","progressions"] },
  { url: "/preview/workspace", label: "Workspace", icon: Folder, paths: ["songs","tab"] },
];

export default function BottomNav() {
  const path = useLocation().pathname.slice(1);
  if (!tabs.some(tab=>tab.paths.includes(path))) return null;
  return <nav id="bottom-nav" className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border print:hidden">
    <div className="max-w-lg mx-auto flex">
      {tabs.map(({url,icon: Icon,label,paths})=>
        <Link key={url} to={url} data-tour={paths.includes(path)?"nav-"+path:undefined}
          className={"flex-1 flex flex-col items-center gap-1 py-3 text-xs font-semibold "+(paths.includes(path)?"text-primary":"text-muted-foreground")}>
          <Icon size={19}/>{label}
        </Link>)}
    </div>
  </nav>;
}
