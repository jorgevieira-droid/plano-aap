import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth, RoleTier } from '@/contexts/AuthContext';
import { SidebarProvider } from './Sidebar';
import { ForcePasswordChangeDialog } from '@/components/auth/ForcePasswordChangeDialog';
import { roleLabelsMap } from '@/config/roleConfig';
import { AlertTriangle, X, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { hasLandedOnce, markLanded } from '@/lib/landingRedirect';

const ALLOWED_ROUTES: Record<RoleTier, string[]> = {
  admin: [],
  manager: [
    '/dashboard', '/perfil', '/adicionar-acao', '/escolas', '/entidades-filho', '/professores', '/aaps',
    '/programacao', '/registros', '/evolucao-professor', '/relatorios',
    '/lista-presenca', '/historico-presenca', '/pendencias', '/matriz-acoes', '/manual', '/atores',
    '/pontos-observados', '/relatorio-consultoria', '/visualizacao-consultoria',
    '/visualizacao-apoio-presencial', '/painel-encaminhamentos-internos', '/painel-microciclos',
    '/relatorios-apoio-presencial',
    '/relatorios-apoio-coordenacao',
    '/relatorios-formacao-coletiva',
    '/relatorios-apoio-coordenador',
    '/relatorios-reuniao-professor',
    '/relatorios-planejamento-conjunto',
    '/relatorios-aula-compartilhada',
    '/relatorios-alteracao-agenda',
    '/relatorios-gestao-escolas', '/reuniao-mensal-escolas',
    '/relatorio-regionais', '/relatorio-acessos',
    '/relatorio-instrumentos', '/relatorios-narrativos', '/extracao-bases-instrumentos', '/unauthorized',
  ],
  operational: [
    '/perfil', '/adicionar-acao', '/aap/dashboard', '/aap/calendario',
    '/aap/evolucao', '/evolucao-professor', '/professores',
    '/lista-presenca', '/historico-presenca', '/matriz-acoes', '/manual', '/atores',
    '/relatorios-gestao-escolas', '/relatorios-apoio-presencial', '/relatorios-apoio-coordenacao', '/relatorios-formacao-coletiva', '/relatorios-apoio-coordenador', '/relatorios-reuniao-professor', '/relatorios-planejamento-conjunto', '/relatorios-aula-compartilhada', '/relatorios-alteracao-agenda', '/painel-encaminhamentos-internos',
    '/pontos-observados', '/registros', '/relatorio-consultoria', '/extracao-bases-instrumentos', '/painel-microciclos', '/unauthorized',
  ],
  local: [
    '/dashboard', '/perfil', '/adicionar-acao', '/programacao', '/registros',
    '/evolucao-professor', '/lista-presenca', '/historico-presenca', '/manual', '/atores',
    '/unauthorized',
  ],
  observer: [
    '/dashboard', '/perfil', '/escolas', '/professores', '/programacao',
    '/registros', '/evolucao-professor', '/relatorios', '/historico-presenca', '/manual', '/atores',
    '/unauthorized',
  ],
};

function getDefaultRoute(tier: RoleTier, programas?: string[]): string {
  // Perfis operacionais/locais vinculados exclusivamente ao programa Escolas
  // entram direto na página de registro rápido de ações.
  const onlyEscolas = !!programas && programas.length === 1 && programas[0] === 'escolas';
  if ((tier === 'operational' || tier === 'local') && onlyEscolas) return '/adicionar-acao';
  // N2/N3 exclusivos do Programa Escolas entram na visão consolidada de relatórios
  if (tier === 'manager' && onlyEscolas) return '/relatorios-gestao-escolas';

  if (tier === 'operational') return '/aap/dashboard';
  return '/dashboard';
}

export function AppLayout() {
  const { isAuthenticated, isLoading, mustChangePassword, profile, refreshProfile, logout, roleTier, isSimulating, simulatedRole, setSimulatedRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Aguarda o perfil antes de aplicar o guard de rotas: sem perfil o tier
  // default ('local') derrubaria rotas permitidas em uma navegação direta.
  // Se o perfil não carregou (erro de rede/banco ou conta sem registro),
  // mostra uma saída em vez de um spinner infinito.
  if (!profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <AlertTriangle className="h-8 w-8 text-warning" />
        <p className="max-w-md text-sm text-muted-foreground">
          Não foi possível carregar seu perfil. Verifique sua conexão e tente novamente.
        </p>
        <div className="flex gap-2">
          <Button variant="default" size="sm" onClick={() => refreshProfile()}>
            Tentar novamente
          </Button>
          <Button variant="outline" size="sm" onClick={() => logout()}>
            Sair
          </Button>
        </div>
      </div>
    );
  }

  const allowedRoutes = ALLOWED_ROUTES[roleTier];
  if (allowedRoutes.length > 0 && !allowedRoutes.includes(location.pathname)) {
    return <Navigate to={getDefaultRoute(roleTier, profile?.programas)} replace />;
  }

  // Primeira página após o login para N2/N3 exclusivos do Programa Escolas.
  // Controlado por variável de módulo (reiniciada no logout) para não ser
  // afetado pelo duplo render do StrictMode nem persistir entre sessões.
  const landingRoute = getDefaultRoute(roleTier, profile?.programas);
  if (!hasLandedOnce() && location.pathname === '/dashboard' && landingRoute !== '/dashboard') {
    markLanded();
    return <Navigate to={landingRoute} replace />;
  }

  const simulatedLabel = simulatedRole ? (roleLabelsMap[simulatedRole] || simulatedRole) : '';

  return (
    <SidebarProvider>
      {isSimulating && (
        <div className="fixed left-0 right-0 top-0 z-[60] flex items-center justify-center gap-3 border-b border-warning/30 bg-warning/15 px-4 py-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
          <span className="text-sm font-medium text-warning">
            Simulando perfil: {simulatedLabel}
          </span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 shrink-0 cursor-help text-warning/70" />
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-xs">
                Simulação aplica validação de permissões no cliente. Dados exibidos podem diferir do usuário real, pois os vínculos (programas/escolas) são os do administrador.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button
            variant="outline"
            size="sm"
            className="h-7 border-warning/30 text-xs text-warning hover:bg-warning/10"
            onClick={() => setSimulatedRole(null)}
          >
            <X className="mr-1 h-3 w-3" />
            Encerrar
          </Button>
        </div>
      )}
      <Outlet />

      <img
        src="/logo-bussola-1.png"
        alt="Olhar Parceiro"
        className="fixed bottom-4 right-4 z-50 h-12 w-auto opacity-60 pointer-events-none print:hidden"
      />

      <ForcePasswordChangeDialog
        open={mustChangePassword}
        onSuccess={refreshProfile}
        userName={profile?.nome?.split(' ')[0]}
      />
    </SidebarProvider>
  );
}
