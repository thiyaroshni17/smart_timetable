const express = require('express')
const cors = require('cors')
const cookieparser = require('cookie-parser')
const { connection } = require('./database/db')
const router = require('./routes/userroutes')
require('dotenv').config()

const app = express()
PORT= process.env.PORT || 4000


app.use(express.json())
app.use(cors({origin: [process.env.FRONTEND_URL] , credentials:true}))
app.use(cookieparser())
app.use('/',router)

app.use('/',(req,res)=>{
    res.send("hello")
})
connection()

app.listen(PORT,()=>{
    console.log(`server is running on port ${PORT}`)
})
