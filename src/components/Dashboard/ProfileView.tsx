import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  User, Mail, MapPin, Briefcase, Globe, Award, ShieldCheck, 
  Settings, Save, CheckCircle2, Star, Clock, ArrowUpRight, Camera,
  Twitter, Linkedin, Github, ExternalLink, LucideIcon
} from 'lucide-react';

interface ProfileViewProps {
  role: 'seeker' | 'earner';
  userProfile: any;
  onUpdate: (data: any) => void;
}

interface InfoItemProps {
  icon: LucideIcon;
  label: string;
  value: string;
  onChange?: (val: string) => void;
  isEditing: boolean;
  type?: string;
}

function InfoItem({ icon: Icon, label, value, onChange, isEditing, type = 'text' }: InfoItemProps) {
  return (
    <div className="space-y-1.5 text-left">
      <label className="text-xs font-medium text-gray-500 tracking-normal flex items-center gap-2">
        <Icon className="w-3 h-3" />
        {label}
      </label>
      {isEditing ? (
        <input 
          type={type}
          value={value || ''}
          onChange={(e) => onChange?.(e.target.value)}
          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-gray-800 transition-all"
        />
      ) : (
        <div className="bg-gray-50/50 px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-900">
          {value || 'Not specified'}
        </div>
      )}
    </div>
  );
}

