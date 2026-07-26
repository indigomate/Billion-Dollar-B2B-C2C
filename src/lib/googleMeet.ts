import { auth, signInWithPopup, GoogleAuthProvider, User } from './firebaseClient';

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

function mapGoogleAuthError(error: any): Error {
  const code = error?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    const err = new Error('Sign-in cancelled. Keep the Google popup open to finish connecting.');
    err.name = 'GoogleAuthCancelledError';
    return err;
  }
  if (code === 'auth/popup-blocked') {
    return new Error('Popup blocked by the browser. Allow popups for hidijobs.com and try again.');
  }
  if (code === 'auth/unauthorized-domain') {
    return new Error('This domain is not authorized for Google sign-in. Add hidijobs.com in Firebase Auth settings.');
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return new Error('An account already exists with this email using a different sign-in method.');
  }
  return new Error(error?.message || 'Google authentication failed.');
}

export const signInWithGoogleMeet = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isLoggingIn) return null;
  try {
    isLoggingIn = true;

    const provider = new GoogleAuthProvider();
    // Calendar scopes are enough to create Meet links via conferenceData (reliable for consumer + Workspace).
    provider.addScope('https://www.googleapis.com/auth/calendar.events');
    provider.addScope('https://www.googleapis.com/auth/calendar');
    provider.setCustomParameters({
      prompt: 'consent',
      access_type: 'online',
    });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google OAuth access token for Meet.');
    }

    setGoogleMeetToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    const mapped = mapGoogleAuthError(error);
    if (mapped.name !== 'GoogleAuthCancelledError') {
      console.error('Google Meet Sign-In error:', error);
    }
    throw mapped;
  } finally {
    isLoggingIn = false;
  }
};

export const signOutGoogleMeet = async () => {
  setGoogleMeetToken(null);
};

export interface MeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
}

function extractMeetCode(uri: string): string {
  try {
    const path = new URL(uri).pathname.replace(/^\//, '');
    return path || uri;
  } catch {
    return uri;
  }
}

/**
 * Create a Google Meet link via Calendar conferenceData (works without Meet REST API enablement).
 */
export const createGoogleMeetSpace = async (token: string): Promise<MeetSpace> => {
  const start = new Date();
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const requestId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `hidi-${Date.now()}`;

  const response = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: 'HIDI Session',
        description: 'Meeting created from HIDI for a career session.',
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
        conferenceData: {
          createRequest: {
            requestId,
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 401 || response.status === 403) {
      setGoogleMeetToken(null);
      throw new Error(
        'Google authorization expired or missing Calendar permission. Reconnect Google Meet and grant calendar access.'
      );
    }
    throw new Error(`Google Meet creation failed: ${response.status} - ${errText.slice(0, 300)}`);
  }

  const data = await response.json();
  const entryPoint = (data.conferenceData?.entryPoints || []).find(
    (e: any) => e.entryPointType === 'video'
  );
  const meetingUri = data.hangoutLink || entryPoint?.uri || '';
  if (!meetingUri) {
    throw new Error('Google did not return a Meet link. Ensure Meet is enabled on this Google account.');
  }

  return {
    name: data.id || requestId,
    meetingUri,
    meetingCode: extractMeetCode(meetingUri),
  };
};
