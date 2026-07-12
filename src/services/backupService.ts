import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { openDatabaseAsync } from 'expo-sqlite';

import { closeDatabase, DATABASE_NAME, getDatabase, initializeDatabase } from '../database/database';
import type { BackupInfo, RestoreValidationResult } from '../types/backup';

export function getDatabaseFileUri(): string {
  // En Expo SQLite SDK 51+, la base de datos se guarda en FileSystem.documentDirectory + 'SQLite/'
  return `${(FileSystem as any).documentDirectory}SQLite/${DATABASE_NAME}`;
}

export async function createDatabaseBackup(): Promise<BackupInfo> {
  const db = await getDatabase();
  
  // Realizar checkpoint para asegurar que los datos en WAL se escriban en la BD principal
  await db.execAsync('PRAGMA wal_checkpoint(FULL);');

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  const fileName = `ferreteria-pos-backup-${yyyy}-${mm}-${dd}-${hh}-${min}-${ss}.db`;
  const backupUri = `${(FileSystem as any).cacheDirectory}${fileName}`;

  const dbUri = getDatabaseFileUri();

  await FileSystem.copyAsync({
    from: dbUri,
    to: backupUri,
  });

  const fileInfo = await FileSystem.getInfoAsync(backupUri);
  if (!fileInfo.exists) {
    throw new Error('No se pudo verificar el archivo de respaldo copiado.');
  }

  return {
    fileName,
    uri: backupUri,
    createdAt: now.toISOString(),
    size: fileInfo.size,
  };
}

export async function shareDatabaseBackup(uri: string): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('La función de compartir no está disponible en este dispositivo.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/x-sqlite3',
    dialogTitle: 'Compartir respaldo',
    UTI: 'public.database',
  });
}

export async function selectBackupFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/octet-stream', 'application/x-sqlite3', 'application/vnd.sqlite3', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled) {
    return null;
  }

  const file = result.assets[0];
  return file;
}

export async function validateBackupFile(uri: string): Promise<RestoreValidationResult> {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (!fileInfo.exists) {
      return { valid: false, error: 'El archivo seleccionado no existe.' };
    }
    if (fileInfo.size === 0) {
      return { valid: false, error: 'El archivo está vacío.' };
    }

    // Copiamos el archivo temporalmente al directorio de SQLite para poder abrirlo
    const tempDbName = 'temp_validate.db';
    const tempDbUri = `${(FileSystem as any).documentDirectory}SQLite/${tempDbName}`;

    // Asegurarnos de que el directorio SQLite existe
    const sqliteDir = `${(FileSystem as any).documentDirectory}SQLite`;
    const sqliteDirInfo = await FileSystem.getInfoAsync(sqliteDir);
    if (!sqliteDirInfo.exists) {
      await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true });
    }

    await FileSystem.copyAsync({
      from: uri,
      to: tempDbUri,
    });

    let isValid = false;
    let errorMessage = 'Archivo corrupto o formato no soportado.';
    let foundTables: string[] = [];

    try {
      const testDb = await openDatabaseAsync(tempDbName);

      const integrity = await testDb.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check');
      if (integrity?.integrity_check !== 'ok') {
        errorMessage = 'El archivo de base de datos está corrupto (integrity_check fallido).';
      } else {
        const tablesResult = await testDb.getAllAsync<{ name: string }>(
          'SELECT name FROM sqlite_master WHERE type="table"'
        );
        foundTables = tablesResult.map(t => t.name);

        const requiredTables = ['products', 'sales', 'sale_items', 'inventory_movements', 'store_settings'];
        const missingTables = requiredTables.filter(t => !foundTables.includes(t));

        if (missingTables.length > 0) {
          errorMessage = `El archivo no parece ser un respaldo válido. Faltan las tablas: ${missingTables.join(', ')}`;
        } else {
          isValid = true;
          errorMessage = '';
        }
      }

      await testDb.closeAsync();
    } catch (e) {
      errorMessage = 'No se pudo abrir el archivo como una base de datos SQLite.';
    }

    // Limpiar archivo temporal
    await FileSystem.deleteAsync(tempDbUri, { idempotent: true });
    // También borrar archivos WAL/SHM temporales si existen
    await FileSystem.deleteAsync(`${tempDbUri}-wal`, { idempotent: true });
    await FileSystem.deleteAsync(`${tempDbUri}-shm`, { idempotent: true });

    return {
      valid: isValid,
      error: isValid ? undefined : errorMessage,
      tables: isValid ? foundTables : undefined,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Error desconocido al validar el archivo.';
    return { valid: false, error: msg };
  }
}

export async function restoreDatabaseBackup(uri: string): Promise<void> {
  const dbUri = getDatabaseFileUri();

  // 1. Crear respaldo de seguridad de la base actual
  let safetyBackup: BackupInfo;
  try {
    safetyBackup = await createDatabaseBackup();
  } catch (error) {
    throw new Error('No se pudo crear un respaldo de seguridad antes de restaurar. Restauración cancelada.');
  }

  // 2. Cerrar la base de datos actual para liberar los archivos
  await closeDatabase();

  try {
    // 3. Borrar los archivos temporales WAL y SHM si existen para no mezclar con la nueva BD
    await FileSystem.deleteAsync(`${dbUri}-wal`, { idempotent: true });
    await FileSystem.deleteAsync(`${dbUri}-shm`, { idempotent: true });

    // 4. Sobrescribir la base de datos principal
    await FileSystem.copyAsync({
      from: uri,
      to: dbUri,
    });

    // 5. Reinicializar la base de datos y comprobar integridad
    await initializeDatabase();
    
    const db = await getDatabase();
    const integrity = await db.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check');
    if (integrity?.integrity_check !== 'ok') {
      throw new Error('La base de datos restaurada está corrupta después del reemplazo.');
    }

  } catch (error) {
    // Restauración fallida. Intentar recuperar la copia de seguridad de emergencia
    try {
      await closeDatabase();
      await FileSystem.deleteAsync(`${dbUri}-wal`, { idempotent: true });
      await FileSystem.deleteAsync(`${dbUri}-shm`, { idempotent: true });
      await FileSystem.copyAsync({
        from: safetyBackup.uri,
        to: dbUri,
      });
      await initializeDatabase();
    } catch (recoveryError) {
      // Si la recuperación también falla, la app está en estado inconsistente.
      throw new Error(`CRÍTICO: La restauración falló y no se pudo recuperar la copia de seguridad. Por favor contacta a soporte.`);
    }

    const originalMsg = error instanceof Error ? error.message : 'Error desconocido';
    throw new Error(`Restauración fallida. Se ha recuperado la base de datos anterior de forma segura. Detalle: ${originalMsg}`);
  }
}
