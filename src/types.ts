
export type UserRole = 'seeker' | 'earner' | 'legal_partner';

export type PipelineStageType =
  | 'corridor_match'
  | 'one_on_one_call'
  | 'blueprint_ready'
  | 'application_submitted'
  | 'interviewing'
  | 'offer'
  | 'visa_filed'
  | 'visa_approved';

export interface Corridor {
  id: string;
  origin: string;
  destination: string;
  originIso?: string;
  destinationIso?: string;
  originFlags?: string;
  destinationFlag?: string;
  visaRoute: string;
  description: string;
  category: 'Healthcare' | 'Tech & Engineering' | 'Finance & Business' | 'Legal & Executive';
  priority: number;
}

export interface OnboardingData {
  // Seeker fields
  targetCountries?: string[];
  targetRoles?: string;
  targetEmployers?: string;
  visaStatus?: string;
  painPoints?: string[];
  experienceTier?: string;
  corridorId?: string;
  originCountry?: string;
  destinationCountry?: string;
  visaRoute?: string;
  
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
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  
  // Legal Partner fields
  fullName?: string;
  firmName?: string;
  barNumber?: string;
  jurisdiction?: string;
  corridorsCovered?: string[];
  website?: string;
  phone?: string;
  listingTier?: 'basic' | 'featured';

  // Shared
  email?: string;
}

export interface UserProfile {
  email: string;
  role: UserRole;
  isFirstTimeOnboarding: boolean;
  onboardingData: OnboardingData;
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  verifiedAt?: string;
}

export interface PipelineItem {
  id: string;
  seekerEmail: string;
  seekerName: string;
  earnerName?: string;
  lawyerName?: string;
  corridor: string;
  visaRoute: string;
  currentStage: PipelineStageType;
  updatedAt: string;
}
