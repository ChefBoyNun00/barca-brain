import { licenceUrl } from "@/domain/licence";

/** A photo's licence, linked to its full text. Creative Commons asks for that link. */
export function Licence({ name, url = licenceUrl(name) }: { name: string; url?: string | null }) {
  if (!url) return <>{name}</>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {name}
    </a>
  );
}
