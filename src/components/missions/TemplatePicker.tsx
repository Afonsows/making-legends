import React, { useState } from 'react';
import { MISSION_TEMPLATES, MissionTemplate } from '../../core/missionTemplates';
import { MissionScene } from './MissionScene';

const CATEGORIES: MissionTemplate['category'][] = ['Treino', 'Mente', 'Foco', 'Vitalidade', 'Disciplina'];

/** Modelos prontos de missão, por categoria, cada um com a sua cena. */
export const TemplatePicker: React.FC<{ onPick: (template: MissionTemplate) => void; selectedTitle?: string }> = ({
  onPick,
  selectedTitle,
}) => {
  const [category, setCategory] = useState<MissionTemplate['category']>('Treino');
  const list = MISSION_TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" onClick={() => setCategory(c)} className={`chip !h-8 shrink-0 ${category === c ? 'chip-on' : ''}`}>
            {c}
          </button>
        ))}
      </div>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
        {list.map((t) => {
          const active = selectedTitle === t.title;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onPick(t)}
              className={`shrink-0 w-[8.5rem] text-left rounded-md border p-1.5 transition-colors ${
                active ? 'border-accent bg-accent/10' : 'border-accent/25 hover:border-accent/70'
              }`}
            >
              <div className="scene-box h-[4.5rem]">
                <MissionScene scene={t.scene} compact />
              </div>
              <div className="text-[12.5px] font-bold text-ink mt-1.5 leading-tight line-clamp-2">{t.title}</div>
              <div className="text-[10.5px] text-ink3 mt-0.5">Rank {t.rank}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
