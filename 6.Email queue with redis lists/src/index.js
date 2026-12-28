import express from 'express';
import Redis from 'ioredis';

const app = express();
app.use(express.json());

const redis =  new Redis(Process.env.REDIS_URL || 'redis://localhost:6379');








app.listen(3000,()=>{
    console.log('Server is running on http://localhost:3000');
})