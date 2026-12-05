import React, { useState } from 'react';
import { Check, Lock, Shield } from 'lucide-react';
import { useUserStore, SHIELD_SCROLL_PRICE } from '../../state/useUserStore';
import { COSMETICS, Cosmetic, RANK_AURAS } from '../../core/cosmetics';
import { getRankIdFromLevel } from '../../core/xpEngine';
import { getTodayString, getWeekKey } from '../../core/dateUtils';
import { SectionHeader, SystemWindow } from '../ui/kit';
import { HunterAvatar, useHunterLook } from '../ui/HunterLook';

/**
 * Loja do Sistema: só o que tem uso.
 *  - Aparência: auras e molduras que todo mundo vê no seu avatar.
 *  - Proteção: o Selo de Proteção (+1 escudo na semana).
 */
export const ShopPanel: React.FC = () => {
  const profile = useUserStore((s) => s.profile);
  const { buyCosmetic, setAppearance, buyShieldScroll } = useUserStore();
  const { aura, frame, owned } = useHunterLook();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const rankAura = RANK_AURAS[profile.currentRankId] || RANK_AURAS[getRankIdFromLevel(profile.level)];
  const shieldBoughtThisWeek = profile.extraShieldWeeks.includes(getWeekKey(getTodayString()));

  const feedback = (ok: boolean, text: string) => {
    setMessage({ ok, text });
    setTimeout(() => setMessage(null), 3500);
  };

  const act = (c: Cosmetic) => {
    if (owned(c)) {
      setAppearance(c.kind === 'aura' ? { aura: c.id } : { frame: c.id });
      return feedback(true, `${c.name} em uso.`);
    }
    if (!c.price) return;
    const r = buyCosmetic(c.id);
    feedback(r.success, r.success ? `${c.name} comprada e em uso.` : r.reason || 'Não foi possível comprar.');
  };

  const Item: React.FC<{ c: Cosmetic }> = ({ c }) => {
    const has = owned(c);
    const inUse = c.kind === 'aura' ? aura.id === c.id : frame?.id === c.id;
    return (
      <button
        type="button"
        onClick={() => act(c)}
        disabled={!has && !c.price}
        className={`text-left rounded-md border p-3 transition-colors disabled:opacity-50 ${
          inUse ? 'border-accent bg-accent/10' : 'border-line hover:border-accent/60'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`w-9 h-9 shrink-0 ${c.kind === 'aura' ? 'rounded-full' : 'rounded-lg border-2'}`}
            style={
              c.kind === 'aura'
                ? { background: `radial-gradient(circle, ${c.color}, transparent 70%)`, boxShadow: `0 0 14px ${c.color}` }
                : { borderColor: c.color, boxShadow: `0 0 10px -3px ${c.color}` }
            }
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-ink leading-tight">{c.name}</div>
            <div className="text-[11px] mt-0.5">
              {inUse ? (
                <span className="text-accent font-semibold">Em uso</span>
              ) : has ? (
                <span className="text-ok font-semibold">Usar</span>
              ) : c.streak ? (
                <span className="text-ink3 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> {c.streak} dias seguidos
                </span>
              ) : (
                <span className="text-gold font-bold tabular">{c.price?.toLocaleString('pt-BR')} Ouro</span>
              )}
            </div>
          </div>
        </div>
        <p className="text-[11px] text-ink2 mt-2 leading-snug">{c.description}</p>
      </button>
    );
  };

  const auras = COSMETICS.filter((c) => c.kind === 'aura');
  const frames = COSMETICS.filter((c) => c.kind === 'frame');

  return (
    <div className="space-y-6">
      <SystemWindow tone="gold" title="Loja do Sistema" bodyClassName="p-5 pt-4">
        <div className="flex items-center gap-4">
          <HunterAvatar size={64} />
          <div className="min-w-0 flex-1">
            <div className="t-label">Seu Ouro</div>
            <div className="t-num text-[32px] text-gold mt-1">{(profile.ryo || 0).toLocaleString('pt-BR')}</div>
            <div className="text-[12px] text-ink2 mt-1 truncate">
              {aura.name}
              {frame ? ` · ${frame.name}` : ''}
            </div>
          </div>
        </div>
        {message && <p className={`text-[12.5px] mt-3 ${message.ok ? 'text-ok' : 'text-danger'}`}>{message.text}</p>}
      </SystemWindow>

      <section>
        <SectionHeader title="Aura" meta="a força cresce com o rank" />
        <div className="grid grid-cols-2 gap-2.5 mt-2">
          <button
            type="button"
            onClick={() => {
              setAppearance({ aura: '' });
              feedback(true, 'Aura do rank em uso.');
            }}
            className={`text-left rounded-md border p-3 ${aura.id === 'rank' ? 'border-accent bg-accent/10' : 'border-line hover:border-accent/60'}`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 shrink-0 rounded-full"
                style={{ background: `radial-gradient(circle, ${rankAura.color}, transparent 70%)`, boxShadow: `0 0 14px ${rankAura.color}` }}
                aria-hidden="true"
              />
              <div>
                <div className="text-[13px] font-bold text-ink leading-tight">{rankAura.name}</div>
                <div className="text-[11px] mt-0.5 text-accent font-semibold">{aura.id === 'rank' ? 'Em uso' : 'Usar'}</div>
              </div>
            </div>
            <p className="text-[11px] text-ink2 mt-2 leading-snug">Muda de cor sozinha a cada rank.</p>
          </button>
          {auras.map((c) => (
            <Item key={c.id} c={c} />
          ))}
        </div>
      </section>

      <section>
        <SectionHeader title="Moldura" meta={`recorde: ${profile.bestStreak || 0} dias`} />
        <div className="grid grid-cols-2 gap-2.5 mt-2">
          {frames.map((c) => (
            <Item key={c.id} c={c} />
          ))}
        </div>
        {frame && (
          <button
            type="button"
            className="btn btn-ghost btn-sm w-full mt-2.5"
            onClick={() => {
              setAppearance({ frame: 'none' });
              feedback(true, 'Sem moldura.');
            }}
          >
            Usar sem moldura
          </button>
        )}
      </section>

      <section>
        <SectionHeader title="Proteção" />
        <div className="card mt-2 p-4 flex items-center gap-3">
          <Shield className="w-8 h-8 text-arcane shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-bold text-ink">Selo de Proteção</div>
            <p className="text-[12px] text-ink2 mt-0.5 leading-snug">
              +1 escudo nesta semana: um dia perdido não quebra a sequência. 1 por semana, fora do Modo Elite.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-gold btn-sm shrink-0"
            disabled={shieldBoughtThisWeek || profile.isHardModeEnabled}
            onClick={() => {
              const r = buyShieldScroll();
              feedback(r.success, r.success ? 'Selo de Proteção ativo nesta semana.' : r.reason || 'Não foi possível comprar.');
            }}
          >
            {shieldBoughtThisWeek ? (
              <>
                <Check className="w-4 h-4" /> Ativo
              </>
            ) : (
              `${SHIELD_SCROLL_PRICE} Ouro`
            )}
          </button>
        </div>
      </section>

      <p className="text-[12px] text-ink3 leading-snug">
        Ouro vem das missões, da missão diária, do portão da semana e de cada nível novo. Relíquias que você já tinha equipadas continuam
        valendo.
      </p>
    </div>
  );
};
