import type { ScheduleItem } from "@/lib/types";
import type { TemplateId } from "@/lib/event-design";
import { Heading } from "./Heading";
import { Curtain } from "./Curtain";
import { FrameLines, Vine } from "./ornaments";

export function EventProgramme({ items, template }: { items: ScheduleItem[]; template: TemplateId }) {
  if (!items.length) return null;
  const title = "Order of events";

  if (template === "velvet") {
    return (
      <section id="programme" className="ev-sec ev-acts" data-acts style={{ "--acts": items.length } as React.CSSProperties}>
        <div className="ev-acts-pin">
          <span className="ev-beam ev-beam-c" />
          <Curtain side="l" className="ev-tieback ev-tieback-l" />
          <Curtain side="r" className="ev-tieback ev-tieback-r" />
          <Heading>{title}</Heading>
          <ol className="ev-acts-track" data-acts-track>
            {items.map((it) => (
              <li key={it.id} className="ev-act">
                <time>{it.timeLabel}</time>
                <h3>{it.title}</h3>
                <p>{it.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  if (template === "carnival") {
    return (
      <section id="programme" className="ev-sec">
        <div className="ev-wrap ev-narrow">
          <Heading>{title}</Heading>
          <ol className="ev-stack">
            {items.map((it, i) => (
              <li key={it.id} style={{ "--i": i } as React.CSSProperties} data-tone={i % 3}>
                <time>{it.timeLabel}</time>
                <div>
                  <h3>{it.title}</h3>
                  <p>{it.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  if (template === "mihrab") {
    return (
      <section id="programme" className="ev-sec">
        <div className="ev-wrap">
          <Heading>{title}</Heading>
          <ol className="ev-arches">
            {items.map((it) => (
              <li key={it.id} data-reveal>
                <FrameLines className="ev-arches-line" />
                <time>{it.timeLabel}</time>
                <h3>{it.title}</h3>
                <p>{it.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section id="programme" className="ev-sec">
      <div className="ev-wrap">
        <Heading>{title}</Heading>
        <ol className={`ev-line ev-line-${template}`} data-line>
          {template === "garden" ? (
            <div className="ev-line-vine" aria-hidden="true">
              <Vine length={Math.max(420, items.length * 190)} seed={2} />
            </div>
          ) : (
            <span className="ev-thread" aria-hidden="true">
              <i data-thread />
            </span>
          )}
          {items.map((it) => (
            <li key={it.id} data-reveal>
              <time>{it.timeLabel}</time>
              <div>
                <h3>{it.title}</h3>
                <p>{it.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
