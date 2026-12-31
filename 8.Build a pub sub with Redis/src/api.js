import express from "express";
import Redis from "ioredis";

const app= express();
app.use(express.json());

const publisher = new Redis(process.env.REDIS_URL||`redis://localhost:6379`);




app.post('/notify', async (req,res)=>{  
    const payload = {
        title: req.body.title || "Default Title",
        createdAt: new Date().toISOString(),
    }
    const receiver = await publisher.publish('notification',JSON.stringify(payload));
    res.json({ message: 'Notification sent to ', receiver,"subscribers": 1 });
});  


app.listen(3000,()=>{
    console.log("Server is running on http://localhost:3000");
})