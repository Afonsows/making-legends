import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './theme/ThemeContext';
import { useUserStore } from './state/useUserStore';
import { useHabitStore } from './state/useHabitStore';
import { supabase } from './services/supabase';
import { syncService } from './services/syncService';
import { Navbar } from './components/layout/Navbar';
import { BottomNav } from './components/layout/BottomNav';
import { SettingsSheet } from './components/layout/SettingsSheet';
import { MissionsView } from './components/missions/MissionsView';
import { ChallengesView } from './components/challenges/ChallengesView';
import { StatusWindow } from './components/status/StatusWindow';
import { ToolsHub } from './components/tools/ToolsHub';
import { JourneyView } from './components/journey/JourneyView';
import { OnboardingQuiz } from './components/onboarding/OnboardingQuiz';
import { LevelUpModal } from './components/modals/LevelUpModal';
import { RankUpModal } from './components/ranks/RankUpModal';
import { AssessmentModal } from './components/ranks/AssessmentModal';
import { BossVictoryModal } from './components/modals/BossVictoryModal';
import { ChallengeResetModal } from './components/modals/ChallengeResetModal';
import { ChallengeCompletionModal } from './components/modals/ChallengeCompletionModal';
import { CreateChallengeModal } from './components/challenges/CreateChallengeModal';
import { ChallengeDetailModal } from './components/challenges/ChallengeDetailModal';
import { InstallGuide, useInstallGuide } from './components/pwa/InstallGuide';
import { NotificationSettingsModal } from './components/pwa/NotificationSettingsModal';
import { AuthModal } from './components/auth/AuthModal';

import { ToastHost } from './components/ui/ToastHost';
import { useApplyTheme } from './components/ui/kit';
import { useApplyAura } from './components/ui/HunterLook';
import { useUIStore } from './state/useUIStore';
import { useAchievementToasts } from './components/status/Achievements';
import { useChallengeStore, migrateLegacyChallenges, applyBoardFixes } from './state/useChallengeStore';
import { useChallengeContext } from './state/challengeSelectors';
import { activeMissionsOn } from './core/challenges';
import { soundFx } from './utils/audio';
import { initReminderScheduler } from './utils/reminders';
import { ensurePushSubscription, unsubscribeFromPush } from './services/pushService';
import { initDailyResetEngine } from './core/dailyResetEngine';
import { NewPasswordModal } from './components/auth/NewPasswordModal';
import { ConsentUpdateModal } from './components/legal/ConsentChecks';
import { useBillingStore } from './state/useBillingStore';
import { PaywallSheet } from './components/billing/PaywallSheet';
import { PaymentReturn } from './components/billing/PaymentReturn';
import { TrialExitSurvey } from './components/billing/TrialExitSurvey';
import { MetricsSheet } from './components/admin/MetricsSheet';
import { useAdminStore } from './state/useAdminStore';

