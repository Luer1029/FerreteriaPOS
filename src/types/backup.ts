export interface BackupInfo {
  fileName: string;
  uri: string;
  createdAt: string;
  size: number;
}

export interface RestoreValidationResult {
  valid: boolean;
  error?: string;
  tables?: string[];
}
