import React, { useLayoutEffect, useRef, useState } from 'react';

/**
 * Moldura das janelas do Sistema, desenhada em SVG no tamanho exato da caixa:
 *  - contorno externo com cantos chanfrados e brilho;
 *  - "abas" nos quatro cantos e barras mais grossas no centro de cada borda;
 *  - filete interno mais fino (a janela dentro da janela).
 * Fica por cima do conteúdo, sem capturar toques. O contêiner precisa ser `relative`.
 */
export const SystemFrame: React.FC<{ className?: string; chamfer?: number }> = ({ className = '', chamfer = 14 }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const w = size?.w || 0;
  const h = size?.h || 0;
  const ready = w > 40 && h > 40;
  const c = Math.min(chamfer, w / 6, h / 6);
  const o = 1.5; // recuo do contorno externo
  const i = 7; // recuo do filete interno
  const ci = Math.max(4, c - 5);

  const chamferPath = (inset: number, cut: number) =>
    `M${inset + cut},${inset} H${w - inset - cut} L${w - inset},${inset + cut} V${h - inset - cut} L${w - inset - cut},${h - inset} H${inset + cut} L${inset},${h - inset - cut} V${inset + cut} Z`;

  // Barras de destaque no centro das bordas (mais grossas, como na moldura do anime)
  const barW = Math.min(w * 0.36, 180);
  const barH = Math.min(h * 0.3, 90);
  const tab = Math.min(18, c + 6);

  return (
    <svg ref={ref} className={`sys-frame ${className}`} width={w} height={h} aria-hidden="true">
      {ready && (
        <>
          <path d={chamferPath(o, c)} className="sys-frame-outer" />
          <path d={chamferPath(i, ci)} className="sys-frame-inner" />
          {/* Barras centrais */}
          <path d={`M${(w - barW) / 2},${o} H${(w + barW) / 2}`} className="sys-frame-bar" />
          <path d={`M${(w - barW) / 2},${h - o} H${(w + barW) / 2}`} className="sys-frame-bar" />
          <path d={`M${o},${(h - barH) / 2} V${(h + barH) / 2}`} className="sys-frame-bar" />
          <path d={`M${w - o},${(h - barH) / 2} V${(h + barH) / 2}`} className="sys-frame-bar" />
          {/* Abas nos cantos: um degrau que sai da moldura */}
          <path d={`M${o + c + tab},${o} H${o + c} L${o},${o + c} V${o + c + tab}`} className="sys-frame-corner" />
          <path d={`M${w - o - c - tab},${o} H${w - o - c} L${w - o},${o + c} V${o + c + tab}`} className="sys-frame-corner" />
          <path d={`M${o + c + tab},${h - o} H${o + c} L${o},${h - o - c} V${h - o - c - tab}`} className="sys-frame-corner" />
          <path d={`M${w - o - c - tab},${h - o} H${w - o - c} L${w - o},${h - o - c} V${h - o - c - tab}`} className="sys-frame-corner" />
        </>
      )}
    </svg>
  );
};
