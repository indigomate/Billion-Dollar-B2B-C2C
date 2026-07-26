import { auth, signInWithPopup, GoogleAuthProvider, signOut, User } from './firebaseClient';

const MEET_TOKEN_KEY = 'hidi_google_meet_token';
let cachedMeetToken: string | null = null;
let isLoggingIn = false;

export const getGoogleMeetToken = (): string | null => {
  if (!cachedMeetToken && typeof window !== 'undefined') {
    cachedMeetToken = sessionStorage.getItem(MEET_TOKEN_KEY);
  }
  return cachedMeetToken;
};

export const setGoogleMeetToken = (token: string | null) => {
  cachedMeetToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      sessionStorage.setItem(MEET_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(MEET_TOKEN_KEY);
    }
  }
};

export const signInWithGoogleMeet = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isLoggingIn) return null;
  try {
    isLoggingIn = true;
    
    const provider = new GoogleAuthProvider();
    // Request specific Google Meet API scopes
    provider.addScope('https://www.googleapis.com/auth/meetings.space.created');
    provider.addScope('https://www.googleapis.com/auth/meetings.space.readonly');
    provider.addScope('https://www.googleapis.com/auth/meetings.space.settings');
    // Also include calendar to allow booking synclink
    provider.addScope('https://www.googleapis.com/auth/calendar');
    provider.addScope('https://www.googleapis.com/auth/calendar.events');
    
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google Meet OAuth Access Token.');
    }
    
    setGoogleMeetToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    if (error && (error.code === 'auth/popup-closed-by-user' || String(error).includes('popup-closed-by-user'))) {
      throw new Error('Sign-in popup is blocked or was closed. Please grant popup permissions or open HIDI in a new tab.');
    }
    console.error('Google Meet Sign-In error:', error);
    throw error;
  } finally {
    isLoggingIn = false;
  }
};

export const signOutGoogleMeet = async () => {
  setGoogleMeetToken(null);
};

export interface MeetSpace {
  name: string; // "spaces/abc-defg-hij"
  meetingUri: string; // "https://meet.google.com/abc-defg-hij"
  meetingCode: string; // "abc-defg-hij"
}

/**
 * Call the Google Meet API to create a live meeting space.
 */
export const createGoogleMeetSpace = async (token: string): Promise<MeetSpace> => {
  const url = 'https://meet.googleapis.com/v2/spaces';
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      config: {
        accessType: "OPEN"
      }
    })
  });
  
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Meet creation failed: ${response.status} - ${errText}`);
  }
  
  const data = await response.json();
  return {
    name: data.name || '',
    meetingUri: data.meetingUri || '',
    meetingCode: data.meetingCode || ''
  };
};
