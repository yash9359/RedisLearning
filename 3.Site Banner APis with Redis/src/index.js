import express from "express";
import Redis from "ioredis";

const app = express();

app.use(express.json());

const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

const BANNER_KEY = "app:banner";

// first setting the key in redis and then getting the key from redis and deleting the key from redis
app.post("/banner", async (req, res) => {
    // kuch methods milte hai redis
    // key set
    await redis.set(BANNER_KEY, req.body.message || "Welcome to Redis learning");
    // jab key set ho jati to response mai succes bhej dete

    res.json({ success: true });
});

app.get("/banner", async (req, res) => {
    const message = await redis.get(BANNER_KEY);

    res.json({ message });
});

// deleteing the key
app.delete("/banner", async (req, res) => {
    await redis.del(BANNER_KEY);
    res.json({ success: true });
})

// key exits karti key nahi
app.get("/banner/exists", async (req, res) => {
    const exists = await redis.exists(BANNER_KEY);

    res.json({ exists: Boolean(exists),data:exists });

})


app.listen(3000, () => {
    console.log(`Server is running on http://localhost:3000`);
})
