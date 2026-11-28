import { AuthUser, RegisterData, OnboardingPlanPayload } from '@/types';
import type { AuthResult } from '../authAdapter';

export interface AuthContextValue {
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  login: (email: string, pass: string) => Promise<AuthResult>;
  register: (data: RegisterData) => Promise<AuthResult>;
  loginAnonymous: (guestName?: string) => Promise<{ success: boolean; error?: string }>;
  logout: (force?: boolean) => Promise<boolean>;
  deleteAccount: (password?: string) => Promise<{ success: boolean; error?: string }>;
  loginDemo: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  applyOnboardingPlan: (data: OnboardingPlanPayload) => Promise<void>;
}
