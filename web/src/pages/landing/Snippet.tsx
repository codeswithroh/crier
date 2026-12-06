import { CopyButton } from "../../components/CopyButton.tsx";
import { net } from "../../lib/chain.ts";

const CODE = `import "${net.crier}"

crier.Notify(cross(cur), poster, "action",
    "Quest #4 was claimed", "",
    "/r/you/quests$help&func=Approve&id=4")`;

const S = "text-[#B5E3C8]"; // string literal colour

export function Snippet() {
  return (
    <div className="overflow-hidden rounded-2xl bg-ink shadow-pop">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-2 font-mono text-[11px] text-white/45">your_realm.gno</span>
        </div>
        <CopyButton text={CODE} className="text-white/70 hover:bg-white/10 hover:text-white" />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-[#EDEBE6]">
        <span className="text-[#F0A08C]">import</span> <span className={S}>"{net.crier}"</span>
        {"\n\n"}
        crier.<span className="text-white">Notify</span>(cross(cur), poster, <span className={S}>"action"</span>,
        {"\n    "}
        <span className={S}>"Quest #4 was claimed"</span>, <span className={S}>""</span>,
        {"\n    "}
        <span className={S}>"/r/you/quests$help&func=Approve&id=4"</span>)
      </pre>
    </div>
  );
}
