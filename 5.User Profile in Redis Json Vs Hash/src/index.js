import express, { json } from "express";
import Redis from "ioredis";


const app = express();
app.use(express.json());


const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

const makeKey = (data) => {

    return `user:${data}:json`;

}


// 1. basic  way user ka data rakhne kaa but ye production mai nahi use hota
// yaha json data ko string mai store karte hai aur get karte waqt parse karte hai object mai convert karte hai
app.post("/user/:id/json", async (req, res) => {

    await redis.set(makeKey(req.params.id), JSON.stringify(req.body));

    res.status(201).json({
        savedAs: "json",
    })

});
app.get("/user/:id/json", async (req, res) => {

    const raw = await redis.get(makeKey(req.params.id));



    res.json({
        user: raw ? JSON.parse(raw) : null
    })

})


// 2.Production way of keeping the data
// abhi tak hmm stringmai daata rakh rahe the lekin abb hm object hi store karnge naki string mai
// usme hmm hashset kaa use karte hai naki set ka
// /and retrive karne ke liye hgetall ka use karte hai and or bhi fn hote hai jese hget,hmset,hdel,hexists etc
app.post("/user/:id/hash",async(req,res)=>{

    await redis.hset(makeKey(req.params.id),req.body);

    res.json({savedAs:"hash"});

})

// yaha data retreive karne ke liye get nahi hgetall ka use hota hai
app.get("/user/:id/hash",async(req,res)=>{
    const user =  await redis.hgetall(makeKey(req.params.id));
    res.json({user:user});
})

app.listen(3000,()=>{
    console.log("server started at http://localhost:3000");
})