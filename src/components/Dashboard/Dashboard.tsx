import { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { SeekerWorkspace } from './SeekerWorkspace';
import { EarnerWorkspace } from './EarnerWorkspace';

export function Dashboard() {
  const [role, setRole] = useState<'seeker' | 'earner'>('seeker');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('marketplace');

  const handleUpdateProfile = (newProfile: any) => {
    const updated = { ...userProfile, ...newProfile };
    setUserProfile(updated);
    localStorage.setItem('hidi_user_profile', JSON.stringify(updated));
  };

  useEffect(() => {
    const syncProfileAndRole = () => {
      const profileStr = localStorage.getItem('hidi_user_profile');
      let currentRole: 'seeker' | 'earner' = 'seeker';
      
      if (profileStr) {
        const profile = JSON.parse(profileStr);
        setUserProfile(profile);
        currentRole = profile.role || 'seeker';
      }
      
      setRole(currentRole);
      // Synchronize appropriate starter tab based on role mapping
      if (currentRole === 'seeker') {
        const urlParams = new URLSearchParams(window.location.search);
        const searchTab = urlParams.get('tab');
        if (searchTab) {
          setActiveTab(searchTab);
        } else {
          setActiveTab('marketplace');
        }
      } else {
        setActiveTab('earnings');
      }
    };

    syncProfileAndRole();

    window.addEventListener('popstate', syncProfileAndRole);
    window.addEventListener('pushstate', syncProfileAndRole);
    
    return () => {
      window.removeEventListener('popstate', syncProfileAndRole);
      window.removeEventListener('pushstate', syncProfileAndRole);
    };
  }, []);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans text-gray-900 selection:bg-gray-900/10 selection:text-gray-900">
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
        role={role}
        userProfile={userProfile}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {role === 'seeker' ? (
          <SeekerWorkspace 
            onMenuClick={() => setIsSidebarOpen(true)} 
            initialFilters={userProfile?.onboardingData}
            userProfile={userProfile}
            onUpdateProfile={handleUpdateProfile}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        ) : (
          <EarnerWorkspace 
            onMenuClick={() => setIsSidebarOpen(true)} 
            initialData={userProfile?.onboardingData}
            userProfile={userProfile}
            onUpdateProfile={handleUpdateProfile}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        )}
      </div>
    </div>
  );
}
