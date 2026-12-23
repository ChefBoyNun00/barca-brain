import type { CSSProperties } from "react";
import { SITE_NAME, SITE_SLOGAN } from "@/config/site";
import { CREST_PARTS } from "./crest/parts";

const picture = (src: string, layer: number) =>
  ({ backgroundImage: `url(${src})`, "--layer": layer }) as CSSProperties;

/**
 * The crest in four solid parts, its lights, the name and the slogan. Each part is a stack of still
 * pictures; the graphics chip moves them, so the motion stays smooth while the page is being built.
 * All movement is in premium.css (.crest-build).
 */
export function LoaderStage() {
  return (
    <span className="loader-stage" lang="ca" dir="ltr" aria-hidden="true">
      <span className="loader-lights" />
      <span className="crest-build">
        <span className="crest-scene">
          <span className="crest-sway">
            <span className="crest-group">
              {CREST_PARTS.map(({ name, face, edge, layers }) => (
                <span key={name} className="crest-part" data-part={name}>
                  <span className="crest-solid">
                    {Array.from({ length: layers }, (_, i) => (
                      <span key={i} className="crest-layer" style={picture(edge.src, layers - i)} />
                    ))}
                    <span className="crest-layer" style={picture(face.src, 0)} />
                  </span>
                </span>
              ))}
            </span>
          </span>
        </span>
      </span>
      <span className="loader-name">{SITE_NAME}</span>
      <span className="loader-slogan">{SITE_SLOGAN}</span>
    </span>
  );
}
