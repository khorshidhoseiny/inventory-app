import mongoose from 'mongoose';

export function connectDatabase(uri: string) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
}
