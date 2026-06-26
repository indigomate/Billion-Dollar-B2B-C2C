import { auth } from './firebase';
import { signInWithPopup, GoogleAuthProvider, signOut, User } from 'firebase/auth';

const GMAIL_TOKEN_KEY = 'hidi_gmail_access_token';
let cachedGmailToken: string | null = null;
let isLoggingIn = false;

export const getGmailToken = (): string | null => {
  if (!cachedGmailToken) {
    cachedGmailToken = sessionStorage.getItem(GMAIL_TOKEN_KEY);
  }
  return cachedGmailToken;
};

export const setGmailToken = (token: string | null) => {
  cachedGmailToken = token;
  if (token) {
    sessionStorage.setItem(GMAIL_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(GMAIL_TOKEN_KEY);
  }
};

export const signInWithGmail = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isLoggingIn) return null;
  try {
    isLoggingIn = true;
    
    const provider = new GoogleAuthProvider();
    // Request scopes for reading and sending email
    provider.addScope('https://www.googleapis.com/auth/gmail.readonly');
    provider.addScope('https://www.googleapis.com/auth/gmail.send');
    provider.addScope('https://www.googleapis.com/auth/gmail.compose');
    provider.addScope('https://www.googleapis.com/auth/gmail.modify');
    
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Gmail OAuth Access Token.');
    }
    
    setGmailToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    if (error && (error.code === 'auth/popup-closed-by-user' || String(error).includes('popup-closed-by-user'))) {
      console.warn('Gmail OAuth Notice: popup blocker or manual close occurred.');
      throw new Error('Sign-in popup is blocked or was closed. Please enable popup permissions.');
    }
    console.error('Gmail Sign In Error:', error);
    throw error;
  } finally {
    isLoggingIn = false;
  }
};

export const signOutGmail = async () => {
  setGmailToken(null);
};

export interface GmailMessage {
  id: string;
  snippet: string;
  sender: string;
  subject: string;
  date: string;
}

// Fetch messages from the authorized user's Gmail account
export const fetchRecentEmails = async (token: string, maxResults: number = 8): Promise<GmailMessage[]> => {
  // query for emails containing keyword "HIDI"
  const q = encodeURIComponent("HIDI");
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${q}&maxResults=${maxResults}`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gmail API retrieval failed: ${response.status} - ${errText}`);
  }
  
  const rawData = await response.json();
  const messagesList = rawData.messages || [];
  const detailedMessages: GmailMessage[] = [];
  
  for (const msg of messagesList) {
    try {
      const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`;
      const msgRes = await fetch(msgUrl, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (msgRes.ok) {
        const detail = await msgRes.json();
        const headers = detail.payload?.headers || [];
        const subject = headers.find((h: any) => h.name.toLowerCase() === 'subject')?.value || 'No Subject';
        const sender = headers.find((h: any) => h.name.toLowerCase() === 'from')?.value || 'Unknown Sender';
        const dateHeader = headers.find((h: any) => h.name.toLowerCase() === 'date')?.value || '';
        
        detailedMessages.push({
          id: msg.id,
          snippet: detail.snippet || '',
          sender: sender,
          subject: subject,
          date: dateHeader ? new Date(dateHeader).toLocaleDateString() : 'Recent'
        });
      }
    } catch (err) {
      console.error(`Failed to retrieve message ID ${msg.id}`, err);
    }
  }
  
  return detailedMessages;
};

// Helper for encoding binary safe Unicode characters to standard base64url format
const encodeToBase64Url = (str: string): string => {
  const binaryString = unescape(encodeURIComponent(str));
  const base64 = btoa(binaryString);
  return base64
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

// Send email using real Gmail API REST resources
export const sendGmailMessage = async (
  token: string,
  toEmail: string,
  subject: string,
  htmlContent: string
): Promise<{ id: string }> => {
  const emailHeaders = [
    `To: ${toEmail}`,
    `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    htmlContent
  ].join('\r\n');

  const rawMessage = encodeToBase64Url(emailHeaders);
  
  const url = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw: rawMessage })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gmail Send API transaction failed: ${response.status} - ${errText}`);
  }

  return await response.json();
};
