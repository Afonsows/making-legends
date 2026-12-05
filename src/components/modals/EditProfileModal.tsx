import React, { useState, useEffect } from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useHabitStore, initialMissions } from '../../state/useHabitStore';
import { useChallengeStore } from '../../state/useChallengeStore';
import { useToolStore } from '../../state/useToolStore';
import { useDuelStore } from '../../state/useDuelStore';
import { useTheme } from '../../theme/ThemeContext';
import { syncService } from '../../services/syncService';
import { supabase } from '../../services/supabase';
import { soundFx } from '../../utils/audio';
import { triggerLevelUpConfetti } from '../../utils/confetti';
import { 
  X, 
  Sparkles, 
  User, 
  Mail, 
  Phone, 
  Save, 
  CheckCircle2, 
  Shield, 
  Flame,
  Check,
  Trash2,
} from 'lucide-react';
import { AvatarView, avatarOf } from '../ui/kit';
import { fileToAvatarDataUrl } from '../../utils/image';
import { SystemFrame } from '../ui/SystemFrame';

export interface AvatarOption {
  emoji: string;
  label: string;
  category: 'all' | 'cacadores' | 'cacadoras' | 'elite' | 'invocacoes' | 'mana';
  tag: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  // Caçadores
  { emoji: '🧍‍♂️', label: 'Caçador Desperto', category: 'cacadores', tag: 'Padrão' },
  { emoji: '🏋️‍♂️', label: 'Lutador', category: 'cacadores', tag: 'Força' },
  { emoji: '🏃‍♂️', label: 'Corredor das Masmorras', category: 'cacadores', tag: 'Agilidade' },
  { emoji: '🛡️', label: 'Tanque', category: 'cacadores', tag: 'Vitalidade' },
  { emoji: '🗡️', label: 'Assassino', category: 'cacadores', tag: 'Agilidade' },
  { emoji: '🏹', label: 'Arqueiro', category: 'cacadores', tag: 'Percepção' },
  { emoji: '🧙‍♂️', label: 'Mago', category: 'cacadores', tag: 'Inteligência' },
  { emoji: '⚔️', label: 'Espadachim', category: 'cacadores', tag: 'Combate' },
  { emoji: '👤', label: 'Sombra', category: 'cacadores', tag: 'Furtivo' },

  // Caçadoras
  { emoji: '🧍‍♀️', label: 'Caçadora Desperta', category: 'cacadoras', tag: 'Padrão' },
  { emoji: '🏋️‍♀️', label: 'Lutadora', category: 'cacadoras', tag: 'Força' },
  { emoji: '🏃‍♀️', label: 'Corredora das Masmorras', category: 'cacadoras', tag: 'Agilidade' },
  { emoji: '🧙‍♀️', label: 'Maga', category: 'cacadoras', tag: 'Inteligência' },
  { emoji: '🧝‍♀️', label: 'Arqueira', category: 'cacadoras', tag: 'Percepção' },
  { emoji: '🧚‍♀️', label: 'Curandeira', category: 'cacadoras', tag: 'Vitalidade' },

  // Elite
  { emoji: '👑', label: 'Soberano', category: 'elite', tag: 'Classe oculta' },
  { emoji: '🧘', label: 'Mestre da Percepção', category: 'elite', tag: 'Foco' },
  { emoji: '🦸', label: 'Rank S', category: 'elite', tag: 'Lendário' },
  { emoji: '🦹', label: 'Caçador Renegado', category: 'elite', tag: 'Poder oculto' },
  { emoji: '🤺', label: 'Duelista', category: 'elite', tag: 'Precisão' },

  // Invocações
  { emoji: '🐉', label: 'Dragão', category: 'invocacoes', tag: 'Rank S' },
  { emoji: '🐺', label: 'Lobo de Sombra', category: 'invocacoes', tag: 'Fidelidade' },
  { emoji: '🦅', label: 'Falcão', category: 'invocacoes', tag: 'Visão' },
  { emoji: '🐅', label: 'Tigre', category: 'invocacoes', tag: 'Fúria' },
  { emoji: '🕷️', label: 'Aranha da Masmorra', category: 'invocacoes', tag: 'Emboscada' },
  { emoji: '🐜', label: 'Formiga Rainha', category: 'invocacoes', tag: 'Colônia' },
  { emoji: '🦇', label: 'Morcego', category: 'invocacoes', tag: 'Radar' },

