import "dotenv/config";
import express from "express";
import cookieParser from 'cookie-parser'
import cors from 'cors'


import { connectDb } from "./config/db.js";
import authRouter from "./routes/auth.routes.js";
import taskRouter from "./routes/task.routes.js"

const PORT = process.env.PORT || 3000;

const app = express();

app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(cookieParser())
app.use(cors({
    origin:['http://localhost:5173',"http://localhost:5174"],
    credentials:true
}))


app.use("/api/auth", authRouter);
app.use("/api/task", taskRouter);


connectDb()
  .then(() => {
    console.log(`Connected to database successfully`);

    app.listen(PORT, (err) => {
      console.log(`Server is running on http://localhost:${PORT}`);
      if(err){
        console.log(`Error while starting the server ${err.message}`)
      }
    });
  })
  .catch((err) => {
    console.log(`Error in connectDb function ${err}`);
  });
