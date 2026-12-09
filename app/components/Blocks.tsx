import type { BlockView, DeskView, NumberedSource, PathView, SorterView, WhatIfView } from "../../core/view.ts";
import { ArgumentMap, FactCheck, Highlights, Primer } from "./BookBlocks.tsx";
import { Claims } from "./Claim.tsx";
import { Facts, SystemPicture, WhatIf, WorkingModel } from "./MechanismBlocks.tsx";
import { ReadingDesk, type DeskProps } from "./ReadingDesk.tsx";
import { Practice, TileTray, WorkedExample } from "./SkillBlocks.tsx";
import { BeatReader, Cast, Compare, Debate, PathStrip, Sequence, Sorter, Timeline, type Live } from "./StoryBlocks.tsx";

/** The block registry: a lesson can name no block that is not here. */
export function BlockView({
  block,
  desk,
  sources,
  live,
  path,
}: {
  block: BlockView;
  desk?: Omit<DeskProps, "block">;
  sources: NumberedSource[];
  live?: Live;
  path?: PathView;
}) {
  switch (block.block) {
    case "Claims": {
      const body = <Claims claims={block.props.claims} />;
      if (block.props.folded)
        return (
          <details className="card fold" id={block.id}>
            <summary>{block.props.heading ?? "More"}</summary>
            {body}
          </details>
        );
      return (
        <div className="card stack-s" id={block.id}>
          {block.props.heading && <h3>{block.props.heading}</h3>}
          {body}
        </div>
      );
    }
    case "Moves":
      return (
        <div className="moves" id={block.id}>
          {block.props.moves.map((m, i) => (
            <div className="move" key={m.name}>
              <span className="micro">Move {i + 1}</span>
              <h3>{m.name}</h3>
              <p className="small">{m.text}</p>
            </div>
          ))}
        </div>
      );
    case "Video": {
      const s = sources.find((x) => x.id === block.props.source);
      if (!s) return null;
      return (
        <a className="vid card" id={block.id} href={s.url} target="_blank" rel="noopener noreferrer">
          <strong>
            {block.props.title} ({block.props.length})
          </strong>
          <span className="small">{block.props.what}</span>
        </a>
      );
    }
    case "ReadingDesk":
      return desk ? <ReadingDesk block={block as DeskView} {...desk} /> : null;
    case "PathStrip":
      return path ? <PathStrip path={path} heading={block.props.heading} /> : null;
    case "BeatReader":
      return <BeatReader block={block} live={live} />;
    case "Cast":
      return <Cast block={block} />;
    case "Compare":
      return <Compare block={block} />;
    case "Debate":
      return <Debate block={block} live={live} />;
    case "Sorter":
      return <Sorter block={block as SorterView} live={live} />;
    case "Timeline":
      return <Timeline block={block} />;
    case "Sequence":
      return <Sequence block={block} />;
    case "SystemPicture":
      return <SystemPicture block={block} live={live} />;
    case "WorkingModel":
      return <WorkingModel block={block} />;
    case "WhatIf":
      return <WhatIf block={block as WhatIfView} live={live} />;
    case "Facts":
      return <Facts block={block} />;
    case "TileTray":
      return <TileTray block={block} />;
    case "WorkedExample":
      return <WorkedExample block={block} />;
    case "Practice":
      return <Practice block={block} live={live} />;
    case "Primer":
      return <Primer block={block} />;
    case "ArgumentMap":
      return <ArgumentMap block={block} />;
    case "Highlights":
      return <Highlights block={block} />;
    case "FactCheck":
      return <FactCheck block={block} />;
  }
}
