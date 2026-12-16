import type {SchoolFirebaseConfig} from '../types/markit';
export function parseFirebaseSnippetInput(rawText: string): Partial<SchoolFirebaseConfig> {
  const txt = (rawText || '').trim();
  const extract = (key: string): string => {
    const re = new RegExp(`["']?${key}["']?\\s*[:=]\\s*["']([^"']+)["']`, 'i');
    const m = re.exec(txt);
    return m?.[1]?.trim() || '';
  };
  const projectId = extract('projectId');
  const apiKey = extract('apiKey');
  const appId = extract('appId');
  const authDomain = extract('authDomain');
  const storageBucket = extract('storageBucket');
  const measurementId = extract('measurementId');
  const firestoreDatabaseId = extract('firestoreDatabaseId') || extract('databaseId');
  return {
    ...(projectId ? { projectId } : {}),
    ...(apiKey ? { apiKey } : {}),
    ...(appId ? { appId } : {}),
    ...(authDomain ? { authDomain } : {}),
    ...(storageBucket ? { storageBucket } : {}),
    ...(measurementId ? { measurementId } : {}),
    ...(firestoreDatabaseId ? { firestoreDatabaseId } : {}),
  };
}

export function buildSuggestedSchoolFirestoreRules(ownerEmail?: string): string {
  const emailGuard =
    ownerEmail && ownerEmail.trim()
      ? ` && request.auth.token.email == '${ownerEmail.trim().toLowerCase()}'`
      : '';
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /markit_campuses/{schoolId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.token.email_verified == true${emailGuard};
    }
  }
}`;
}


