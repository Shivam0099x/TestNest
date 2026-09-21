import mongoose from "mongoose";

export const connectDb = async ()=>{
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI)
       if(conn){
        console.log(`Db connected successfully with the host ${conn.connection.host}`)
       }
    } catch (error) {
        console.log(`Error while connecting to db ${error} `)
        process.exit(1)
    }
}