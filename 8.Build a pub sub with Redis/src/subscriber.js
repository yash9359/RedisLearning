import Redis from "ioredis";

const REDISURL = process.env.REDIS_URL||`redis://localhots:6379`

const subscriber1  = new Redis(REDISURL);



subscriber.subscribe('notification',(err)=>{

    if(err){
        console.error("Failed to subscribe: %s",err.message);
        return;
    }
    console.log("Subscribed successfully!");


});


subscriber1.on('message',(channel,message)=>{

    console.log("Received on", channel,":",JSON.parse(message));
    
})


