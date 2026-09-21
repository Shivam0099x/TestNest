import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
    userName : {
        type:String,
        required:true,
        unique :[true,"UserName already taken, it must be unique"]
    },
    email : {
        type:String,
        required:true,
        unique :[true,"UserName already taken, it must be unique"]
    },
    password : {
        type:String,
        required:true,
    }
},{timestamps:true})

const Users = mongoose.model('Users',userSchema)

export default Users