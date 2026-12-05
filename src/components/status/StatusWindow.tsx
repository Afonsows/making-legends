import React, { useState, useEffect } from 'react';
import { useUserStore } from '../../state/useUserStore';
import { useHabitStore } from '../../state/useHabitStore';
import { useTheme } from '../../theme/ThemeContext';
import { getLevelProgress } from '../../core/xpEngine';
import { getDefaultRyoReward } from '../../core/ryoEngine';
import { soundFx } from '../../utils/audio';
import { 
  Shield, 
  Flame, 
  Sparkles, 
  Award, 
  Zap, 
  AlertTriangle, 
  Edit, 
  Check,
  Lock,
  ChevronRight,
  User,
  Mail,
  Phone,
  Save,
  CheckCircle2,
  Cloud,
  Coins,
  History, 
  RotateCcw, 
  BarChart3, 
  Sliders,
  Map,
  PackageOpen,
  Backpack,
  Swords,
  BookOpen,
  FlaskConical,
  ShoppingBag
} from 'lucide-react';
import { allGameItems } from '../../core/itemsData';
import { EditProfileModal } from '../modals/EditProfileModal';
import { ProfileOverview } from './ProfileOverview';
import { Segmented } from '../ui/kit';
import { ShopPanel } from './ShopPanel';
import { useChallengeViews } from '../../state/challengeSelectors';
import { useUIStore } from '../../state/useUIStore';

interface StatusWindowProps {
  onOpenAvatarCustomizer?: () => void;
}

