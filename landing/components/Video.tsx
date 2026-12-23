'use client';
import { SITE } from '@/lib/config';
import { track } from '@/lib/track';
const embed = (u: string) => { const y = u.match(/(?:youtu\.be\/|v=)([\w-]{11})/); if (y) return `https://www.youtube-nocookie.com/embed/${y[1]}`; const v = u.match(/vimeo\.com\/(\d+)/); return v ? `https://player.vimeo.com/video/${v[1]}` : null; };
export function Video() {
  const u = SITE.videoUrl; if (!u) return null; const e = embed(u);
  return (<section className="secao" id="video"><div className="wrap"><h2>Veja o sistema funcionando</h2>
    <div className="video">{e ? <iframe src={e} title="Apresentação do NO NEGÓCIO O.S." loading="lazy" allowFullScreen onLoad={() => undefined} onMouseEnter={() => undefined} onClick={() => track('video_play')} /> : <video src={u} controls preload="metadata" onPlay={() => track('video_play')} />}</div></div></section>);
}
