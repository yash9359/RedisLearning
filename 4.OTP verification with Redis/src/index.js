import express from "express";
import Redis from "ioredis";

const app  =express();
app.use(express.json());


const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

const otpKey = (phone) =>{
    return `otp:${phone}`
}

app.post("/otp/send",async(req,res)=>{
    const {phone} =  req.body;
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    await redis.set(otpKey(phone),otp,"EX",30);// valid only for 30 sec

    res.json({message:"otp sent",otp});


});

app.post("/otp/verify", async(req,res)=>{

    const {phone, otp} =  req.body;

    const savedOtp= await redis.get(otpKey(phone));
    
    if(!savedOtp){
        return res.status(400).json({
            message:"OTP expired or not found"
        })
    }

    if(savedOtp !== otp){
        return res.status(400).json({
            message:"Invalid OTP"
        })
    }

    res.json({message:"OTP verified successfully"});

    await redis.del(otpKey(phone));


});

// otp ka ttl bhi nikalwao

app.get("/otp/ttl/:phone",async(req,res)=>{

    const ttl =  await redis.ttl(otpKey(req.params.phone));
    if(ttl === -2){
        return res.status(400).json({
            message:"OTP expired or not found"
        });
    }

    res.status(200).json({ttl})

})

app.listen(3000,()=>{
    console.log("server started at http://localhost:3000");
})