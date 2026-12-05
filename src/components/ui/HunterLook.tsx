import React, { useEffect, useMemo } from 'react';
import { useUserStore, rankLevel } from '../../state/useUserStore';
import { AuraStyle, Cosmetic, isCosmeticOwned, purchasedCosmetics, resolveAura, resolveFrame } from '../../core/cosmetics';
import { UserProfile } from '../../core/types';
import { AvatarView, hexToChannels } from './kit';

/** Aura e moldura em uso pelo caçador (já validadas: só o que ele possui). */
export function lookOf(profile: UserProfile): { aura: AuraStyle; frame: Cosmetic | null; owned: (c: Cosmetic) => boolean } {
  const purchased = purchasedCosmetics(profile.grants);
  const owned = (c: Cosmetic) => isCosmeticOwned(c, profile.bestStreak || 0, purchased);
  return {
    aura: resolveAura(rankLevel(profile), profile.avatarConfig.aura, owned),
    frame: resolveFrame(profile.avatarConfig.frame, profile.bestStreak || 0, owned),
    owned,
  };
}

export function useHunterLook() {
  const profile = useUserStore((s) => s.profile);
  return useMemo(() => lookOf(profile), [profile]);
}

/** Publica a cor da aura em `--aura` (usada pelas cenas das missões). */
export function useApplyAura(): void {
  const { aura } = useHunterLook();
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--aura', hexToChannels(aura.color));
    root.style.setProperty('--aura-strength', String(aura.strength));
  }, [aura.color, aura.strength]);
}

/**
 * Avatar do caçador com a aura do rank (pulsando) e a moldura da sequência.
 * `size` em px.
 */
export const HunterAvatar: React.FC<{ size?: number; className?: string; profile?: UserProfile }> = ({ size = 40, className = '', profile: given }) => {
  const stored = useUserStore((s) => s.profile);
  const profile = given || stored;
  const { aura, frame } = useMemo(() => lookOf(profile), [profile]);
  const style = {
    width: size,
    height: size,
    ['--aura-c' as string]: hexToChannels(aura.color),
    ['--aura-s' as string]: String(aura.strength),
    ['--frame-c' as string]: frame ? hexToChannels(frame.color) : hexToChannels(aura.color),
  } as React.CSSProperties;

  return (
    <span className={`hunter-avatar ${frame ? 'has-frame' : ''} ${className}`} style={style} title={frame ? `${aura.name} · ${frame.name}` : aura.name}>
      <span className="hunter-avatar-aura" aria-hidden="true" />
      <span className="hunter-avatar-inner" style={{ fontSize: Math.round(size * 0.48) }}>
        <AvatarView profile={profile} />
      </span>
    </span>
  );
};
