import { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { SeekerWorkspace } from './SeekerWorkspace';
import { EarnerWorkspace } from './EarnerWorkspace';
import { LawyerWorkspace } from './LawyerWorkspace';
import { useAuth } from '../../hooks/useAuth';
import { db, doc, setDoc, auth } from '../../lib/supabaseClient';

export function Dashboard() {
  const { user, profile: authProfile, updateProfile: updateAuthProfile } = useAuth();
  const [role, setRole] = useState<'seeker' | 'earner' | 'legal_partner'>('seeker');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('marketplace');

  useEffect(() => {
    if (authProfile) {
      setUserProfile((prev: any) => ({ ...(prev || {}), ...authProfile }));
    }
  }, [authProfile]);

  const handleUpdateProfile = async (newProfile: any) => {
    const updated = { ...(userProfile || {}), ...newProfile };
    setUserProfile(updated);
    localStorage.setItem('hidi_user_profile', JSON.stringify(updated));

    // Persist changes directly to Firestore Database
    const currentUid = user?.uid || auth.currentUser?.uid || updated.uid || userProfile?.uid;
    if (currentUid) {
      try {
        await setDoc(doc(db, 'users', currentUid), updated, { merge: true });
        console.log("Successfully saved profile changes to Firestore database:", currentUid);
      } catch (err) {
        console.error("Failed to save profile changes to Firestore database:", err);
      }
    }

    if (updateAuthProfile) {
      try {
        await updateAuthProfile(newProfile);
      } catch (e) {
        console.warn("Auth profile sync notice:", e);
      }
    }
  };

  useEffect(() => {
    const syncProfileAndRole = () => {
      const profileStr = localStorage.getItem('hidi_user_profile');
      let currentRole: 'seeker' | 'earner' | 'legal_partner' = 'seeker';
      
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
      } else if (currentRole === 'legal_partner') {
        setActiveTab('inquiries');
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
        role={role as any}
        userProfile={userProfile}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto p-4 sm:p-6 lg:p-8 relative">
        {role === 'seeker' ? (
          <SeekerWorkspace 
            onMenuClick={() => setIsSidebarOpen(true)} 
            initialFilters={userProfile?.onboardingData}
            userProfile={userProfile}
            onUpdateProfile={handleUpdateProfile}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        ) : role === 'legal_partner' ? (
          <LawyerWorkspace 
            profile={userProfile || { role: 'legal_partner' }} 
            onMenuClick={() => setIsSidebarOpen(true)}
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
