import { createContext } from 'react';
import type { User, Session } from '@supabase/supabase-js';

export type AppRole =
  | 'admin'
  | 'gestor'
  | 'n3_coordenador_programa'
  | 'n4_1_cped'
  | 'n4_2_gpi'
  | 'n5_formador'
  | 'n6_coord_pedagogico'
  | 'n7_professor'
  | 'n8_equipe_tecnica'
  | 'aap_inicial'
  | 'aap_portugues'
  | 'aap_matematica';

export type ProgramaType = 'escolas' | 'regionais' | 'redes_municipais';

export interface UserProfile {
  id: string;
  nome: string;
  email: string;
  telefone?: string;
  role: AppRole;
  programas?: ProgramaType[];
  entidadeIds?: string[];
  mustChangePassword?: boolean;
  segmento?: string | null;
  componente?: string | null;
}

export type RoleTier = 'admin' | 'manager' | 'operational' | 'local' | 'observer';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ error: string | null }>;
  logout: () => Promise<void>;
  isAdmin: boolean;
  isGestor: boolean;
  isAAP: boolean;
  isAdminOrGestor: boolean;
  roleTier: RoleTier;
  isManager: boolean;
  isOperational: boolean;
  isLocal: boolean;
  isObserver: boolean;
  hasRole: (role: AppRole) => boolean;
  mustChangePassword: boolean;
  refreshProfile: () => Promise<void>;
  isRealAdmin: boolean;
  isSimulating: boolean;
  simulatedRole: AppRole | null;
  setSimulatedRole: (role: AppRole | null) => void;
  simulatedPrograma: ProgramaType | null;
  setSimulatedPrograma: (programa: ProgramaType | null) => void;
  effectiveProgramas: ProgramaType[] | undefined;
}

// Keep the context outside the refreshable provider module so all consumers
// retain the same identity when AuthContext.tsx is re-evaluated during HMR.
export const AuthContext = createContext<AuthContextType | undefined>(undefined);