# Redis Queue — Raw Implementation (Using Redis Lists)

Is project mein humne **Redis List** ka use karke ek basic **FIFO (First In, First Out) Queue** banayi hai using Node.js, Express, aur `ioredis`. Iska main goal ye samajhna hai ki raw Redis queue kaise kaam karti hai aur production mein iske kya drawbacks hote hain.

---

## 1. Queue Concept & Architecture

Redis mein "Queue" naam ka koi alag data type nahi hota. Hum **Redis List** ke dono ends ko opposite direction mein use karke queue banate hain:

* **Producer (`LPUSH`):** List ke **left** side se naya job push karta hai.
* **Worker / Consumer (`RPOP`):** List ke **right** side se sabse purana job nikalta hai.

```bash
Producer (POST /emails) --[ LPUSH ]--> [ Redis List: queue:emails ] --[ RPOP ]--> Worker (GET /emails/process-one)
```

> **Note:** Tum iska ulta (`RPUSH` + `LPOP`) bhi use kar sakte ho. Bas dono operations opposite ends par hone chahiye taaki **FIFO order** maintain rahe.

---

## 2. Project Setup

### Dependencies Install Karo
```bash
npm init -y
npm install express ioredis
```

### `package.json` mein ES Modules Enable Karo
`import` syntax use karne ke liye `package.json` mein `"type": "module"` add karo:

```json
{
  "type": "module",
  "scripts": {
    "dev": "node --watch index.js"
  }
}
```

### Server Start Karo
Make sure tumhara local Redis server (`localhost:6379`) chal raha ho, phir run karo:

```bash
npm run dev
```

---

## 3. Implementation (`index.js`)

* **Queue Key Naming Convention:** Hamesha descriptive key rakho jaise `queue:emails`.
* **Serialization:** Redis strings store karta hai, isliye job push karte waqt `JSON.stringify()` aur pop karte waqt `JSON.parse()` use karna zaroori hai.

```javascript
import express from 'express';
import Redis from 'ioredis';

const app = express();
app.use(express.json());

// Redis client connection
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

// Queue key naming convention
const QUEUE_KEY = 'queue:emails';

// 1. Producer Endpoint — Queue mein job add karna
app.post('/emails', async (req, res) => {
  const job = {
    to: req.body.to,
    subject: req.body.subject || 'No subject',
    body: req.body.body || 'No body',
    createdAt: new Date().toISOString(),
  };

  // Left side se push karo (LPUSH)
  await redis.lpush(QUEUE_KEY, JSON.stringify(job));

  res.json({ enqueued: true, job });
});

// 2. Worker Endpoint — Queue se ek job consume karna
app.get('/emails/process-one', async (req, res) => {
  // Right side se sabse purana job nikalo (RPOP)
  const rawJob = await redis.rpop(QUEUE_KEY);

  if (!rawJob) {
    return res.json({ message: 'No jobs in queue' });
  }

  const job = JSON.parse(rawJob);

  // Yahan actual email sending logic aayega (currently simulated)
  res.json({
    message: 'Email sent',
    job,
  });
});

app.listen(3000, () => {
  console.log('Server is running on http://localhost:3000');
});
```

---

## 4. Testing Endpoints

### Step 1: Job Enqueue Karo (`POST /emails`)
Request Body (JSON):
```json
{
  "to": "user@example.com",
  "subject": "Welcome!",
  "body": "Thanks for signing up."
}
```

cURL Command:
```bash
curl -X POST http://localhost:3000/emails \
  -H "Content-Type: application/json" \
  -d '{"to":"user@example.com","subject":"Welcome!","body":"Thanks for signing up."}'
```

Response:
```json
{
  "enqueued": true,
  "job": {
    "to": "user@example.com",
    "subject": "Welcome!",
    "body": "Thanks for signing up.",
    "createdAt": "2026-12-28T04:30:00.000Z"
  }
}
```

### Step 2: Job Process Karo (`GET /emails/process-one`)
```bash
curl http://localhost:3000/emails/process-one
```

Response (jab queue mein job ho):
```json
{
  "message": "Email sent",
  "job": {
    "to": "user@example.com",
    "subject": "Welcome!",
    "body": "Thanks for signing up.",
    "createdAt": "2026-12-28T04:30:00.000Z"
  }
}
```

Response (jab queue khali ho):
```json
{
  "message": "No jobs in queue"
}
```

---

## 5. Raw Redis List Queue ke 3 Bade Drawbacks

Learning ke liye `LPUSH`/`RPOP` perfect hai, lekin production mein ye 3 bade issues aate hain:

1. **Job Loss on Crash:** Jaise hi worker `RPOP` chalata hai, wo job Redis se permanently delete ho jata hai. Agar email bhejne se pehle worker crash ho gaya, toh wo job hamesha ke liye kho jayega.
2. **No Retry Mechanism:** Agar third-party email service (SMTP/Resend) temporarily down hai aur job fail ho gaya, toh use automatically retry karne ya Dead Letter Queue (DLQ) mein daalne ka koi built-in tareeka nahi hai.
3. **No Background / Parallel Workers:** Is implementation mein humein manually API hit karni pad rahi hai (`/emails/process-one`). Real apps mein dedicated background workers chahiye hote hain jo concurrency, rate limiting, aur delayed jobs handle kar sakein.

---

## 6. Production mein Kya Use Karein?

In drawbacks ko solve karne ke liye production mein raw commands ki jagah ye use hote hain:
* **BullMQ (Node.js):** Redis par bana hai, retries, delayed jobs, concurrency, aur crash safety sab built-in deta hai.
* **Redis Streams:** Agar consumer groups, message acknowledgment (`XACK`), aur event history chahiye.
* **Dedicated Message Brokers:** Heavy scale par **RabbitMQ**, **Apache Kafka**, ya **AWS SQS**.
