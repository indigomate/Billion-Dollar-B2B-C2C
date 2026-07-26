import { auth, signInWithPopup, GoogleAuthProvider, signOut, User } from './firebaseClient';

// Memory cache for active session Google access token
const CALENDAR_TOKEN_KEY = 'hidi_google_calendar_token';
let cachedAccessToken: string | null = null;
let isLoggingIn = false;

export const getGoogleAccessToken = (): string | null => {
  if (!cachedAccessToken && typeof window !== 'undefined') {
    cachedAccessToken = sessionStorage.getItem(CALENDAR_TOKEN_KEY);
  }
  return cachedAccessToken;
};

export const setGoogleAccessToken = (token: string | null) => {
  cachedAccessToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      sessionStorage.setItem(CALENDAR_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(CALENDAR_TOKEN_KEY);
    }
  }
};

export const signInWithGoogleCalendar = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isLoggingIn) return null;
  try {
    isLoggingIn = true;
    
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/calendar');
    provider.addScope('https://www.googleapis.com/auth/calendar.events');
    provider.setCustomParameters({ prompt: 'consent' });
    
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google OAuth Access Token.');
    }
    
    setGoogleAccessToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    const code = error?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      console.warn('Google Calendar Sign In notice: The authentication popup was either closed or blocked by browser policy.');
      throw new Error('Sign-in popup was closed. Please try again and keep the popup open.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Popup blocked. Allow popups for hidijobs.com and try again.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('Domain not authorized for Google sign-in. Add hidijobs.com in Firebase Auth settings.');
    }
    console.warn('Google Calendar Sign In Issues:', error?.message || error);
    throw error;
  } finally {
    isLoggingIn = false;
  }
};

export const signOutGoogleCalendar = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  htmlLink?: string;
  attendees?: { email: string; responseStatus?: string }[];
}

export const fetchUpcomingCalendarEvents = async (token: string, maxResultsCount: number = 10): Promise<CalendarEvent[]> => {
  const timeMin = new Date().toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&singleEvents=true&orderBy=startTime&maxResults=${maxResultsCount}`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Calendar access failed: ${response.status} - ${errText}`);
  }
  
  const data = await response.json();
  return data.items || [];
};

export const createCalendarEvent = async (
  token: string,
  eventData: {
    summary: string;
    description: string;
    location?: string;
    startTime: string; // ISO string
    endTime: string; // ISO string
    attendeeEmail?: string;
  }
): Promise<CalendarEvent> => {
  const url = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  
  const body = {
    summary: eventData.summary,
    description: eventData.description,
    location: eventData.location || "HIDI Placement Consultation Session",
    start: {
      dateTime: eventData.startTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    },
    end: {
      dateTime: eventData.endTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    },
    attendees: eventData.attendeeEmail ? [{ email: eventData.attendeeEmail }] : []
  };
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Calendar write failed: ${response.status} - ${errText}`);
  }
  
  return await response.json();
};