  // Mana
  { emoji: '🔥', label: 'Mana de Fogo', category: 'mana', tag: 'Fogo' },
  { emoji: '🌊', label: 'Mana de Água', category: 'mana', tag: 'Água' },
  { emoji: '⚡', label: 'Mana de Raio', category: 'mana', tag: 'Raio' },
  { emoji: '🏔️', label: 'Mana de Terra', category: 'mana', tag: 'Terra' },
  { emoji: '👁️', label: 'Olho do Sistema', category: 'mana', tag: 'Percepção' },
  { emoji: '🌌', label: 'Portal', category: 'mana', tag: 'Dimensão' },
  { emoji: '💎', label: 'Cristal de Mana', category: 'mana', tag: 'Recompensa' },
];

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose }) => {
  const { profile, updateProfile, resetProgress } = useUserStore();
  const { getRankByLevel, theme } = useTheme();

  const rankInfo = theme.ranks[profile.currentRankId] || getRankByLevel(profile.level);
  const currentAvatar = avatarOf(profile);

  const [editName, setEditName] = useState(profile.name);
  const [editEmail, setEditEmail] = useState(profile.email || '');
  const [editWhatsapp, setEditWhatsapp] = useState(profile.whatsapp || '');
  const [editGender, setEditGender] = useState<'male' | 'female'>(profile.gender || 'male');
  const [editAvatarEmoji, setEditAvatarEmoji] = useState(currentAvatar);
  const [editAvatarImage, setEditAvatarImage] = useState(profile.avatarConfig.customImage || '');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    try {
      setEditAvatarImage(await fileToAvatarDataUrl(file));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Não foi possível usar esta imagem.');
    }
  };
  const [activeCategory, setActiveCategory] = useState<'all' | 'cacadores' | 'cacadoras' | 'elite' | 'invocacoes' | 'mana'>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEditName(profile.name);
      setEditEmail(profile.email || '');
      setEditWhatsapp(profile.whatsapp || '');
      setEditGender(profile.gender || 'male');
      setEditAvatarEmoji(currentAvatar);
      setEditAvatarImage(profile.avatarConfig.customImage || '');
      setPhotoError(null);
      setSaveSuccess(false);
    }
  }, [isOpen, profile, currentAvatar]);

  if (!isOpen) return null;

  const filteredAvatars = activeCategory === 'all' 
    ? AVATAR_OPTIONS 
    : AVATAR_OPTIONS.filter((a) => a.category === activeCategory);

  const handleSelectAvatar = (emoji: string) => {
    soundFx.playButtonClick();
    setEditAvatarEmoji(emoji);
    setEditAvatarImage('');
    const option = AVATAR_OPTIONS.find((a) => a.emoji === emoji);
    if (option?.category === 'cacadoras') setEditGender('female');
    else if (option?.category === 'cacadores') setEditGender('male');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    const updatedData = {
      name: editName.trim() || 'Caçador',
      email: editEmail.trim(),
      whatsapp: editWhatsapp.trim(),
      gender: editGender,
      avatarConfig: {
        ...profile.avatarConfig,
        customEmoji: editAvatarEmoji,
        // '' (e não undefined) para a remoção da foto valer também nos outros aparelhos
        customImage: editAvatarImage,
      },
    };

    updateProfile(updatedData);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const targetUserId = session?.user?.id || profile.id;

      if (targetUserId) {
        void targetUserId;
        await syncService.sync();
      }
      soundFx.playLevelUp();
      triggerLevelUpConfetti();
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Erro ao salvar alterações no Supabase:', err);
      soundFx.playLevelUp();
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 1200);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetProgress = async () => {
    if (!window.confirm('Isso apagará permanentemente XP, Ouro, desafios, histórico, missões concluídas, itens e registros do Arsenal. Deseja continuar?')) return;
    if (window.prompt('Para confirmar, digite RESETAR') !== 'RESETAR') return;

    resetProgress();
    useHabitStore.setState({
      missions: initialMissions.map((mission) => ({ ...mission, completedDates: [], isCompletedToday: false })),
      missionLogs: [],
      lastCompletion: null,
    });
    useChallengeStore.setState({ challenges: [], isDetailModalOpen: false, selectedChallengeId: null });
    useToolStore.setState({
      nutritionLogs: {},
      currentCalorieTarget: 2200,
      currentProteinTarget: 140,
      pomodoroSessionsCompletedToday: 0,
      pomodoro: { mode: 'work', durationMinutes: 25, endsAt: null, remainingSeconds: 25 * 60 },
      meditationMinutesToday: 0,
      sealLockActive: false,
      sealMinutesRemaining: 0,
      sealEndsAt: null,
      bodyJournal: {},
      trainingLogs: [],
    });
    useDuelStore.getState().resetAdversariesProgress();

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await syncService.sync(session.user.id);
      }
      soundFx.playMissionUndo();
      onClose();
    } catch (err) {
      console.warn('O reset foi salvo localmente e será sincronizado quando a conexão voltar.', err);
      onClose();
    }
  };

  return (
    <div className="modal-overlay z-[100] bg-black/85 animate-in fade-in duration-200">
      <div className="sys-window sys-blue w-full max-w-2xl flex flex-col modal-panel my-auto z-[101]">
<div className="sys-bg" aria-hidden="true" />
<SystemFrame />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-shinobi-border bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-shinobi-gold/20 border border-shinobi-gold/40 flex items-center justify-center text-lg">
              <span>{editAvatarEmoji}</span>
            </div>
            <div>
              <h3 className="font-cinzel font-bold text-slate-100 text-base sm:text-lg flex items-center gap-2">
                Personalização de Ficha & Avatar
              </h3>
              <p className="text-[11px] text-slate-400">
                Altere seu nome, foto de perfil, gênero e contatos
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Card de Pré-visualização do Guerreiro */}
          <div className="pergaminho-bg rounded-2xl border border-shinobi-gold/40 p-4 flex items-center gap-4">
            <div className="relative flex-shrink-0">
              <div className="w-16 h-16 rounded-lg overflow-hidden bg-surface2 border border-accent/60 flex items-center justify-center text-3xl">
                <AvatarView profile={{ gender: editGender, avatarConfig: { customEmoji: editAvatarEmoji, customImage: editAvatarImage } }} />
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 bg-shinobi-crimson text-onaccent text-[10px] font-mono font-bold px-2 py-0.2 rounded-full border border-slate-900 ">
                Nv. {profile.level}
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-shinobi-gold/20 text-shinobi-gold border border-shinobi-gold/40">
                  {rankInfo.name}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {editGender === 'female' ? 'Caçadora' : 'Caçador'}
                </span>
                <span className="text-[10px] text-amber-300 font-mono">
                  🪙 {profile.ryo || 0} Ouro
                </span>
              </div>
              <div className="font-cinzel text-lg font-bold text-slate-100 truncate">
                {editName || 'Caçador'}
              </div>
              <div className="text-[11px] text-slate-400">
                Avatar ativo: <strong className="text-shinobi-gold">{editAvatarImage ? 'Foto própria' : AVATAR_OPTIONS.find((a) => a.emoji === editAvatarEmoji)?.label || 'Avatar personalizado'}</strong>
              </div>
            </div>
          </div>

          {/* Foto do perfil */}
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePickPhoto} />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => fileInputRef.current?.click()}>
              {editAvatarImage ? 'Trocar foto' : 'Carregar foto'}
            </button>
            {editAvatarImage && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditAvatarImage('')}>
                Remover foto
              </button>
            )}
            <span className="text-[11px] text-ink3">A foto é recortada em quadrado e fica no seu perfil em todos os aparelhos.</span>
            {photoError && <span className="text-[12px] text-danger w-full">{photoError}</span>}
          </div>

          <form id="profile-form" onSubmit={handleSave} className="space-y-5">
            {/* SELEÇÃO DE AVATAR COM CATEGORIAS */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-shinobi-gold" /> Escolha seu avatar:
                </label>
                <span className="text-[11px] text-shinobi-gold font-mono">
                  {filteredAvatars.length} avatares disponíveis
                </span>
              </div>

              {/* Filtros de Categoria */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'cacadores', label: 'Caçadores' },
                  { id: 'cacadoras', label: 'Caçadoras' },
                  { id: 'elite', label: 'Elite' },
                  { id: 'invocacoes', label: 'Invocações' },
                  { id: 'mana', label: 'Mana' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      activeCategory === cat.id
                        ? 'bg-shinobi-gold text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Grid de Avatares */}
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-2.5 p-3 rounded-2xl bg-slate-950/80 border border-slate-800 max-h-56 overflow-y-auto">
                {filteredAvatars.map((opt) => {
                  const isSelected = editAvatarEmoji === opt.emoji;
                  return (
                    <button
                      key={opt.emoji + opt.label}
                      type="button"
                      title={opt.label}
                      onClick={() => handleSelectAvatar(opt.emoji)}
                      className={`h-14 rounded-2xl text-2xl sm:text-3xl flex flex-col items-center justify-center border transition-all relative group ${
                        isSelected
                          ? 'border-shinobi-gold bg-shinobi-gold/25 scale-105 z-10'
                          : 'border-slate-800 bg-slate-900/90 hover:bg-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span>{opt.emoji}</span>
                      {isSelected && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-shinobi-gold text-slate-950 rounded-full flex items-center justify-center text-[10px] font-bold ">
                          ✓
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* DADOS PESSOAIS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Nome ou Codinome */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-shinobi-gold" /> Nome ou Codinome Caçador
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Ex: Afonso"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-shinobi-gold rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none transition-colors"
                />
              </div>

              {/* Gênero */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Gênero
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditGender('male');
                      if (editAvatarEmoji === '🧍‍♀️') setEditAvatarEmoji('🧍‍♂️');
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                      editGender === 'male'
                        ? 'border-shinobi-gold bg-shinobi-gold/15 text-shinobi-gold font-bold '
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <span>🧍‍♂️</span> Caçador
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditGender('female');
                      if (editAvatarEmoji === '🧍‍♂️') setEditAvatarEmoji('🧍‍♀️');
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                      editGender === 'female'
                        ? 'border-shinobi-gold bg-shinobi-gold/15 text-shinobi-gold font-bold '
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <span>🧍‍♀️</span> Caçadora
                  </button>
                </div>
              </div>

              {/* E-mail */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-shinobi-chakra" /> E-mail
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-shinobi-gold rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none transition-colors"
                />
              </div>

              {/* WhatsApp */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" /> WhatsApp com DDD
                </label>
                <input
                  type="tel"
                  value={editWhatsapp}
                  onChange={(e) => setEditWhatsapp(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-shinobi-gold rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none transition-colors"
                />
              </div>
            </div>
          </form>
        </div>

        {/* Footer com Ações */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-200 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleResetProgress}
              className="px-3 py-2.5 text-xs font-bold text-rose-300 hover:text-white bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/50 rounded-xl transition-colors flex items-center gap-1.5"
              title="Apagar toda a progressão e recomeçar"
            >
              <Trash2 className="w-3.5 h-3.5" /> Resetar progresso
            </button>
          </div>

          <button
            type="submit"
            form="profile-form"
            disabled={isSaving}
            className="px-6 py-3 bg-shinobi-gold text-slate-950 font-bold text-xs rounded-xl hover:opacity-95 transition-all flex items-center gap-2"
          >
            {saveSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-950" />
                <span>Dados e Avatar Salvos com Sucesso!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