export const AppContent: React.FC = () => {
  const {
    profile,
  } = useUserStore();
  const { missions } = useHabitStore();

  const activeTab = useUIStore((s) => s.activeTab);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  useAchievementToasts();
  const [isMetricsOpen, setIsMetricsOpen] = useState(false);
  const [isNotifModalOpen, setIsNotifModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  // Aberto pelo link de "esqueci a senha" do e-mail
  const [isNewPasswordOpen, setIsNewPasswordOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ email?: string; id?: string } | null>(null);

  // Inicialização: conta, primeira sincronização e motor de renovação diária.
  // Enquanto não sabemos se há dados mais novos na nuvem, o "portão" fica fechado:
  // nenhum dia é encerrado e nenhum desafio é interrompido com dados desatualizados.
  useEffect(() => {
    // Dados guardados no formato antigo de desafios passam para o modelo único
    migrateLegacyChallenges();
    // Ajustes pontuais em quadros já criados (ex.: rede retirada de uma marca)
    applyBoardFixes();
    const user = useUserStore.getState();
    soundFx.setSoundEnabled(user.profile.notificationSettings.soundEnabled !== false);
    user.syncInventory();
    user.setCloudGate('pending');
    void useBillingStore.getState().refresh();
    // Link da página de vendas (/planos → ?planos=1): abre a tela de planos
    if (new URLSearchParams(window.location.search).get('planos') === '1') {
      window.history.replaceState(null, '', window.location.pathname);
      useBillingStore.getState().openPaywall(null);
    }

    const failSafe = setTimeout(() => useUserStore.getState().setCloudGate('open'), 6000);
    const openGate = () => {
      clearTimeout(failSafe);
      useUserStore.getState().setCloudGate('open');
    };

    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        if (session?.user) {
          setCurrentUser({ email: session.user.email, id: session.user.id });
          syncService.setUser(session.user.id);
          useBillingStore.getState().setUser(session.user.id);
          useAdminStore.getState().setUser(session.user.id);
          await syncService.sync();
          // Lembretes com o app fechado: confere a inscrição deste aparelho (uma vez por dia)
          void ensurePushSubscription(useUserStore.getState().profile.notificationSettings);
        }
      })
      .catch(() => undefined)
      .finally(openGate);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setCurrentUser({ email: session.user.email, id: session.user.id });
        syncService.setUser(session.user.id);
        useBillingStore.getState().setUser(session.user.id);
        useAdminStore.getState().setUser(session.user.id);
        if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') void syncService.sync();
        if (event === 'PASSWORD_RECOVERY') setIsNewPasswordOpen(true);
      } else {
        setCurrentUser(null);
        syncService.setUser(null);
        useBillingStore.getState().setUser(null);
        useAdminStore.getState().setUser(null);
      }
    });

    const cleanupDailyEngine = initDailyResetEngine();
    const cleanupReminders = initReminderScheduler();

    // Ao voltar para o app: busca novidades de outros aparelhos. Ao sair: envia o que estiver pendente.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncService.syncOnFocus();
        // Planos e acesso: no máximo a cada 10 minutos
        const loaded = Date.parse(useBillingStore.getState().loadedAt || '') || 0;
        if (Date.now() - loaded > 10 * 60 * 1000) void useBillingStore.getState().refresh();
      }
      else syncService.flush();
    };
    const handleFocus = () => syncService.syncOnFocus();
    const handlePageHide = () => syncService.flush();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      clearTimeout(failSafe);
      subscription.unsubscribe();
      cleanupDailyEngine();
      cleanupReminders();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  // Sincronização em segundo plano (agrupada) quando perfil, missões ou desafios mudam
  const challenges = useChallengeStore((s) => s.challenges);
  const { ctx: challengeCtx, today: challengeToday } = useChallengeContext();
  useEffect(() => {
    if (currentUser?.id) syncService.schedule();
  }, [profile, missions, challenges, currentUser]);

  const handleLogout = async () => {
    // Este aparelho para de receber os lembretes da conta que saiu
    await unsubscribeFromPush();
    await supabase.auth.signOut();
    syncService.setUser(null);
    useBillingStore.getState().setUser(null);
    useAdminStore.getState().setUser(null);
    setCurrentUser(null);
    setIsAuthModalOpen(false);
  };

  // Se o usuário ainda não passou pelo quiz inicial de aptidão
  const newPasswordModal = isNewPasswordOpen ? <NewPasswordModal onClose={() => setIsNewPasswordOpen(false)} /> : null;

  if (!profile.hasCompletedOnboarding) {
    return (
      <>
        <OnboardingQuiz onFinishOnboarding={() => setActiveTab('missions')} />
        {newPasswordModal}
      </>
    );
  }

  const pendingMissionsCount = activeMissionsOn(missions, challengeCtx.links, challengeCtx.index, challengeToday).filter(
    (m) => !m.isCompletedToday
  ).length;

  return (
    <div className="app-shell flex flex-col relative">
      {/* Faixa opaca sob a barra de status do aparelho */}
      <div className="safe-top-scrim" aria-hidden="true" />

      {/* Cabeçalho: título da tela, sequência, ajustes e avatar */}
      <Navbar
        activeTab={activeTab}
        onOpenStatus={() => setActiveTab('status')}
        onOpenSettings={() => setIsSettingsOpen(true)}
        isCloudSynced={!!currentUser}
      />

      {/* Conteúdo Principal da Aba Selecionada */}
      <main className="flex-1 w-full max-w-2xl mx-auto relative">
        {activeTab === 'missions' && (
          <MissionsView />
        )}
        {activeTab === 'challenges' && <ChallengesView />}
        {activeTab === 'status' && <StatusWindow />}
        {activeTab === 'tools' && <ToolsHub />}
        {activeTab === 'journey' && <JourneyView />}
      </main>

      {/* Barra de Navegação Inferior Mobile */}
      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingMissionsCount={pendingMissionsCount}
      />

      <SettingsSheet
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onOpenNotifications={() => setIsNotifModalOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenMetrics={() => setIsMetricsOpen(true)}
        isCloudSynced={!!currentUser}
        accountEmail={currentUser?.email}
      />

      {/* Avisos de jogo */}
      <ToastHost />

      {/* Modais Globais do Sistema */}
      <LevelUpModal />
      <RankUpModal />
      <AssessmentModal />
      <BossVictoryModal />
      <ChallengeResetModal />
      <ChallengeCompletionModal />
      {/* Desafios: novo desafio e detalhe abrem de qualquer aba */}
      <ChallengeDetailModal />
      <CreateChallengeModal />
      {/* Planos e volta do pagamento */}
      <PaywallSheet isLoggedIn={Boolean(currentUser?.id)} onOpenAuth={() => setIsAuthModalOpen(true)} />
      <PaymentReturn />
      <TrialExitSurvey userId={currentUser?.id ?? null} />
      {/* Instalar na tela de início e painel do dono */}
      <InstallGuide />
      <MetricsSheet isOpen={isMetricsOpen} onClose={() => setIsMetricsOpen(false)} />
      <NotificationSettingsModal
        isOpen={isNotifModalOpen}
        onClose={() => setIsNotifModalOpen(false)}
        onOpenIosGuide={() => useInstallGuide.getState().show('ios')}
      />
      {newPasswordModal}
      {/* Conta na nuvem sem o aceite da versão atual dos termos e dos dados de saúde */}
      <ConsentUpdateModal visible={Boolean(currentUser?.id) && !isNewPasswordOpen} />
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    </div>
  );
};

export const App: React.FC = () => {
  useApplyTheme();
  useApplyAura();
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
};

export default App;
