import { auth } from './firebase';
import { signInWithPopup, GoogleAuthProvider, signOut, User } from 'firebase/auth';

// Memory/Session cache for active session Google Drive access token
const DRIVE_TOKEN_KEY = 'hidi_google_drive_token';
let cachedDriveToken: string | null = null;
let isLoggingIn = false;

export const getGoogleDriveToken = (): string | null => {
  if (!cachedDriveToken) {
    cachedDriveToken = sessionStorage.getItem(DRIVE_TOKEN_KEY);
  }
  return cachedDriveToken;
};

export const setGoogleDriveToken = (token: string | null) => {
  cachedDriveToken = token;
  if (token) {
    sessionStorage.setItem(DRIVE_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(DRIVE_TOKEN_KEY);
  }
};

export const signInWithGoogleDrive = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isLoggingIn) return null;
  try {
    isLoggingIn = true;
    
    const provider = new GoogleAuthProvider();
    // Request full drive metadata and file/folder reading/writing capabilities
    provider.addScope('https://www.googleapis.com/auth/drive');
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    provider.addScope('https://www.googleapis.com/auth/drive.readonly');
    
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google Drive OAuth Access Token.');
    }
    
    setGoogleDriveToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    if (error && (error.code === 'auth/popup-closed-by-user' || String(error).includes('popup-closed-by-user'))) {
      console.warn('Google Drive Sign In notice: The authentication popup was either closed or blocked by browser policy.');
      throw new Error('Sign-in popup is blocked or was closed. Please grant popup permissions or open HIDI in a new tab.');
    }
    console.warn('Google Drive Sign In Issues:', error?.message || error);
    throw error;
  } finally {
    isLoggingIn = false;
  }
};

export const signOutGoogleDrive = async () => {
  setGoogleDriveToken(null);
};

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  iconLink?: string;
  size?: string;
  modifiedTime?: string;
}

// Fetch files from the authorized user's Google Drive
export const fetchDriveFiles = async (token: string, maxResultsCount: number = 20): Promise<DriveFile[]> => {
  // Query to omit folders, sort by modification time descending, only retrieve files we care about (PDFs, docs, text, etc.), or list files broadly
  const q = encodeURIComponent("trashed = false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=${maxResultsCount}&fields=files(id,%20name,%20mimeType,%20webViewLink,%20iconLink,%20size,%20modifiedTime)`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Drive fetch failed: ${response.status} - ${errText}`);
  }
  
  const data = await response.json();
  return data.files || [];
};

// Create a file in Google Drive of specified name, mimeType, and textual content
export const saveFileToDrive = async (
  token: string,
  filename: string,
  content: string,
  mimeType: string = 'text/plain'
): Promise<DriveFile> => {
  // Step 1: Create file metadata
  const metaUrl = 'https://www.googleapis.com/drive/v3/files';
  const metaBody = {
    name: filename,
    mimeType: mimeType,
    description: 'Verified CV Blueprint exported from HIDI Global Placement Network.'
  };

  const metaResponse = await fetch(metaUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(metaBody)
  });

  if (!metaResponse.ok) {
    const errText = await metaResponse.text();
    throw new Error(`Google Drive metadata creation failed: ${metaResponse.status} - ${errText}`);
  }

  const createdFile = await metaResponse.json() as DriveFile;
  const fileId = createdFile.id;

  // Step 2: Upload actual media content
  const uploadUrl = `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`;
  
  const uploadResponse = await fetch(uploadUrl, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'text/plain; charset=UTF-8'
    },
    body: content
  });

  if (!uploadResponse.ok) {
    const errText = await uploadResponse.text();
    throw new Error(`Google Drive media content upload failed: ${uploadResponse.status} - ${errText}`);
  }

  return await uploadResponse.json() as DriveFile;
};

// Download / Read text content of a file from Google Drive
export const getFileContentFromDrive = async (token: string, fileId: string): Promise<string> => {
  const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
  
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Drive file content download failed: ${response.status} - ${errText}`);
  }
  
  return await response.text();
};
