/**
 * API configuration for the frontend application.
 * Points to the live Railway production backend URL.
 */

export const API_BASE_URL = 
  (import.meta as any).env?.VITE_API_URL || 
  'https://dollar-b2b-c2c-production.up.railway.app';

/**
 * Returns the fully qualified URL for a given API endpoint path.
 * 
 * @param path The endpoint path (e.g., '/api/subscription/paddle-config')
 */
export function getApiUrl(path: string): string {
  // Ensure the path starts with a single leading slash
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  
  // Strip trailing slash from API_BASE_URL if it has one
  const baseUrl = API_BASE_URL.endsWith('/') 
    ? API_BASE_URL.slice(0, -1) 
    : API_BASE_URL;
    
  return `${baseUrl}${cleanPath}`;
}
