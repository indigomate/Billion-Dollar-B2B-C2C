import { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { SeekerWorkspace } from './SeekerWorkspace';
import { EarnerWorkspace } from './EarnerWorkspace';
import { useAuth } from '../../hooks/useAuth';

export function Dashboard() {
  const { profile, updateProfile } = useAuth();
  const [role, setRole] = useState<'seeker' | 'earner'>('seeker');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('marketplace');

  const handleUpdateProfile = async (updates: any) => {
    // Persist editable account fields to Firestore via Auth context (not localStorage-only).
    const {
      fullName,
      location,
      bio,
      skills,
      socials,
      roleTitle,
      company,
      targetCountry,
      onboardingData,
      email: _email,
      ...rest
    } = updates || {};

    const nextOnboarding = {
      ...(profile?.onboardingData || {}),
      ...(onboardingData || {}),
      career_target: {
        ...(profile?.onboardingData?.career_target || {}),
        ...(onboardingData?.career_target || {}),
        ...(roleTitle ? { job_role: roleTitle } : {}),
        ...(company
          ? { target_companies: [company] }
          : {}),
      },
      ...(targetCountry ? { targetCountry } : {}),
      ...(company ? { company } : {}),
      ...(roleTitle ? { jobRole: roleTitle } : {}),
    };

    await updateProfile({
      ...rest,
      ...(fullName !== undefined ? { fullName } : {}),
      ...(location !== undefined ? { location } : {}),
      ...(bio !== undefined ? { bio } : {}),
      ...(skills !== undefined ? { skills } : {}),
      ...(socials !== undefined ? { socials } : {}),
      onboardingData: nextOnboarding,
    });
  };

  useEffect(() => {
    const syncRoleAndTab = () => {
      const currentRole: 'seeker' | 'earner' = profile?.role || 'seeker';
      setRole(currentRole);

      if (currentRole === 'seeker') {
        const urlParams = new URLSearchParams(window.location.search);
        const searchTab = urlParams.get('tab');
        if (searchTab) {
          setActiveTab(searchTab);
        } else {
          setActiveTab((prev) => (prev === 'earnings' || prev === 'blueprints' ? 'marketplace' : prev));
        }
      } else {
        setActiveTab((prev) =>
          prev === 'marketplace' || prev === 'jobs' || prev === 'saved' ? 'earnings' : prev
        );
      }
    };

    syncRoleAndTab();

    window.addEventListener('popstate', syncRoleAndTab);
    window.addEventListener('pushstate', syncRoleAndTab);

    return () => {
      window.removeEventListener('popstate', syncRoleAndTab);
      window.removeEventListener('pushstate', syncRoleAndTab);
    };
  }, [profile?.role]);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans text-gray-900 selection:bg-gray-900/10 selection:text-gray-900">
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
        role={role}
        userProfile={profile}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {role === 'seeker' ? (
          <SeekerWorkspace 
            onMenuClick={() => setIsSidebarOpen(true)} 
            initialFilters={profile?.onboardingData}
            userProfile={profile}
            onUpdateProfile={handleUpdateProfile}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        ) : (
          <EarnerWorkspace 
            onMenuClick={() => setIsSidebarOpen(true)} 
            initialData={profile?.onboardingData}
            userProfile={profile}
            onUpdateProfile={handleUpdateProfile}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        )}
      </div>
    </div>
  );
}
