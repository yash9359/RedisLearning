import express, { raw } from 'express';
import Redis from 'ioredis';


const app = express();
app.use(express.json());

const redis =  new Redis(process.env.REDIS_URL || 'redis://localhost:6379');



// jab bhi queue banate hai too uski queue key banao

const QUEUE_KEY = 'queue:emails';

app.post("/emails",async(req,res)=>{

    const job = {
        to:req.body.to,
        subject:req.body.subject|| 'No subject',
        body:req.body.body || 'No striing',
        createdAt:new Date().toISOString(),

    }

    // producer

    await redis.lpush(QUEUE_KEY,JSON.stringify(job));
    res.json({enqueued:true,job});



})

app.get("/emails/process-one",async(req,res)=>{

    // worker
    const rawJob = await redis.rpop(QUEUE_KEY);

    if(!rawJob){
        return res.json({message:"No jobs in queue"});

    }
    const job = JSON.parse(rawJob);

    res.json({
       message:"Email sent",

       job

    })


})








app.listen(3000,()=>{
    console.log('Server is running on http://localhost:3000');
})