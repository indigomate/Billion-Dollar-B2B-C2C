
export type UserRole = 'seeker' | 'earner';

export interface OnboardingData {
  // Seeker fields
  targetCountries?: string[];
  targetRoles?: string;
  targetEmployers?: string;
  visaStatus?: string;
  painPoints?: string[];
  experienceTier?: string;
  
  // Earner fields
  jobTitle?: string;
  employer?: string;
  years?: string;
  origin?: string;
  destination?: string;
  method?: string;
  linkedin?: string;
  calendly?: string;
  summary?: string;
  
  // Shared
  email?: string;
}

export interface UserProfile {
  email: string;
  role: UserRole;
  isFirstTimeOnboarding: boolean;
  onboardingData: OnboardingData;
}