export function ProfileView({ role, userProfile, onUpdate }: ProfileViewProps) {
  const getInitialValue = () => {
    const ob = userProfile?.onboardingData || {};
    return {
      fullName: userProfile?.fullName || ob.fullName || (role === 'earner' ? 'Sarah Jenkins' : 'Candidate Seeker'),
      email: userProfile?.email || ob.email || 'user@example.com',
      roleTitle: ob.career_target?.job_role || ob.jobRole || (role === 'earner' ? 'Staff Product Manager' : 'Software Engineer'),
      company: ob.career_target?.target_companies?.[0] || ob.company || (role === 'earner' ? 'Google' : ''),
      location: userProfile?.location || (role === 'earner' ? 'London, UK' : 'Mumbai, India'),
      targetCountry: userProfile?.targetCountry || (role === 'earner' ? 'Global' : 'United Kingdom'),
      bio: userProfile?.bio || (role === 'earner' 
        ? 'Product leader with 10+ years experience in global tech hubs. I specialize in helping talent relocate to the UK and EU through specialized visa sponsorship pathways.'
        : 'Ambitious developer looking to transition into the UK tech scene. Focused on Full Stack Engineering and Cloud Architecture.'),
      skills: userProfile?.skills || (role === 'earner' 
        ? ['Product Strategy', 'Visa Endorsement', 'Interview Vetting', 'Team Leadership']
        : ['React', 'Node.js', 'Typescript', 'AWS']),
      socials: {
        linkedin: userProfile?.socials?.linkedin || ob.linkedin || 'linkedin.com/in/hidi-user',
        twitter: userProfile?.socials?.twitter || ob.twitter || '@hidi_official',
        github: userProfile?.socials?.github || ob.github || 'github.com/hidi'
      }
    };
  };

  const [profileData, setProfileData] = useState(getInitialValue());
  const [isEditing, setIsEditing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  useEffect(() => {
    if (!isEditing) {
      setProfileData(getInitialValue());
    }
  }, [userProfile, role, isEditing]);

  const handleSave = async () => {
    setSaveStatus('saving');
    try {
      if (onUpdate) {
        await onUpdate(profileData);
      }
      setSaveStatus('saved');
      setIsEditing(false);
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (err) {
      console.error("Failed to update profile:", err);
      setSaveStatus('idle');
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Profile Section */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 relative overflow-hidden">
        {/* Abstract Background pattern */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gray-900/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none" />
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 relative z-10">
          <div className="relative group">
            <div className={`w-24 h-24 sm:w-32 sm:h-32 rounded-xl overflow-hidden border-4 border-white shadow-md ${role === 'earner' ? 'bg-gradient-to-br from-[#046A55] to-[#1ABC9C]' : 'bg-gray-50'}`}>
              {role === 'earner' ? (
                <div className="w-full h-full flex items-center justify-center text-white text-3xl font-semibold">
                  {profileData.fullName ? profileData.fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() : 'UI'}
                </div>
              ) : (
                <img 
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop" 
                  alt="Profile" 
                  className="w-full h-full object-cover" 
                />
              )}
            </div>
            {isEditing && (
              <button className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-xl">
                <Camera className="w-6 h-6" />
              </button>
            )}
          </div>

          <div className="flex-1 space-y-4 text-left">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 tracking-tight">
                  {profileData.fullName}
                </h2>
                {role === 'earner' && (
                  <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full shadow-sm">
                    <ShieldCheck className="w-3.5 h-3.5 text-gray-900" />
                    <span className="text-sm font-medium text-gray-900">Verified Expert</span>
                  </div>
                )}
              </div>
              <p className="text-sm font-medium text-gray-500 flex items-center gap-2">
                <Briefcase className="w-4 h-4" />
                {profileData.roleTitle} {profileData.company ? `@ ${profileData.company}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {profileData.skills.map((skill: string, i: number) => (
                <span key={i} className="px-3 py-1 bg-gray-50 border border-gray-200 rounded-md text-xs font-medium text-gray-700 bg-gray-100 hover:border-gray-200/30 transition-all">
                  {skill}
                </span>
              ))}
              {isEditing && (
                <button className="px-3 py-1 border border-dashed border-gray-300 rounded-lg text-xs font-semibold text-gray-400  hover:bg-gray-50 transition-all">
                  + Add Skill
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-row sm:flex-col gap-2 w-full sm:w-auto">
            {!isEditing ? (
              <button 
                onClick={() => setIsEditing(true)}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-all hover:bg-gray-800"
              >
                <Settings className="w-4 h-4" />
                Edit Profile
              </button>
            ) : (
              <button 
                onClick={handleSave}
                disabled={saveStatus === 'saving'}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-all hover:bg-gray-800 disabled:opacity-50"
              >
                {saveStatus === 'saving' ? (
                  <Clock className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {saveStatus === 'saving' ? 'Saving...' : 'Save Changes'}
              </button>
            )}
            {role === 'earner' && (
              <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-900 px-5 py-3 rounded-2xl font-semibold text-xs  hover:bg-gray-50 transition-all active:scale-95">
                <ExternalLink className="w-4 h-4" />
                Public View
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Information Grid */}
        <div className="lg:col-span-2 space-y-6 sm:space-y-8">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
            <h3 className="text-sm font-medium text-gray-900 flex items-center gap-2 pb-4 border-b border-gray-100">
              <User className="w-4 h-4 text-gray-900" />
              Account Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InfoItem 
                icon={User} 
                label="Full Legal Name" 
                value={profileData.fullName} 
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, fullName: val }))} 
              />
              <InfoItem 
                icon={Mail} 
                label="Professional Email" 
                value={profileData.email} 
                type="email"
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, email: val }))} 
              />
              <InfoItem 
                icon={MapPin} 
                label="Current Location" 
                value={profileData.location} 
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, location: val }))} 
              />
              <InfoItem 
                icon={Globe} 
                label="Target Destination" 
                value={role === 'earner' ? 'Global' : profileData.targetCountry} 
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, targetCountry: val }))} 
              />
            </div>

            <div className="space-y-2 text-left">
              <label className="text-xs font-medium text-gray-500 tracking-normal flex items-center gap-2">
                <FileText className="w-3 h-3" />
                Professional Bio
              </label>
              {isEditing ? (
                <textarea 
                  value={profileData.bio}
                  onChange={(e) => setProfileData(prev => ({ ...prev, bio: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-none focus:border-gray-800 transition-all h-32 resize-none"
                />
              ) : (
                <p className="bg-gray-50/50 px-4 py-3 rounded-xl text-xs font-semibold text-gray-900 leading-relaxed">
                  {profileData.bio}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
            <h3 className="text-sm font-medium text-gray-900 flex items-center gap-2 pb-4 border-b border-gray-100">
              <ShieldCheck className="w-4 h-4 text-gray-900" />
              Vetting & Security
            </h3>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-blue-600 shadow-sm">
                    <Linkedin className="w-5 h-5 fill-current" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-medium text-gray-900 ">LinkedIn Verification</p>
                    <p className="text-xs font-medium text-emerald-600">Successfully Linked</p>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-gray-600 shadow-sm">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-medium text-gray-900 ">Background Screening</p>
                    <p className="text-xs font-medium text-emerald-600">Global Vetting Passed</p>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Profile Info */}
        <div className="space-y-6 sm:space-y-8">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
            <h3 className="text-sm font-medium text-gray-900 flex items-center gap-2 pb-4 border-b border-gray-100">
              <Globe className="w-4 h-4 text-gray-900" />
              Social Presence
            </h3>
            
            <div className="space-y-4">
              <InfoItem 
                icon={Linkedin} 
                label="LinkedIn" 
                value={profileData.socials.linkedin} 
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, socials: { ...p.socials, linkedin: val } }))} 
              />
              <InfoItem 
                icon={Twitter} 
                label="Twitter / X" 
                value={profileData.socials.twitter} 
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, socials: { ...p.socials, twitter: val } }))} 
              />
              <InfoItem 
                icon={Github} 
                label="GitHub" 
                value={profileData.socials.github} 
                isEditing={isEditing}
                onChange={(val) => setProfileData(p => ({ ...p, socials: { ...p.socials, github: val } }))} 
              />
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-6 sm:p-8 space-y-6 text-white relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gray-100/20 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />
            
            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-xs text-gray-500 uppercase tracking-wide text-gray-600">Performance Score</span>
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              </div>
              
              <div className="space-y-1 text-left">
                <p className="text-4xl font-semibold font-mono">4.92</p>
                <p className="text-xs font-medium text-white/40 uppercase tracking-[0.2em]">Platform Influence Registry</p>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-4">
                <div className="flex justify-between items-center text-xs font-medium text-xs text-gray-500 uppercase tracking-wide">
                  <span className="text-white/40">Engagement</span>
                  <span className="text-emerald-400">98th Percentile</span>
                </div>
                <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: "98%" }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-[#046A55] to-[#1ABC9C]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {saveStatus === 'saved' && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-6 py-3 rounded-2xl shadow-lg z-[100] flex items-center gap-3 font-semibold text-xs  border border-white/20"
        >
          <CheckCircle2 className="w-5 h-5" />
          Profile synchronization successful
        </motion.div>
      )}
    </div>
  );
}

// Helper icons that were missing
function FileText(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/1999/xlink"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <line x1="10" y1="9" x2="8" y2="9" />
    </svg>
  );
}
