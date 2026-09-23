import mongoose from "mongoose";

export const connectDb = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI environment variable is not defined");
  }

  const conn = await mongoose.connect(process.env.MONGO_URI);
  console.log(`Db connected successfully with the host ${conn.connection.host}`);
  return conn;
};