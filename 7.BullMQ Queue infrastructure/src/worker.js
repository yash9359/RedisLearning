import { Worker } from "bullmq";
import { connection } from "./queue.js";



const worker  = new Worker(
    // isme 3 chize aati hai
    //1. kon si queue se data uthana hai

    "emails",

    //2. business Logic
    
    async (job)=>{
        console.log("Processing email job....",job.id,job.name,job.data);
    await new Promise((resolve)=>setTimeout(resolve,1500));
    console.log("Email job completed",job.id,job.name,job.data);
    },
    // 3.connection
    {connection}


)


worker.on("completed",(job)=>{
    console.log("Job Completed!",job.id,job.name,job.data);
})
    
worker.on("failed",(job,err)=>{
    console.log("Job failed",job.id,job.name,job.data,err)
})