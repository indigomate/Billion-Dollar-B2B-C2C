import { auth, storage, storageRef, uploadBytes, getDownloadURL } from './firebaseClient';

export type StorageFolder = 'blueprints' | 'verification' | 'avatars';

/**
 * Upload a binary file to Firebase Storage and return a public download URL.
 * Paths are namespaced by uid so Storage rules can enforce ownership.
 */
export async function uploadUserFile(
  file: File,
  folder: StorageFolder,
  opts?: { uid?: string; fileName?: string }
): Promise<{ url: string; path: string }> {
  const uid = opts?.uid || auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in to upload files.');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('File exceeds the 10MB upload limit.');
  }

  const safeName = (opts?.fileName || file.name || 'upload.bin')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  const path = `${folder}/${uid}/${Date.now()}_${safeName}`;
  const ref = storageRef(storage, path);

  await uploadBytes(ref, file, {
    contentType: file.type || 'application/octet-stream',
    customMetadata: {
      originalName: file.name,
      uploadedBy: uid,
    },
  });

  const url = await getDownloadURL(ref);
  return { url, path };
}
