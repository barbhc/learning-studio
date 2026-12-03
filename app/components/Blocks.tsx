import type { BlockView, DeskView, NumberedSource } from "../../core/view.ts";
import { Claims } from "./Claim.tsx";
import { ReadingDesk, type DeskProps } from "./ReadingDesk.tsx";

/** The block registry: a lesson can name no block that is not here. */
export function BlockView({ block, desk, sources }: { block: BlockView; desk?: Omit<DeskProps, "block">; sources: NumberedSource[] }) {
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
  }
}
