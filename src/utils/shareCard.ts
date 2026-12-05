import type { MissionRank } from '../theme/types';

/**
 * Cartão para stories (1080×1920): rank de caçador, ranks por atributo e sequência.
 * Desenhado num canvas, sem servidor. Compartilha pelo menu do aparelho
 * (Web Share com arquivo) ou baixa o PNG quando o aparelho não deixa.
 */

export interface ShareCardData {
  name: string;
  hunterLetter: MissionRank;
  hunterLabel: string;
  hunterColor: string;
  level: number;
  streak: number;
  bestStreak: number;
  attributes: { label: string; letter: MissionRank; color: string; rankColor: string }[];
  /** Linha de destaque no topo (ex.: "Subi para o Rank C em Força"). */
  headline?: string;
  /** Data por extenso, no rodapé. */
  dateLabel: string;
}

const W = 1080;
const H = 1920;
const LETTERS: MissionRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
const FONT = "'Archivo', system-ui, -apple-system, 'Segoe UI', sans-serif";

const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}`;

function spaced(ctx: CanvasRenderingContext2D, px: number) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${px}px`;
}

function hexagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number) {
  let s = size;
  ctx.font = font(weight, s);
  while (ctx.measureText(text).width > maxWidth && s > 20) {
    s -= 2;
    ctx.font = font(weight, s);
  }
}

export async function renderShareCard(data: ShareCardData): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(font(900, 100)), document.fonts.load(font(700, 40)), document.fonts.load(font(500, 30))]);
  } catch {
    /* sem a fonte, usa a do sistema */
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');

  // Fundo
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#08102a');
  bg.addColorStop(0.55, '#050915');
  bg.addColorStop(1, '#020409');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Grade
  ctx.strokeStyle = 'rgba(80,140,255,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  // Brilho atrás do emblema
  const glow = ctx.createRadialGradient(W / 2, 600, 40, W / 2, 600, 520);
  glow.addColorStop(0, `${data.hunterColor}55`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 1200);

  // Moldura do Sistema
  ctx.save();
  ctx.strokeStyle = 'rgba(64,156,255,0.85)';
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(64,156,255,0.8)';
  ctx.shadowBlur = 24;
  roundRect(ctx, 48, 48, W - 96, H - 96, 28);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,210,255,0.95)';
  ctx.lineWidth = 8;
  const c = 70;
  [
    [48, 48, 1, 1],
    [W - 48, 48, -1, 1],
    [48, H - 48, 1, -1],
    [W - 48, H - 48, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * c);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * c, y);
    ctx.stroke();
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Topo
  spaced(ctx, 10);
  ctx.fillStyle = '#58A6FF';
  ctx.font = font(800, 30);
  ctx.fillText('MAKING LEGENDS · O SISTEMA', W / 2, 170);
  spaced(ctx, 2);
  ctx.fillStyle = '#ffffff';
  const headline = (data.headline || 'Status do caçador').toUpperCase();
  fitText(ctx, headline, 900, 56, W - 220);
  ctx.fillText(headline, W / 2, 245);

  // Emblema do rank
  ctx.save();
  ctx.shadowColor = data.hunterColor;
  ctx.shadowBlur = 60;
  ctx.strokeStyle = data.hunterColor;
  ctx.lineWidth = 12;
  hexagon(ctx, W / 2, 600, 240);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = `${data.hunterColor}66`;
  ctx.lineWidth = 3;
  hexagon(ctx, W / 2, 600, 270);
  ctx.stroke();
  ctx.save();
  ctx.fillStyle = data.hunterColor;
  ctx.shadowColor = data.hunterColor;
  ctx.shadowBlur = 40;
  spaced(ctx, 0);
  ctx.font = font(900, 330);
  ctx.textBaseline = 'middle';
  ctx.fillText(data.hunterLetter, W / 2, 615);
  ctx.restore();

  // Nome e rank
  spaced(ctx, 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(900, 70);
  ctx.fillText(data.hunterLabel.toUpperCase(), W / 2, 960);
  spaced(ctx, 1);
  ctx.fillStyle = '#AEB9D6';
  fitText(ctx, `${data.name} · Nível ${data.level}`, 600, 44, W - 220);
  ctx.fillText(`${data.name} · Nível ${data.level}`, W / 2, 1030);

  // Sequência
  ctx.save();
  ctx.fillStyle = 'rgba(245,197,66,0.08)';
  ctx.strokeStyle = 'rgba(245,197,66,0.6)';
  ctx.lineWidth = 3;
  roundRect(ctx, 150, 1090, W - 300, 200, 20);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  spaced(ctx, 8);
  ctx.fillStyle = '#F5C542';
  ctx.font = font(800, 28);
  ctx.fillText('SEQUÊNCIA', W / 2, 1145);
  spaced(ctx, 0);
  ctx.font = font(900, 104);
  ctx.fillText(`${data.streak} ${data.streak === 1 ? 'dia' : 'dias'}`, W / 2, 1255);
  ctx.fillStyle = '#AEB9D6';
  ctx.font = font(500, 28);
  ctx.fillText(`recorde ${data.bestStreak}`, W / 2, 1290 + 40);

  // Atributos
  const top = 1400;
  const rowH = 74;
  ctx.textBaseline = 'middle';
  data.attributes.forEach((attr, i) => {
    const y = top + i * rowH;
    ctx.textAlign = 'left';
    spaced(ctx, 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(800, 34);
    ctx.fillText(attr.label.toUpperCase(), 140, y);

    // Régua E→S
    const idx = LETTERS.indexOf(attr.letter);
    const segW = 58;
    const gap = 8;
    const startX = 470;
    for (let s = 0; s < LETTERS.length; s++) {
      ctx.fillStyle = s <= idx ? attr.color : 'rgba(255,255,255,0.08)';
      roundRect(ctx, startX + s * (segW + gap), y - 9, segW, 18, 6);
      ctx.fill();
    }

    // Selo do rank
    ctx.save();
    ctx.strokeStyle = attr.rankColor;
    ctx.lineWidth = 4;
    ctx.fillStyle = `${attr.rankColor}22`;
    roundRect(ctx, W - 200, y - 30, 60, 60, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'center';
    spaced(ctx, 0);
    ctx.fillStyle = attr.rankColor;
    ctx.font = font(900, 38);
    ctx.fillText(attr.letter, W - 170, y + 2);
  });

  // Rodapé
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  spaced(ctx, 2);
  ctx.fillStyle = '#7F8DB0';
  ctx.font = font(600, 30);
  ctx.fillText(`${data.dateLabel} · making-legends.vercel.app`, W / 2, H - 110);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('falha ao gerar a imagem'))), 'image/png'));
}

/** Abre o menu de compartilhar do aparelho; sem suporte a arquivo, baixa o PNG. */
export async function shareOrDownload(blob: Blob, fileName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Making Legends' });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  downloadBlob(blob, fileName);
  return 'downloaded';
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
