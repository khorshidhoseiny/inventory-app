import mongoose, { type Connection } from "mongoose";

export interface DatabaseConnectionOptions {
  uri: string;
  serverSelectionTimeoutMs: number;
}

export async function connectDatabase({
  uri,
  serverSelectionTimeoutMs,
}: DatabaseConnectionOptions): Promise<Connection> {
  const connection = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: serverSelectionTimeoutMs,
  });

  try {
    await connection.asPromise();
    return connection;
  } catch (error) {
    await connection.close().catch(() => undefined);
    throw error;
  }
}

export async function disconnectDatabase(connection: Connection): Promise<void> {
  await connection.close();
}