export const StatusWindow: React.FC<StatusWindowProps> = () => {
  const { 
    profile, 
    equipItem, 
    unequipItem, 
    getEquippedItems,
    updateProfile,
    openStartChallengeModal
  } = useUserStore();
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const challengeViews = useChallengeViews();
  const { missionLogs, recalibrateFromMissions, missions } = useHabitStore();
  const { getRankByLevel, theme } = useTheme();

  const hasActiveChallenge = challengeViews.open.length > 0;

  // Sub-abas do Janela de Status
  const [activeSubTab, setActiveSubTab] = useState<'stats' | 'shop' | 'history'>('stats');
  const [inventoryCategory, setInventoryCategory] = useState<'all' | 'gear' | 'relic' | 'scroll' | 'elixir'>('all');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const rankInfo = theme.ranks[profile.currentRankId] || getRankByLevel(profile.level);
  const { currentLevel, currentLevelXp, nextLevelXpThreshold, progressPercent } = getLevelProgress(profile.totalXp);
  const equippedList = getEquippedItems();

  const avatarDisplay = profile.avatarConfig.customEmoji || (profile.gender === 'female' ? '🧍‍♀️' : ('🧍‍♂️'));

  const [recalibrateNotice, setRecalibrateNotice] = useState<string | null>(null);
  const [eliteNotice, setEliteNotice] = useState<string | null>(null);
  const completedDays = Object.values(profile.dayLog || {}).filter((d) => d.completed).length;

  const handleRecalibrate = () => {
    const result = recalibrateFromMissions();
    soundFx.playScrollOpen();
    setRecalibrateNotice(`Ficha verificada: ${result.totalXp} XP, Nível ${result.level}, ${result.ryo} Ouro. Nível, rank, sequência e mochila foram conferidos — nada foi apagado.`);
    setTimeout(() => {
      setRecalibrateNotice(null);
    }, 4000);
  };

  return (
    <div className="pb-nav pt-2 px-4 space-y-6">
      <Segmented
        options={[
          { id: 'stats', label: 'Resumo' },
          { id: 'shop', label: 'Loja' },
          { id: 'history', label: 'Histórico' },
        ]}
        value={activeSubTab}
        onChange={setActiveSubTab}
      />

      {activeSubTab === 'stats' && (
        <ProfileOverview
          onEditProfile={() => setIsEditModalOpen(true)}
          onOpenShop={() => setActiveSubTab('shop')}
        />
      )}

      {/* SUB-ABA 3: LOJA */}
      {activeSubTab === 'shop' && <ShopPanel />}

      {/* SUB-ABA 3: HISTÓRICO DE MISSÕES & LOGS DE XP/RYŌ */}
      {activeSubTab === 'history' && (
        <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5 sm:p-6 space-y-5 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-cinzel text-base sm:text-lg font-bold text-slate-100 flex items-center gap-2">
                <History className="w-5 h-5 text-shinobi-gold" />
                Histórico & Logs de Missões
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Auditoria de todas as ações de conclusão, estornos e ganhos de XP e Ouro.
              </p>
            </div>

            <button
              onClick={handleRecalibrate}
              className="px-4 py-2.5 bg-amber-600 text-slate-950 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 self-start sm:self-auto"
              title="Confere nível, rank, sequência e mochila sem apagar nenhum progresso"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
              <span>Verificar Ficha</span>
            </button>
          </div>

          {recalibrateNotice && (
            <div className="p-3.5 bg-emerald-950/80 border border-emerald-500/60 rounded-2xl text-xs text-emerald-300 flex items-center gap-2 animate-in fade-in ">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>{recalibrateNotice}</span>
            </div>
          )}

          {/* Desafios */}
          <div className="pergaminho-bg rounded-2xl border border-shinobi-gold/60 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-cinzel text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Award className="w-4 h-4 text-shinobi-gold" />
                  {hasActiveChallenge
                    ? `${challengeViews.open.length} ${challengeViews.open.length === 1 ? 'desafio em andamento' : 'desafios em andamento'}`
                    : 'Nenhum desafio em andamento'}
                </h4>
                <p className="text-[11px] text-slate-400">
                  {challengeViews.ended.length} {challengeViews.ended.length === 1 ? 'encerrado' : 'encerrados'} no histórico
                </p>
              </div>

              <div className="flex items-center gap-2">
                {hasActiveChallenge ? (
                  <button
                    onClick={() => setActiveTab('challenges')}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-shinobi-gold border border-shinobi-gold/50 rounded-xl text-xs font-bold transition-all flex items-center gap-1"
                  >
                    <Map className="w-3.5 h-3.5" />
                    <span>Ver desafios</span>
                  </button>
                ) : (
                  <button
                    onClick={() => openStartChallengeModal()}
                    className="px-3.5 py-1.5 bg-amber-500 text-slate-950 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 "
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Novo desafio</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Estatísticas da jornada */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center text-xs ">
            <div className="p-2 bg-slate-900/80 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Dias Cumpridos</span>
              <span className="font-bold text-shinobi-orange font-mono text-sm">{completedDays}</span>
            </div>
            <div className="p-2 bg-slate-900/80 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Missões Concluídas</span>
              <span className="font-bold text-shinobi-gold font-mono text-sm">{profile.missionsCompletedTotal || 0}</span>
            </div>
            <div className="p-2 bg-slate-900/80 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Chefes Derrotados</span>
              <span className="font-bold text-rose-300 font-mono text-sm">{profile.bossesDefeated || 0} / 30</span>
            </div>
            <div className="p-2 bg-slate-900/80 rounded-xl border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Recorde de Sequência</span>
              <span className="font-bold text-cyan-400 font-mono text-sm">{profile.bestStreak} dias</span>
            </div>
          </div>

          {/* Lista de Registros do Histórico */}
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {missionLogs.length > 0 ? (
              missionLogs.map((log) => (
                <div
                  key={log.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                    log.action === 'completed'
                      ? 'bg-emerald-950/20 border-emerald-500/30'
                      : log.action === 'reverted'
                      ? 'bg-rose-950/20 border-rose-500/30'
                      : 'bg-cyan-950/20 border-cyan-500/30'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold font-mono uppercase ${
                        log.action === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : log.action === 'reverted'
                          ? 'bg-rose-500/20 text-rose-400'
                          : 'bg-cyan-500/20 text-cyan-400'
                      }`}>
                        {log.action === 'completed' ? 'Concluída' : log.action === 'reverted' ? 'Desmarcada' : 'Sincronizado'}
                      </span>
                      <span className="font-semibold text-slate-200">
                        {log.missionTitle}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono block">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 font-mono font-bold">
                    <span className={log.xp >= 0 ? 'text-shinobi-gold' : 'text-rose-400'}>
                      {log.xp >= 0 ? `+${log.xp}` : log.xp} XP
                    </span>
                    <span className={log.ryo >= 0 ? 'text-amber-300' : 'text-rose-400'}>
                      {log.ryo >= 0 ? `+${log.ryo}` : log.ryo} Ouro
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-400 text-xs bg-shinobi-bg/40 rounded-xl border border-shinobi-border/40">
                Nenhum registro no histórico de missões ainda. Marque ou desmarque missões para gerar logs em tempo real.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Dedicado de Edição de Perfil e Avatar */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />
    </div>
  );
};
